import {
  applicationsTable,
  contractorProfilesTable,
  db,
  jobsTable,
  localitiesTable,
  savedJobsTable,
  tradesTable,
  usersTable,
  workerProfilesTable,
  workerSkillsTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
} from "drizzle-orm";
import { z } from "zod";

import { requireAuth, requireRole } from "../../middlewares/auth";
import { emit } from "../../lib/events";
import { conflict, forbidden, notFound, parse } from "../../lib/http";
import { boundingBox, haversineKm } from "./geo";

const router: IRouter = Router();

// ---- Enrichment (trade + contractor + locality) ----------------------------
const jobCardSelect = {
  job: jobsTable,
  tradeCode: tradesTable.code,
  tradeNameI18nKey: tradesTable.nameI18nKey,
  contractorName: contractorProfilesTable.name,
  contractorCompany: contractorProfilesTable.company,
  contractorRating: contractorProfilesTable.ratingAvg,
  contractorVerification: contractorProfilesTable.verificationStatus,
  localityName: localitiesTable.name,
};

function jobCardBase() {
  return db
    .select(jobCardSelect)
    .from(jobsTable)
    .leftJoin(tradesTable, eq(jobsTable.tradeId, tradesTable.id))
    .leftJoin(
      contractorProfilesTable,
      eq(jobsTable.contractorId, contractorProfilesTable.userId),
    )
    .leftJoin(localitiesTable, eq(jobsTable.localityId, localitiesTable.id));
}

type JobCardRow = Awaited<ReturnType<typeof jobCardBase>>[number];

function mapJobRow(row: JobCardRow) {
  return {
    ...row.job,
    tradeCode: row.tradeCode,
    tradeNameI18nKey: row.tradeNameI18nKey,
    contractorName: row.contractorName,
    contractorCompany: row.contractorCompany,
    contractorRating: row.contractorRating,
    contractorVerified: row.contractorVerification === "verified",
    localityName: row.localityName,
  };
}

/** Blend distance, contractor rating, urgency and freshness into one score. */
function rankJob(
  distanceKm: number,
  radiusKm: number,
  rating: number | null,
  urgency: string,
  createdAt: Date,
): number {
  const distanceScore = Math.max(0, 1 - distanceKm / radiusKm);
  const ratingScore = (rating ?? 0) / 5;
  const urgencyBonus = urgency === "urgent" ? 1 : 0;
  const ageDays = (Date.now() - new Date(createdAt).getTime()) / 86_400_000;
  const recencyScore = Math.max(0, 1 - Math.min(ageDays, 14) / 14);
  const score =
    0.5 * distanceScore +
    0.3 * ratingScore +
    0.1 * urgencyBonus +
    0.1 * recencyScore;
  return Math.round(score * 10_000) / 10_000;
}

