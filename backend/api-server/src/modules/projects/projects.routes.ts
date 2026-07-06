import {
  contractorProfilesTable,
  db,
  localitiesTable,
  ownerProfilesTable,
  projectsTable,
  quotationsTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, count, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { z } from "zod";

import { forbidden, notFound, parse } from "../../lib/http";
import { requireAuth, requireRole } from "../../middlewares/auth";
import { estimate } from "./estimator";

const router: IRouter = Router();

// ---- AI cost estimator -----------------------------------------------------
const estimateInputSchema = z.object({
  builtUpAreaSqft: z.number().int().positive(),
  floors: z.number().int().positive().optional(),
  finishGrade: z.enum(["basic", "standard", "premium"]).optional(),
});

router.post("/estimate", requireAuth, async (req, res) => {
  const input = parse(estimateInputSchema, req.body);
  res.json(await estimate(input));
});

// ---- Project enrichment ----------------------------------------------------
type ProjectRow = typeof projectsTable.$inferSelect;

async function enrichProjects(rows: ProjectRow[]) {
  if (rows.length === 0) return [];
  const localityIds = rows.map((r) => r.localityId).filter((x): x is string => Boolean(x));
  const ownerIds = [...new Set(rows.map((r) => r.ownerId))];
  const projectIds = rows.map((r) => r.id);

  const [localities, owners, counts] = await Promise.all([
    localityIds.length
      ? db.select({ id: localitiesTable.id, name: localitiesTable.name }).from(localitiesTable).where(inArray(localitiesTable.id, localityIds))
      : Promise.resolve([]),
    db.select({ userId: ownerProfilesTable.userId, name: ownerProfilesTable.name }).from(ownerProfilesTable).where(inArray(ownerProfilesTable.userId, ownerIds)),
    db.select({ pid: quotationsTable.projectId, n: count() }).from(quotationsTable).where(inArray(quotationsTable.projectId, projectIds)).groupBy(quotationsTable.projectId),
  ]);
  const localityMap = new Map(localities.map((l) => [l.id, l.name]));
  const ownerMap = new Map(owners.map((o) => [o.userId, o.name]));
  const countMap = new Map(counts.map((c) => [c.pid, c.n]));

  return rows.map((p) => ({
    ...p,
    localityName: p.localityId ? localityMap.get(p.localityId) ?? null : null,
    ownerName: ownerMap.get(p.ownerId) ?? null,
    quotationCount: countMap.get(p.id) ?? 0,
  }));
}

// ---- Projects --------------------------------------------------------------
const projectInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  localityId: z.string().uuid().optional(),
  builtUpAreaSqft: z.number().int().optional(),
  floors: z.number().int().optional(),
  finishGrade: z.string().optional(),
  budgetPaise: z.number().int().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.post("/projects", requireAuth, requireRole("owner"), async (req, res) => {
  const input = parse(projectInputSchema, req.body);
  const [project] = await db
    .insert(projectsTable)
    .values({
      ownerId: req.user!.id,
      title: input.title,
      description: input.description ?? null,
      localityId: input.localityId ?? null,
      builtUpAreaSqft: input.builtUpAreaSqft ?? null,
      floors: input.floors ?? null,
      finishGrade: input.finishGrade ?? null,
      budgetPaise: input.budgetPaise ?? null,
      startDate: input.startDate ?? null,
    })
    .returning();
  res.status(201).json(project);
});

router.get("/me/projects", requireAuth, requireRole("owner"), async (req, res) => {
  const rows = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.ownerId, req.user!.id))
    .orderBy(desc(projectsTable.createdAt));
  res.json(await enrichProjects(rows));
});

router.get("/projects/open", requireAuth, requireRole("contractor"), async (_req, res) => {
  const rows = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.status, "planning"))
    .orderBy(desc(projectsTable.createdAt))
    .limit(100);
  res.json(await enrichProjects(rows));
});

router.get("/projects/:id", requireAuth, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id)).limit(1);
  if (!project) throw notFound("Project not found");
  const [card] = await enrichProjects([project]);
  res.json(card);
});

