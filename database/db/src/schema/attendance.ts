import {
  date,
  doublePrecision,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { attendanceStatus } from "./enums";

/**
 * Daily attendance per (job, worker). Geo-fenced check-in captures the on-site
 * lat/lng so a contractor can trust presence. Half-day and overtime are modelled
 * because construction payroll depends on them.
 */
export const attendanceTable = pgTable(
  "attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id").notNull(),
    workerId: uuid("worker_id").notNull(),
    workDate: date("work_date").notNull(),
    status: attendanceStatus("status").notNull().default("full_day"),
    checkInAt: timestamp("check_in_at", { withTimezone: true }),
    checkOutAt: timestamp("check_out_at", { withTimezone: true }),
    checkInLat: doublePrecision("check_in_lat"),
    checkInLng: doublePrecision("check_in_lng"),
    /** Set once this day's earnings are included in a settlement payout. */
    payoutId: uuid("payout_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("attendance_job_worker_date_uq").on(
      t.jobId,
      t.workerId,
      t.workDate,
    ),
    index("attendance_worker_date_idx").on(t.workerId, t.workDate),
  ],
);

export const insertAttendanceSchema = createInsertSchema(attendanceTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type Attendance = typeof attendanceTable.$inferSelect;