// ---- List jobs (paginated, enriched) --------------------------------------
const listQuerySchema = z.object({
  tradeId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

router.get("/jobs", async (req, res) => {
  const { tradeId, page, pageSize } = parse(listQuerySchema, req.query);
  const where = and(
    eq(jobsTable.status, "open"),
    eq(jobsTable.isActive, true),
    ...(tradeId ? [eq(jobsTable.tradeId, tradeId)] : []),
  );

  const [rows, [totalRow]] = await Promise.all([
    jobCardBase()
      .where(where)
      .orderBy(desc(jobsTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(jobsTable).where(where),
  ]);

  res.json({
    items: rows.map(mapJobRow),
    page,
    pageSize,
    total: totalRow?.total ?? 0,
  });
});

// ---- Nearby jobs (ranked) --------------------------------------------------
const nearbyQuerySchema = z.object({
  lat: z.coerce.number(),
  lng: z.coerce.number(),
  radiusKm: z.coerce.number().positive().max(100).default(5),
  tradeId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

router.get("/jobs/nearby", async (req, res) => {
  const { lat, lng, radiusKm, tradeId, limit } = parse(
    nearbyQuerySchema,
    req.query,
  );
  const box = boundingBox(lat, lng, radiusKm);

  const candidates = await jobCardBase()
    .where(
      and(
        eq(jobsTable.status, "open"),
        eq(jobsTable.isActive, true),
        isNotNull(jobsTable.lat),
        isNotNull(jobsTable.lng),
        gte(jobsTable.lat, box.minLat),
        lte(jobsTable.lat, box.maxLat),
        gte(jobsTable.lng, box.minLng),
        lte(jobsTable.lng, box.maxLng),
        ...(tradeId ? [eq(jobsTable.tradeId, tradeId)] : []),
      ),
    )
    .limit(500);

  const ranked = candidates
    .map((row) => {
      const distanceKm = haversineKm(lat, lng, row.job.lat!, row.job.lng!);
      return {
        ...mapJobRow(row),
        distanceKm: Math.round(distanceKm * 100) / 100,
        rankScore: rankJob(
          distanceKm,
          radiusKm,
          row.contractorRating,
          row.job.urgency,
          row.job.createdAt,
        ),
      };
    })
    .filter((j) => j.distanceKm <= radiusKm)
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, limit);

  res.json(ranked);
});

// ---- Nearby available workers (contractor board) ---------------------------
router.get(
  "/workers/nearby",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const { lat, lng, radiusKm, tradeId, limit } = parse(
      nearbyQuerySchema,
      req.query,
    );
    const box = boundingBox(lat, lng, radiusKm);

    // Restrict to workers holding the requested trade, if any.
    let tradeWorkerIds: string[] | null = null;
    if (tradeId) {
      const skillRows = await db
        .select({ workerId: workerSkillsTable.workerId })
        .from(workerSkillsTable)
        .where(eq(workerSkillsTable.tradeId, tradeId));
      tradeWorkerIds = [...new Set(skillRows.map((r) => r.workerId))];
      if (tradeWorkerIds.length === 0) {
        res.json([]);
        return;
      }
    }

    const rows = await db
      .select({ profile: workerProfilesTable, primaryTradeCode: tradesTable.code })
      .from(workerProfilesTable)
      .leftJoin(
        workerSkillsTable,
        and(
          eq(workerSkillsTable.workerId, workerProfilesTable.userId),
          eq(workerSkillsTable.isPrimary, true),
        ),
      )
      .leftJoin(tradesTable, eq(tradesTable.id, workerSkillsTable.tradeId))
      .where(
        and(
          eq(workerProfilesTable.isAvailable, true),
          isNotNull(workerProfilesTable.lastLat),
          isNotNull(workerProfilesTable.lastLng),
          gte(workerProfilesTable.lastLat, box.minLat),
          lte(workerProfilesTable.lastLat, box.maxLat),
          gte(workerProfilesTable.lastLng, box.minLng),
          lte(workerProfilesTable.lastLng, box.maxLng),
          ...(tradeWorkerIds
            ? [inArray(workerProfilesTable.userId, tradeWorkerIds)]
            : []),
        ),
      )
      .limit(500);

    const nearby = rows
      .map((row) => {
        const p = row.profile;
        const distanceKm = haversineKm(lat, lng, p.lastLat!, p.lastLng!);
        return {
          userId: p.userId,
          name: p.name,
          photoUrl: p.photoUrl,
          experienceYears: p.experienceYears,
          primaryTradeCode: row.primaryTradeCode,
          expectedDayRate: p.expectedDayRate,
          ratingAvg: p.ratingAvg,
          ratingCount: p.ratingCount,
          jobsCompleted: p.jobsCompleted,
          languages: p.languages,
          distanceKm: Math.round(distanceKm * 100) / 100,
        };
      })
      .filter((w) => w.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);

    res.json(nearby);
  },
);

// ---- Saved / bookmarked jobs ----------------------------------------------
router.get(
  "/me/saved-jobs",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const rows = await db
      .select(jobCardSelect)
      .from(savedJobsTable)
      .innerJoin(jobsTable, eq(savedJobsTable.jobId, jobsTable.id))
      .leftJoin(tradesTable, eq(jobsTable.tradeId, tradesTable.id))
      .leftJoin(
        contractorProfilesTable,
        eq(jobsTable.contractorId, contractorProfilesTable.userId),
      )
      .leftJoin(localitiesTable, eq(jobsTable.localityId, localitiesTable.id))
      .where(eq(savedJobsTable.workerId, req.user!.id))
      .orderBy(desc(savedJobsTable.createdAt));
    res.json(rows.map(mapJobRow));
  },
);

router.post(
  "/jobs/:id/save",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const jobId = parse(z.string().uuid(), req.params.id);
    await db
      .insert(savedJobsTable)
      .values({ workerId: req.user!.id, jobId })
      .onConflictDoNothing();
    res.status(204).end();
  },
);

router.delete(
  "/jobs/:id/save",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const jobId = parse(z.string().uuid(), req.params.id);
    await db
      .delete(savedJobsTable)
      .where(
        and(
          eq(savedJobsTable.workerId, req.user!.id),
          eq(savedJobsTable.jobId, jobId),
        ),
      );
    res.status(204).end();
  },
);

// ---- Create job ------------------------------------------------------------
const jobInputSchema = z.object({
  tradeId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  workersNeeded: z.number().int().min(1).max(500).default(1),
  wageType: z.enum(["daily", "monthly", "piece"]).default("daily"),
  rate: z.number().int().positive(),
  localityId: z.string().uuid().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  address: z.string().optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "startDate must be YYYY-MM-DD")
    .optional(),
  durationDays: z.number().int().positive().max(3650).optional(),
  urgency: z.enum(["normal", "urgent"]).default("normal"),
});

