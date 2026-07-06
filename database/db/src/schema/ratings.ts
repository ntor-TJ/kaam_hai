import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Verified-only, bidirectional ratings tied to a job (workers rate contractors,
 * contractors rate workers, owners rate contractors). Because a rating requires
 * a real completed job, fake ratings are structurally hard. The reputation
 * service recomputes the weighted average cached on each profile.
 */
export const ratingsTable = pgTable(
  "ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id").notNull(),
    fromUserId: uuid("from_user_id").notNull(),
    toUserId: uuid("to_user_id").notNull(),
    /** 1..5 */
    score: integer("score").notNull(),
    review: text("review"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // One rating per direction per job.
    uniqueIndex("ratings_job_from_to_uq").on(t.jobId, t.fromUserId, t.toUserId),
    index("ratings_to_user_idx").on(t.toUserId),
  ],
);

export const insertRatingSchema = createInsertSchema(ratingsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertRating = z.infer<typeof insertRatingSchema>;
export type Rating = typeof ratingsTable.$inferSelect;
