import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { applicationStatus } from "./enums";

/**
 * A worker's (or gang's) application to a job. Exactly one of
 * (workerId, gangId) is set. Transition to `accepted` emits a `WorkerHired`
 * domain event that fans out to notifications.
 */
export const applicationsTable = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id").notNull(),
    workerId: uuid("worker_id"),
    gangId: uuid("gang_id"),
    status: applicationStatus("status").notNull().default("applied"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // A worker applies to a given job at most once.
    uniqueIndex("applications_job_worker_uq").on(t.jobId, t.workerId),
    index("applications_worker_idx").on(t.workerId, t.status),
    index("applications_job_idx").on(t.jobId, t.status),
  ],
);

export const insertApplicationSchema = createInsertSchema(
  applicationsTable,
).omit({ id: true, status: true, createdAt: true, updatedAt: true });
export type InsertApplication = z.infer<typeof insertApplicationSchema>;
export type Application = typeof applicationsTable.$inferSelect;