router.post("/jobs", requireAuth, requireRole("contractor"), async (req, res) => {
  const input = parse(jobInputSchema, req.body);
  const [job] = await db
    .insert(jobsTable)
    .values({
      contractorId: req.user!.id,
      tradeId: input.tradeId,
      title: input.title,
      description: input.description ?? null,
      workersNeeded: input.workersNeeded,
      wageType: input.wageType,
      rate: input.rate,
      localityId: input.localityId ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      address: input.address ?? null,
      startDate: input.startDate ?? null,
      durationDays: input.durationDays ?? null,
      urgency: input.urgency,
    })
    .returning();
  res.status(201).json(job);
});

// ---- Get one job (enriched) -----------------------------------------------
router.get("/jobs/:id", async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const [row] = await jobCardBase().where(eq(jobsTable.id, id)).limit(1);
  if (!row) throw notFound("Job not found");
  res.json(mapJobRow(row));
});

// ---- Apply to a job --------------------------------------------------------
const applyInputSchema = z.object({
  note: z.string().optional(),
  gangId: z.string().uuid().optional(),
});

router.post(
  "/jobs/:id/apply",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const jobId = parse(z.string().uuid(), req.params.id);
    const input = parse(applyInputSchema, req.body ?? {});
    const workerId = req.user!.id;

    const [job] = await db
      .select({ id: jobsTable.id, status: jobsTable.status })
      .from(jobsTable)
      .where(eq(jobsTable.id, jobId))
      .limit(1);
    if (!job) throw notFound("Job not found");
    if (job.status !== "open") throw conflict("job_closed", "Job is not open");

    try {
      const [application] = await db
        .insert(applicationsTable)
        .values({
          jobId,
          workerId,
          gangId: input.gangId ?? null,
          note: input.note ?? null,
        })
        .returning();
      emit("ApplicationCreated", { jobId, workerId });
      res.status(201).json(application);
    } catch {
      throw conflict("already_applied", "You have already applied to this job");
    }
  },
);

