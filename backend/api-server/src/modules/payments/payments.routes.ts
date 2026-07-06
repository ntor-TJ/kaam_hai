import {
  attendanceTable,
  auditLogsTable,
  db,
  jobsTable,
  payoutsTable,
  walletLedgerTable,
  workerProfilesTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { badRequest, parse } from "../../lib/http";
import { requireAuth, requireRole } from "../../middlewares/auth";
import { paymentProvider, verifyWebhookSignature } from "./payment.service";

const router: IRouter = Router();

// Earnings pay factor per attendance status.
const PAY_FACTOR: Record<string, number> = {
  full_day: 1,
  half_day: 0.5,
  overtime: 1.5,
  absent: 0,
};

// Balance = SUM of signed ledger amounts — order-independent (entries posted in
// the same transaction share a timestamp, so "latest row" is ambiguous).
// Accepts the db or an open transaction — inside a tx we MUST use tx (a single
// connection can't run a second query on the outer db while the tx is open).
async function currentBalance(
  exec: Pick<typeof db, "select">,
  userId: string,
): Promise<number> {
  const [row] = await exec
    .select({
      total: sql<string>`coalesce(sum(${walletLedgerTable.amountPaise}), 0)`,
    })
    .from(walletLedgerTable)
    .where(eq(walletLedgerTable.userId, userId));
  return Number(row?.total ?? 0);
}

// ---- Advance (peshgi) ------------------------------------------------------
const advanceSchema = z.object({
  amountPaise: z.number().int().positive(),
  note: z.string().optional(),
});

router.post(
  "/workers/:workerId/advance",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const workerId = parse(z.string().uuid(), req.params.workerId);
    const { amountPaise, note } = parse(advanceSchema, req.body);

    const balanceAfter = (await currentBalance(db, workerId)) - amountPaise;
    const [entry] = await db
      .insert(walletLedgerTable)
      .values({
        userId: workerId,
        entryType: "advance",
        amountPaise: -amountPaise,
        balanceAfterPaise: balanceAfter,
        refType: "advance",
        note: note ?? "Advance (peshgi)",
      })
      .returning();

    await db.insert(auditLogsTable).values({
      actorId: req.user!.id,
      action: "payment.advance",
      entityType: "worker",
      entityId: workerId,
      metadata: { amountPaise },
      ip: req.ip ?? null,
    });

    res.json(entry);
  },
);

// ---- Settlement / payout ---------------------------------------------------
const payoutInputSchema = z.object({
  workerId: z.string().uuid(),
  jobId: z.string().uuid().optional(),
  upiVpa: z.string().optional(),
});

