import {
  applicationsTable,
  auditLogsTable,
  contractorProfilesTable,
  db,
  deviceTokensTable,
  jobsTable,
  localitiesTable,
  ownerProfilesTable,
  payoutsTable,
  projectsTable,
  reportsTable,
  tradesTable,
  usersTable,
  workerProfilesTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, count, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { forbidden, notFound, parse } from "../../lib/http";
import { notifyUser } from "../notifications/dispatcher";
import { requireAuth, requireRole } from "../../middlewares/auth";

const router: IRouter = Router();
const admin = [requireAuth, requireRole("admin")] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function countOf(table: any, where?: any): Promise<number> {
  const q = db.select({ n: count() }).from(table);
  const [row] = await (where ? q.where(where) : q);
  return row?.n ?? 0;
}

// ---- Ops dashboard ---------------------------------------------------------
router.get("/admin/stats", ...admin, async (_req, res) => {
  const [workers, contractors, owners, jobs, openJobs, filledJobs, applications, hires, projects, openReports] =
    await Promise.all([
      countOf(usersTable, and(eq(usersTable.role, "worker"), isNull(usersTable.deletedAt))),
      countOf(usersTable, and(eq(usersTable.role, "contractor"), isNull(usersTable.deletedAt))),
      countOf(usersTable, and(eq(usersTable.role, "owner"), isNull(usersTable.deletedAt))),
      countOf(jobsTable),
      countOf(jobsTable, eq(jobsTable.status, "open")),
      countOf(jobsTable, eq(jobsTable.status, "filled")),
      countOf(applicationsTable),
      countOf(applicationsTable, eq(applicationsTable.status, "accepted")),
      countOf(projectsTable),
      countOf(reportsTable, eq(reportsTable.status, "open")),
    ]);

  const [payoutRow] = await db
    .select({ total: sql<string>`coalesce(sum(${payoutsTable.amountPaise}), 0)` })
    .from(payoutsTable)
    .where(eq(payoutsTable.status, "paid"));

  res.json({
    workers,
    contractors,
    owners,
    totalUsers: workers + contractors + owners,
    jobs,
    openJobs,
    applications,
    hires,
    fillRate: jobs > 0 ? Math.round((filledJobs / jobs) * 100) / 100 : 0,
    payoutsPaise: Number(payoutRow?.total ?? 0),
    projects,
    openReports,
  });
});

// ---- Verification queue ----------------------------------------------------
router.get("/admin/verifications", ...admin, async (_req, res) => {
  const workers = await db
    .select({ userId: workerProfilesTable.userId, name: workerProfilesTable.name, status: workerProfilesTable.aadhaarStatus })
    .from(workerProfilesTable)
    .where(eq(workerProfilesTable.aadhaarStatus, "pending"));
  const contractors = await db
    .select({ userId: contractorProfilesTable.userId, name: contractorProfilesTable.name, status: contractorProfilesTable.verificationStatus })
    .from(contractorProfilesTable)
    .where(eq(contractorProfilesTable.verificationStatus, "pending"));

  res.json([
    ...workers.map((w) => ({ userId: w.userId, role: "worker", name: w.name, kind: "aadhaar", status: w.status })),
    ...contractors.map((c) => ({ userId: c.userId, role: "contractor", name: c.name, kind: "contractor", status: c.status })),
  ]);
});

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().optional(),
});

router.post("/admin/verifications/:userId", ...admin, async (req, res) => {
  const userId = parse(z.string().uuid(), req.params.userId);
  const { decision, reason } = parse(decisionSchema, req.body);
  const status = decision === "approved" ? "verified" : "rejected";

  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) throw notFound("User not found");

  if (user.role === "worker") {
    await db.update(workerProfilesTable).set({ aadhaarStatus: status, updatedAt: new Date() }).where(eq(workerProfilesTable.userId, userId));
  } else if (user.role === "contractor") {
    await db.update(contractorProfilesTable).set({ verificationStatus: status, updatedAt: new Date() }).where(eq(contractorProfilesTable.userId, userId));
  } else {
    throw forbidden("This user has no verification to decide");
  }

  await db.insert(auditLogsTable).values({
    actorId: req.user!.id,
    action: "admin.verification",
    entityType: "user",
    entityId: userId,
    metadata: { decision, reason: reason ?? null },
    ip: req.ip ?? null,
  });
  await notifyUser(userId, {
    type: "announcement",
    title: decision === "approved" ? "Verified ✓" : "Verification update",
    body: decision === "approved" ? "Your account is verified." : `Verification rejected${reason ? `: ${reason}` : ""}.`,
  });

  res.status(204).end();
});

// ---- Reports & moderation --------------------------------------------------
router.get("/admin/reports", ...admin, async (_req, res) => {
  const rows = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt)).limit(200);
  res.json(rows);
});

router.post("/admin/users/:id/suspend", ...admin, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await db.update(usersTable).set({ status: "suspended", updatedAt: new Date() }).where(eq(usersTable.id, id));
  await db.insert(auditLogsTable).values({
    actorId: req.user!.id,
    action: "admin.suspend",
    entityType: "user",
    entityId: id,
    ip: req.ip ?? null,
  });
  res.status(204).end();
});

