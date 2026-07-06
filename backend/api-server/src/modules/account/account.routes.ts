import {
  applicationsTable,
  attendanceTable,
  contractorProfilesTable,
  db,
  deviceTokensTable,
  messagesTable,
  ownerProfilesTable,
  payoutsTable,
  ratingsTable,
  refreshTokensTable,
  reportsTable,
  usersTable,
  walletLedgerTable,
  workerProfilesTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { eq, or } from "drizzle-orm";
import { z } from "zod";

import { parse } from "../../lib/http";
import { requireAuth } from "../../middlewares/auth";

const router: IRouter = Router();

// ---- Report abuse ----------------------------------------------------------
const reportInputSchema = z.object({
  targetType: z.enum(["user", "job", "message", "review", "project"]),
  targetId: z.string().uuid().optional(),
  reason: z.string().min(1),
});

router.post("/reports", requireAuth, async (req, res) => {
  const input = parse(reportInputSchema, req.body);
  const [report] = await db
    .insert(reportsTable)
    .values({
      reporterId: req.user!.id,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      reason: input.reason,
    })
    .returning();
  res.status(201).json(report);
});

// ---- DPDP: export my data --------------------------------------------------
router.get("/me/export", requireAuth, async (req, res) => {
  const id = req.user!.id;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  const [workerProfile] = await db.select().from(workerProfilesTable).where(eq(workerProfilesTable.userId, id)).limit(1);
  const [contractorProfile] = await db.select().from(contractorProfilesTable).where(eq(contractorProfilesTable.userId, id)).limit(1);
  const [ownerProfile] = await db.select().from(ownerProfilesTable).where(eq(ownerProfilesTable.userId, id)).limit(1);
  const [applications, attendance, wallet, payouts, ratings, messages] = await Promise.all([
    db.select().from(applicationsTable).where(eq(applicationsTable.workerId, id)),
    db.select().from(attendanceTable).where(eq(attendanceTable.workerId, id)),
    db.select().from(walletLedgerTable).where(eq(walletLedgerTable.userId, id)),
    db.select().from(payoutsTable).where(or(eq(payoutsTable.workerId, id), eq(payoutsTable.contractorId, id))),
    db.select().from(ratingsTable).where(or(eq(ratingsTable.fromUserId, id), eq(ratingsTable.toUserId, id))),
    db.select().from(messagesTable).where(eq(messagesTable.senderId, id)),
  ]);

  res.json({
    exportedAt: new Date().toISOString(),
    user,
    profile: workerProfile ?? contractorProfile ?? ownerProfile ?? null,
    applications,
    attendance,
    wallet,
    payouts,
    ratings,
    messages,
  });
});

// ---- DPDP: right to erasure ------------------------------------------------
router.delete("/me", requireAuth, async (req, res) => {
  const id = req.user!.id;
  const now = new Date();

  await db.transaction(async (tx) => {
    // Soft-delete + scrub PII on the user record.
    await tx
      .update(usersTable)
      .set({ status: "deleted", deletedAt: now, phone: `deleted:${id}`, updatedAt: now })
      .where(eq(usersTable.id, id));

    // Scrub role profiles.
    await tx
      .update(workerProfilesTable)
      .set({ name: "Deleted user", photoUrl: null, aadhaarMasked: null, eshramId: null, bocwId: null, upiVpa: null, isAvailable: false, updatedAt: now })
      .where(eq(workerProfilesTable.userId, id));
    await tx
      .update(contractorProfilesTable)
      .set({ name: "Deleted user", photoUrl: null, gstNumber: null, licenseUrl: null, updatedAt: now })
      .where(eq(contractorProfilesTable.userId, id));
    await tx
      .update(ownerProfilesTable)
      .set({ name: "Deleted user", photoUrl: null, updatedAt: now })
      .where(eq(ownerProfilesTable.userId, id));

    // Revoke sessions + push tokens.
    await tx.update(refreshTokensTable).set({ revokedAt: now }).where(eq(refreshTokensTable.userId, id));
    await tx.delete(deviceTokensTable).where(eq(deviceTokensTable.userId, id));
  });

  res.status(204).end();
});

export default router;