router.post("/payouts", requireAuth, requireRole("contractor"), async (req, res) => {
  const { workerId, jobId, upiVpa } = parse(payoutInputSchema, req.body);
  const contractorId = req.user!.id;
  const idempotencyKey = req.header("Idempotency-Key") ?? null;

  // Idempotent replay: return the prior payout for this key.
  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(payoutsTable)
      .where(eq(payoutsTable.idempotencyKey, idempotencyKey))
      .limit(1);
    if (existing) {
      res.json(existing);
      return;
    }
  }

  // Unsettled attendance for this worker on the contractor's jobs.
  const attRows = await db
    .select({ id: attendanceTable.id, status: attendanceTable.status, rate: jobsTable.rate })
    .from(attendanceTable)
    .innerJoin(jobsTable, eq(attendanceTable.jobId, jobsTable.id))
    .where(
      and(
        eq(attendanceTable.workerId, workerId),
        eq(jobsTable.contractorId, contractorId),
        isNull(attendanceTable.payoutId),
        ...(jobId ? [eq(attendanceTable.jobId, jobId)] : []),
      ),
    );

  const earnings = attRows.reduce(
    (sum, r) => sum + Math.round(r.rate * (PAY_FACTOR[r.status] ?? 0) * 100),
    0,
  );
  if (earnings <= 0) throw badRequest("nothing_to_settle", "No unpaid earnings for this worker");

  // Outstanding (unlinked) advances.
  const advanceRows = await db
    .select({ amountPaise: walletLedgerTable.amountPaise })
    .from(walletLedgerTable)
    .where(
      and(
        eq(walletLedgerTable.userId, workerId),
        eq(walletLedgerTable.entryType, "advance"),
        isNull(walletLedgerTable.refId),
      ),
    );
  const advancesOutstanding = advanceRows.reduce((s, r) => s - r.amountPaise, 0);

  const net = earnings - advancesOutstanding;
  if (net <= 0) {
    throw badRequest("advances_exceed_earnings", "Outstanding advances exceed earnings");
  }

  const [worker] = await db
    .select({ vpa: workerProfilesTable.upiVpa })
    .from(workerProfilesTable)
    .where(eq(workerProfilesTable.userId, workerId))
    .limit(1);
  const vpa = upiVpa ?? worker?.vpa ?? null;

  // Create payout + move the ledger atomically; the settled attendance is
  // stamped so a retry finds nothing to pay (idempotent).
  const attIds = attRows.map((r) => r.id);
  const payout = await db.transaction(async (tx) => {
    const [p] = await tx
      .insert(payoutsTable)
      .values({
        jobId: jobId ?? null,
        contractorId,
        workerId,
        amountPaise: net,
        earningsPaise: earnings,
        advancePaise: advancesOutstanding,
        status: "processing",
        upiVpa: vpa,
        idempotencyKey,
      })
      .returning();
    const payoutId = p!.id;

    let bal = await currentBalance(tx, workerId);
    bal += earnings;
    await tx.insert(walletLedgerTable).values({
      userId: workerId,
      entryType: "credit",
      amountPaise: earnings,
      balanceAfterPaise: bal,
      refType: "payout",
      refId: payoutId,
      note: "Earnings settled",
    });
    // Link the outstanding advances to this settlement.
    await tx
      .update(walletLedgerTable)
      .set({ refId: payoutId })
      .where(
        and(
          eq(walletLedgerTable.userId, workerId),
          eq(walletLedgerTable.entryType, "advance"),
          isNull(walletLedgerTable.refId),
        ),
      );
    bal -= net;
    await tx.insert(walletLedgerTable).values({
      userId: workerId,
      entryType: "settlement",
      amountPaise: -net,
      balanceAfterPaise: bal,
      refType: "payout",
      refId: payoutId,
      note: "UPI payout",
    });
    // Stamp settled attendance.
    for (const id of attIds) {
      await tx.update(attendanceTable).set({ payoutId }).where(eq(attendanceTable.id, id));
    }
    return p!;
  });

  // Initiate the UPI transfer (external) and record the result.
  const result = await paymentProvider.createPayout({
    vpa,
    amountPaise: net,
    reference: payout.id,
  });
  const [updated] = await db
    .update(payoutsTable)
    .set({ status: result.status, providerRef: result.providerRef, updatedAt: new Date() })
    .where(eq(payoutsTable.id, payout.id))
    .returning();

  await db.insert(auditLogsTable).values({
    actorId: contractorId,
    action: "payment.payout",
    entityType: "payout",
    entityId: payout.id,
    metadata: { net, earnings, advancesOutstanding, status: result.status },
    ip: req.ip ?? null,
  });

  res.json(updated);
});

// ---- Wallet + payouts ------------------------------------------------------
router.get("/me/wallet", requireAuth, requireRole("worker"), async (req, res) => {
  const userId = req.user!.id;
  const entries = await db
    .select()
    .from(walletLedgerTable)
    .where(eq(walletLedgerTable.userId, userId))
    .orderBy(desc(walletLedgerTable.createdAt))
    .limit(100);
  res.json({ balancePaise: await currentBalance(db, userId), entries });
});

router.get("/me/payouts", requireAuth, async (req, res) => {
  const { id, role } = req.user!;
  const rows = await db
    .select()
    .from(payoutsTable)
    .where(
      role === "contractor"
        ? eq(payoutsTable.contractorId, id)
        : eq(payoutsTable.workerId, id),
    )
    .orderBy(desc(payoutsTable.createdAt));
  res.json(rows);
});

// ---- Provider webhook ------------------------------------------------------
router.post("/payments/webhook", async (req, res) => {
  const signature = req.header("X-Razorpay-Signature");
  if (!verifyWebhookSignature(JSON.stringify(req.body), signature)) {
    throw badRequest("bad_signature", "Invalid webhook signature");
  }
  const body = req.body as {
    event?: string;
    payload?: { payout?: { entity?: { id?: string } } };
  };
  const providerRef = body.payload?.payout?.entity?.id;
  const status =
    body.event === "payout.processed"
      ? "paid"
      : body.event === "payout.failed"
        ? "failed"
        : undefined;
  if (providerRef && status) {
    await db
      .update(payoutsTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(payoutsTable.providerRef, providerRef));
  }
  res.status(204).end();
});

export default router;