// ---- Fraud: device tokens shared across accounts --------------------------
router.get("/admin/fraud/duplicate-devices", ...admin, async (_req, res) => {
  const rows = await db.select({ token: deviceTokensTable.token, userId: deviceTokensTable.userId }).from(deviceTokensTable);
  const byToken = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!byToken.has(r.token)) byToken.set(r.token, new Set());
    byToken.get(r.token)!.add(r.userId);
  }
  const dups = [...byToken.entries()]
    .filter(([, users]) => users.size > 1)
    .map(([token, users]) => ({ token, userIds: [...users] }));
  res.json(dups);
});

// ---- Users (paginated, filterable) ----------------------------------------
const userQuerySchema = z.object({
  role: z.enum(["worker", "contractor", "owner", "admin"]).optional(),
  status: z.enum(["active", "suspended", "deleted"]).optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

router.get("/admin/users", ...admin, async (req, res) => {
  const { role, status, q, page, pageSize } = parse(userQuerySchema, req.query);
  const where = and(
    ...(role ? [eq(usersTable.role, role)] : []),
    ...(status ? [eq(usersTable.status, status)] : []),
    ...(q ? [ilike(usersTable.phone, `%${q}%`)] : []),
  );

  const [rows, [totalRow]] = await Promise.all([
    db
      .select({
        u: usersTable,
        wName: workerProfilesTable.name,
        cName: contractorProfilesTable.name,
        oName: ownerProfilesTable.name,
      })
      .from(usersTable)
      .leftJoin(workerProfilesTable, eq(workerProfilesTable.userId, usersTable.id))
      .leftJoin(contractorProfilesTable, eq(contractorProfilesTable.userId, usersTable.id))
      .leftJoin(ownerProfilesTable, eq(ownerProfilesTable.userId, usersTable.id))
      .where(where)
      .orderBy(desc(usersTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: count() }).from(usersTable).where(where),
  ]);

  res.json({
    items: rows.map((r) => ({
      id: r.u.id,
      name: r.wName ?? r.cName ?? r.oName ?? null,
      phone: r.u.phone,
      role: r.u.role,
      status: r.u.status,
      language: r.u.language,
      createdAt: r.u.createdAt,
    })),
    total: totalRow?.n ?? 0,
    page,
    pageSize,
  });
});

router.post("/admin/users/:id/unsuspend", ...admin, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await db.update(usersTable).set({ status: "active", updatedAt: new Date() }).where(eq(usersTable.id, id));
  await db.insert(auditLogsTable).values({
    actorId: req.user!.id,
    action: "admin.unsuspend",
    entityType: "user",
    entityId: id,
    ip: req.ip ?? null,
  });
  res.status(204).end();
});

// ---- Jobs ------------------------------------------------------------------
router.get("/admin/jobs", ...admin, async (req, res) => {
  const status = typeof req.query["status"] === "string" ? req.query["status"] : undefined;
  const rows = await db
    .select({
      job: jobsTable,
      contractorName: contractorProfilesTable.name,
      tradeCode: tradesTable.code,
      localityName: localitiesTable.name,
    })
    .from(jobsTable)
    .leftJoin(contractorProfilesTable, eq(jobsTable.contractorId, contractorProfilesTable.userId))
    .leftJoin(tradesTable, eq(jobsTable.tradeId, tradesTable.id))
    .leftJoin(localitiesTable, eq(jobsTable.localityId, localitiesTable.id))
    .where(status ? eq(jobsTable.status, status as never) : undefined)
    .orderBy(desc(jobsTable.createdAt))
    .limit(100);
  res.json(
    rows.map((r) => ({
      id: r.job.id,
      title: r.job.title,
      status: r.job.status,
      rate: r.job.rate,
      wageType: r.job.wageType,
      workersNeeded: r.job.workersNeeded,
      urgency: r.job.urgency,
      contractorName: r.contractorName,
      tradeCode: r.tradeCode,
      localityName: r.localityName,
      createdAt: r.job.createdAt,
    })),
  );
});

// ---- Payouts ---------------------------------------------------------------
router.get("/admin/payouts", ...admin, async (_req, res) => {
  const rows = await db
    .select({
      p: payoutsTable,
      workerName: workerProfilesTable.name,
      contractorName: contractorProfilesTable.name,
    })
    .from(payoutsTable)
    .leftJoin(workerProfilesTable, eq(payoutsTable.workerId, workerProfilesTable.userId))
    .leftJoin(contractorProfilesTable, eq(payoutsTable.contractorId, contractorProfilesTable.userId))
    .orderBy(desc(payoutsTable.createdAt))
    .limit(100);
  res.json(
    rows.map((r) => ({
      id: r.p.id,
      workerName: r.workerName,
      contractorName: r.contractorName,
      amountPaise: r.p.amountPaise,
      status: r.p.status,
      upiVpa: r.p.upiVpa,
      createdAt: r.p.createdAt,
    })),
  );
});

// ---- Audit log -------------------------------------------------------------
router.get("/admin/audit", ...admin, async (_req, res) => {
  const rows = await db
    .select()
    .from(auditLogsTable)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(200);
  res.json(rows);
});

export default router;
