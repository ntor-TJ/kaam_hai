import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Abuse / content reports raised by users, triaged by admins.
 * `targetType` is e.g. "user" | "job" | "message" | "review".
 */
export const reportsTable = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: uuid("reporter_id").notNull(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id"),
    reason: text("reason").notNull(),
    /** open | reviewing | actioned | dismissed */
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("reports_status_idx").on(t.status, t.createdAt)],
);

export type Report = typeof reportsTable.$inferSelect;