// ---- Quotations ------------------------------------------------------------
const quotationInputSchema = z.object({
  amountPaise: z.number().int().positive(),
  timelineDays: z.number().int().optional(),
  notes: z.string().optional(),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.post(
  "/projects/:id/quotations",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const projectId = parse(z.string().uuid(), req.params.id);
    const input = parse(quotationInputSchema, req.body);
    const [project] = await db.select({ id: projectsTable.id }).from(projectsTable).where(eq(projectsTable.id, projectId)).limit(1);
    if (!project) throw notFound("Project not found");
    const [quotation] = await db
      .insert(quotationsTable)
      .values({
        projectId,
        contractorId: req.user!.id,
        amountPaise: input.amountPaise,
        timelineDays: input.timelineDays ?? null,
        notes: input.notes ?? null,
        validUntil: input.validUntil ?? null,
      })
      .returning();
    res.status(201).json(quotation);
  },
);

router.get("/projects/:id/quotations", requireAuth, requireRole("owner"), async (req, res) => {
  const projectId = parse(z.string().uuid(), req.params.id);
  const [project] = await db.select({ ownerId: projectsTable.ownerId }).from(projectsTable).where(eq(projectsTable.id, projectId)).limit(1);
  if (!project) throw notFound("Project not found");
  if (project.ownerId !== req.user!.id) throw forbidden("Not your project");

  const rows = await db
    .select({
      q: quotationsTable,
      name: contractorProfilesTable.name,
      company: contractorProfilesTable.company,
      rating: contractorProfilesTable.ratingAvg,
      verification: contractorProfilesTable.verificationStatus,
    })
    .from(quotationsTable)
    .leftJoin(contractorProfilesTable, eq(quotationsTable.contractorId, contractorProfilesTable.userId))
    .where(eq(quotationsTable.projectId, projectId))
    .orderBy(desc(quotationsTable.createdAt));

  res.json(
    rows.map((r) => ({
      ...r.q,
      contractorName: r.name,
      contractorCompany: r.company,
      contractorRating: r.rating,
      contractorVerified: r.verification === "verified",
    })),
  );
});

router.get("/me/quotations", requireAuth, requireRole("contractor"), async (req, res) => {
  const rows = await db
    .select()
    .from(quotationsTable)
    .where(eq(quotationsTable.contractorId, req.user!.id))
    .orderBy(desc(quotationsTable.createdAt));
  res.json(rows);
});

const quotationStatusSchema = z.object({ status: z.enum(["accepted", "rejected"]) });

router.patch("/quotations/:id", requireAuth, requireRole("owner"), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const { status } = parse(quotationStatusSchema, req.body);

  const [row] = await db
    .select({ q: quotationsTable, ownerId: projectsTable.ownerId })
    .from(quotationsTable)
    .innerJoin(projectsTable, eq(quotationsTable.projectId, projectsTable.id))
    .where(eq(quotationsTable.id, id))
    .limit(1);
  if (!row) throw notFound("Quotation not found");
  if (row.ownerId !== req.user!.id) throw forbidden("Not your project");

  const [updated] = await db
    .update(quotationsTable)
    .set({ status, updatedAt: new Date() })
    .where(eq(quotationsTable.id, id))
    .returning();

  if (status === "accepted") {
    // Award the project and decline the other bids.
    await db.update(projectsTable).set({ status: "in_progress", updatedAt: new Date() }).where(eq(projectsTable.id, row.q.projectId));
    await db
      .update(quotationsTable)
      .set({ status: "rejected", updatedAt: new Date() })
      .where(and(eq(quotationsTable.projectId, row.q.projectId), ne(quotationsTable.id, id), eq(quotationsTable.status, "submitted")));
  }
  res.json(updated);
});

// ---- Contractor search (owner) --------------------------------------------
const searchSchema = z.object({
  city: z.string().optional(),
  minRating: z.coerce.number().optional(),
  verifiedOnly: z.enum(["true", "false"]).optional().transform((v) => v === "true"),
});

router.get("/contractors/search", requireAuth, requireRole("owner"), async (req, res) => {
  const { city, minRating, verifiedOnly } = parse(searchSchema, req.query);
  const rows = await db
    .select({ c: contractorProfilesTable, city: localitiesTable.city, localityName: localitiesTable.name })
    .from(contractorProfilesTable)
    .leftJoin(localitiesTable, eq(contractorProfilesTable.officeLocalityId, localitiesTable.id))
    .where(
      and(
        ...(verifiedOnly ? [eq(contractorProfilesTable.verificationStatus, "verified")] : []),
        ...(minRating !== undefined ? [gte(contractorProfilesTable.ratingAvg, minRating)] : []),
        ...(city ? [eq(localitiesTable.city, city)] : []),
      ),
    )
    .orderBy(desc(contractorProfilesTable.ratingAvg))
    .limit(100);

  res.json(
    rows.map((r) => ({
      userId: r.c.userId,
      name: r.c.name,
      company: r.c.company,
      ratingAvg: r.c.ratingAvg,
      ratingCount: r.c.ratingCount,
      projectsCompleted: r.c.projectsCompleted,
      verified: r.c.verificationStatus === "verified",
      city: r.city,
      localityName: r.localityName,
    })),
  );
});

export default router;
