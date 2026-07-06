import {
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * A worker's bookmarked jobs. Composite-unique on (worker, job) so saving twice
 * is idempotent.
 */
export const savedJobsTable = pgTable(
  "saved_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workerId: uuid("worker_id").notNull(),
    jobId: uuid("job_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("saved_jobs_worker_job_uq").on(t.workerId, t.jobId),
    index("saved_jobs_worker_idx").on(t.workerId, t.createdAt),
  ],
);

export type SavedJob = typeof savedJobsTable.$inferSelect;
