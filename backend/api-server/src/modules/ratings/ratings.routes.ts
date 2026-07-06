import {
  applicationsTable,
  contractorProfilesTable,
  db,
  jobsTable,
  ratingsTable,
  usersTable,
  workerProfilesTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { conflict, forbidden, notFound, parse } from "../../lib/http";
import { personBriefs } from "../../lib/person";
import { requireAuth } from "../../middlewares/auth";

const router: IRouter = Router();

const DONE_STATUSES = ["filled", "completed"] as const;

/** Recompute a user's cached reputation from all ratings received. */
async function recomputeReputation(userId: string, role: string): Promise<void> {
  const [agg] = await db
    .select({ avg: sql<string>`coalesce(avg(${ratingsTable.score}), 0)`, cnt: count() })
    .from(ratingsTable)
    .where(eq(ratingsTable.toUserId, userId));
  const ratingAvg = Math.round(Number(agg?.avg ?? 0) * 100) / 100;
  const ratingCount = agg?.cnt ?? 0;
  if (role === "worker") {
    await db
      .update(workerProfilesTable)
      .set({ ratingAvg, ratingCount })
      .where(eq(workerProfilesTable.userId, userId));
  } else if (role === "contractor") {
    await db
      .update(contractorProfilesTable)
      .set({ ratingAvg, ratingCount })
      .where(eq(contractorProfilesTable.userId, userId));
  }
}

const ratingInputSchema = z.object({
  toUserId: z.string().uuid(),
  jobId: z.string().uuid(),
  score: z.number().int().min(1).max(5),
  review: z.string().optional(),
});

router.post("/ratings", requireAuth, async (req, res) => {
  const { toUserId, jobId, score, review } = parse(ratingInputSchema, req.body);
  const { id: fromUserId, role } = req.user!;
  if (toUserId === fromUserId) throw forbidden("You can't rate yourself");

  const [job] = await db
    .select({ id: jobsTable.id, contractorId: jobsTable.contractorId, status: jobsTable.status })
    .from(jobsTable)
    .where(eq(jobsTable.id, jobId))
    .limit(1);
  if (!job) throw notFound("Job not found");
  if (!DONE_STATUSES.includes(job.status as (typeof DONE_STATUSES)[number])) {
    throw forbidden("You can only rate after the job is done");
  }

  // Verify a real working relationship for this job.
  let ok = false;
  let toRole = "";
  if (role === "worker") {
    // Worker rates the job's contractor; worker must have been hired.
    if (job.contractorId === toUserId) {
      const [hired] = await db
        .select({ id: applicationsTable.id })
        .from(applicationsTable)
        .where(
          and(
            eq(applicationsTable.jobId, jobId),
            eq(applicationsTable.workerId, fromUserId),
            eq(applicationsTable.status, "accepted"),
          ),
        )
        .limit(1);
      ok = Boolean(hired);
      toRole = "contractor";
    }
  } else if (role === "contractor") {
    // Contractor rates a worker they hired on their own job.
    if (job.contractorId === fromUserId) {
      const [hired] = await db
        .select({ id: applicationsTable.id })
        .from(applicationsTable)
        .where(
          and(
            eq(applicationsTable.jobId, jobId),
            eq(applicationsTable.workerId, toUserId),
            eq(applicationsTable.status, "accepted"),
          ),
        )
        .limit(1);
      ok = Boolean(hired);
      toRole = "worker";
    }
  }
  if (!ok) throw forbidden("No verified working relationship for this job");

  let rating;
  try {
    [rating] = await db
      .insert(ratingsTable)
      .values({ jobId, fromUserId, toUserId, score, review: review ?? null })
      .returning();
  } catch {
    throw conflict("already_rated", "You've already rated this job");
  }

  await recomputeReputation(toUserId, toRole);
  res.json(rating);
});

// ---- Reviews received by a user --------------------------------------------
router.get("/users/:userId/ratings", async (req, res) => {
  const userId = parse(z.string().uuid(), req.params.userId);
  const rows = await db
    .select({ rating: ratingsTable, fromUserId: ratingsTable.fromUserId, jobTitle: jobsTable.title })
    .from(ratingsTable)
    .innerJoin(jobsTable, eq(ratingsTable.jobId, jobsTable.id))
    .where(eq(ratingsTable.toUserId, userId))
    .orderBy(desc(ratingsTable.createdAt))
    .limit(100);

  const briefs = await personBriefs(rows.map((r) => r.fromUserId));
  res.json(
    rows.map((r) => ({
      id: r.rating.id,
      score: r.rating.score,
      review: r.rating.review,
      fromName: briefs.get(r.fromUserId)?.name ?? null,
      jobTitle: r.jobTitle,
      createdAt: r.rating.createdAt,
    })),
  );
});

// ---- Jobs the current user can still rate ----------------------------------
router.get("/ratings/pending", requireAuth, async (req, res) => {
  const { id: userId, role } = req.user!;

  // Jobs I already rated (by job), so we can exclude them.
  const rated = await db
    .select({ jobId: ratingsTable.jobId })
    .from(ratingsTable)
    .where(eq(ratingsTable.fromUserId, userId));
  const ratedJobs = new Set(rated.map((r) => r.jobId));

  let candidates: { jobId: string; jobTitle: string | null; counterpartyId: string }[] = [];
  if (role === "worker") {
    const rows = await db
      .select({ jobId: jobsTable.id, jobTitle: jobsTable.title, counterpartyId: jobsTable.contractorId })
      .from(applicationsTable)
      .innerJoin(jobsTable, eq(applicationsTable.jobId, jobsTable.id))
      .where(
        and(
          eq(applicationsTable.workerId, userId),
          eq(applicationsTable.status, "accepted"),
        ),
      );
    candidates = rows.filter((r) => !ratedJobs.has(r.jobId));
  } else if (role === "contractor") {
    const rows = await db
      .select({ jobId: jobsTable.id, jobTitle: jobsTable.title, counterpartyId: applicationsTable.workerId })
      .from(jobsTable)
      .innerJoin(applicationsTable, eq(applicationsTable.jobId, jobsTable.id))
      .where(
        and(
          eq(jobsTable.contractorId, userId),
          eq(applicationsTable.status, "accepted"),
        ),
      );
    candidates = rows
      .filter((r) => r.counterpartyId && !ratedJobs.has(r.jobId))
      .map((r) => ({ jobId: r.jobId, jobTitle: r.jobTitle, counterpartyId: r.counterpartyId! }));
  }

  const briefs = await personBriefs(candidates.map((c) => c.counterpartyId));
  res.json(
    candidates.map((c) => ({
      jobId: c.jobId,
      jobTitle: c.jobTitle,
      counterpartyId: c.counterpartyId,
      counterpartyName: briefs.get(c.counterpartyId)?.name ?? null,
    })),
  );
});

export default router;