// ---- List my applications (enriched) --------------------------------------
router.get("/applications", requireAuth, async (req, res) => {
  const { id, role } = req.user!;

  if (role === "worker") {
    // Worker sees the job (+ contractor) each application is for.
    const rows = await db
      .select({
        app: applicationsTable,
        jobTitle: jobsTable.title,
        contractorId: jobsTable.contractorId,
        contractorPhone: usersTable.phone,
        rate: jobsTable.rate,
        wageType: jobsTable.wageType,
        jobStatus: jobsTable.status,
        tradeCode: tradesTable.code,
        localityName: localitiesTable.name,
        contractorName: contractorProfilesTable.name,
      })
      .from(applicationsTable)
      .innerJoin(jobsTable, eq(applicationsTable.jobId, jobsTable.id))
      .leftJoin(tradesTable, eq(jobsTable.tradeId, tradesTable.id))
      .leftJoin(localitiesTable, eq(jobsTable.localityId, localitiesTable.id))
      .leftJoin(
        contractorProfilesTable,
        eq(jobsTable.contractorId, contractorProfilesTable.userId),
      )
      .leftJoin(usersTable, eq(usersTable.id, jobsTable.contractorId))
      .where(eq(applicationsTable.workerId, id))
      .orderBy(desc(applicationsTable.createdAt));

    res.json(
      rows.map((r) => ({
        id: r.app.id,
        jobId: r.app.jobId,
        workerId: r.app.workerId,
        status: r.app.status,
        note: r.app.note,
        createdAt: r.app.createdAt,
        job: {
          id: r.app.jobId,
          title: r.jobTitle,
          contractorId: r.contractorId,
          contractorPhone: r.contractorPhone,
          tradeCode: r.tradeCode,
          rate: r.rate,
          wageType: r.wageType,
          status: r.jobStatus,
          localityName: r.localityName,
          contractorName: r.contractorName,
        },
        worker: null,
      })),
    );
    return;
  }

  // Contractor sees the worker behind each application to their jobs.
  const rows = await db
    .select({
      app: applicationsTable,
      jobTitle: jobsTable.title,
      rate: jobsTable.rate,
      wageType: jobsTable.wageType,
      jobStatus: jobsTable.status,
      wName: workerProfilesTable.name,
      wPhone: usersTable.phone,
      wPhoto: workerProfilesTable.photoUrl,
      wExp: workerProfilesTable.experienceYears,
      wRating: workerProfilesTable.ratingAvg,
      wTradeCode: tradesTable.code,
    })
    .from(applicationsTable)
    .innerJoin(jobsTable, eq(applicationsTable.jobId, jobsTable.id))
    .leftJoin(
      workerProfilesTable,
      eq(applicationsTable.workerId, workerProfilesTable.userId),
    )
    .leftJoin(usersTable, eq(usersTable.id, applicationsTable.workerId))
    .leftJoin(
      workerSkillsTable,
      and(
        eq(workerSkillsTable.workerId, applicationsTable.workerId),
        eq(workerSkillsTable.isPrimary, true),
      ),
    )
    .leftJoin(tradesTable, eq(tradesTable.id, workerSkillsTable.tradeId))
    .where(eq(jobsTable.contractorId, id))
    .orderBy(desc(applicationsTable.createdAt));

  res.json(
    rows.map((r) => ({
      id: r.app.id,
      jobId: r.app.jobId,
      workerId: r.app.workerId,
      status: r.app.status,
      note: r.app.note,
      createdAt: r.app.createdAt,
      job: {
        id: r.app.jobId,
        title: r.jobTitle,
        rate: r.rate,
        wageType: r.wageType,
        status: r.jobStatus,
      },
      worker: r.app.workerId
        ? {
            userId: r.app.workerId,
            name: r.wName ?? "Worker",
            phone: r.wPhone,
            photoUrl: r.wPhoto,
            experienceYears: r.wExp ?? 0,
            ratingAvg: r.wRating ?? 0,
            primaryTradeCode: r.wTradeCode,
          }
        : null,
    })),
  );
});

// ---- Withdraw an application (worker) -------------------------------------
router.post(
  "/applications/:id/withdraw",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const applicationId = parse(z.string().uuid(), req.params.id);
    const [app] = await db
      .select()
      .from(applicationsTable)
      .where(eq(applicationsTable.id, applicationId))
      .limit(1);
    if (!app) throw notFound("Application not found");
    if (app.workerId !== req.user!.id) throw forbidden("Not your application");

    const [updated] = await db
      .update(applicationsTable)
      .set({ status: "withdrawn", updatedAt: new Date() })
      .where(eq(applicationsTable.id, applicationId))
      .returning();
    res.json(updated);
  },
);

// ---- Accept / reject an application ---------------------------------------
const statusUpdateSchema = z.object({
  status: z.enum(["shortlisted", "accepted", "rejected"]),
});

router.patch(
  "/applications/:id/status",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const applicationId = parse(z.string().uuid(), req.params.id);
    const { status } = parse(statusUpdateSchema, req.body);
    const contractorId = req.user!.id;

    const [row] = await db
      .select({ application: applicationsTable, job: jobsTable })
      .from(applicationsTable)
      .innerJoin(jobsTable, eq(applicationsTable.jobId, jobsTable.id))
      .where(eq(applicationsTable.id, applicationId))
      .limit(1);
    if (!row) throw notFound("Application not found");
    if (row.job.contractorId !== contractorId) {
      throw forbidden("Not your job");
    }

    const [updated] = await db
      .update(applicationsTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(applicationsTable.id, applicationId))
      .returning();

    if (status === "accepted" && updated?.workerId) {
      emit("WorkerHired", {
        jobId: row.job.id,
        workerId: updated.workerId,
        contractorId,
      });

      // Auto-close the job once enough workers have been accepted.
      const [{ accepted }] = await db
        .select({ accepted: count() })
        .from(applicationsTable)
        .where(
          and(
            eq(applicationsTable.jobId, row.job.id),
            eq(applicationsTable.status, "accepted"),
          ),
        );
      if ((accepted ?? 0) >= row.job.workersNeeded) {
        await db
          .update(jobsTable)
          .set({ status: "filled", isActive: false, updatedAt: new Date() })
          .where(eq(jobsTable.id, row.job.id));
      }
    }

    res.json(updated);
  },
);

export default router;
