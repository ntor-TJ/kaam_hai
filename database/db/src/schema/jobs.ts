import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { jobStatus, urgency, wageType } from "./enums";

/**
 * A job posting by a contractor. Supports gang hiring (`workersNeeded` > 1) and
 * the three wage types. Location is denormalized (lat/lng) so the nearby-search
 * query stays index-friendly without a join.
 */
export const jobsTable = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contractorId: uuid("contractor_id").notNull(),
    tradeId: uuid("trade_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    workersNeeded: integer("workers_needed").notNull().default(1),
    wageType: wageType("wage_type").notNull().default("daily"),
    /** Rate in rupees; interpretation depends on wageType. */
    rate: integer("rate").notNull(),
    localityId: uuid("locality_id"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    address: text("address"),
    startDate: date("start_date"),
    durationDays: integer("duration_days"),
    urgency: urgency("urgency").notNull().default("normal"),
    status: jobStatus("status").notNull().default("open"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Feed query: open jobs for a trade, newest first.
    index("jobs_status_trade_idx").on(t.status, t.tradeId, t.createdAt),
    index("jobs_contractor_idx").on(t.contractorId),
    // Bounding-box prefilter for nearby search.
    index("jobs_geo_idx").on(t.lat, t.lng),
  ],
);

export const insertJobSchema = createInsertSchema(jobsTable).omit({
  id: true,
  status: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobsTable.$inferSelect;
