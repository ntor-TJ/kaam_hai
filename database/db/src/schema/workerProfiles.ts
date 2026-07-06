import {
  boolean,
  doublePrecision,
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

import { verificationStatus, wageType } from "./enums";

/**
 * Worker profile (1:1 with a `users` row of role=worker).
 *
 * Trust: we store only a masked Aadhaar + a verification token/reference
 * returned by an authorized KUA — never the raw Aadhaar number (DPDP Act).
 * `isAvailable` + last known lat/lng power the "available now within 5 km"
 * labour-adda board.
 */
export const workerProfilesTable = pgTable(
  "worker_profiles",
  {
    userId: uuid("user_id").primaryKey(),
    name: text("name").notNull(),
    photoUrl: text("photo_url"),
    experienceYears: integer("experience_years").notNull().default(0),
    /** Spoken languages, e.g. ["te","hi","ur"]. */
    languages: text("languages").array().notNull().default([]),
    homeLocalityId: uuid("home_locality_id"),
    lastLat: doublePrecision("last_lat"),
    lastLng: doublePrecision("last_lng"),
    isAvailable: boolean("is_available").notNull().default(false),
    /** Default/expected pay expressed as a wage type + amount (in rupees). */
    defaultWageType: wageType("default_wage_type").notNull().default("daily"),
    expectedDayRate: integer("expected_day_rate"),
    /** UPI VPA (e.g. name@bank) for receiving payouts. */
    upiVpa: text("upi_vpa"),
    // Trust / KYC
    aadhaarMasked: text("aadhaar_masked"),
    aadhaarStatus: verificationStatus("aadhaar_status")
      .notNull()
      .default("unverified"),
    eshramId: text("eshram_id"),
    bocwId: text("bocw_id"),
    policeVerified: boolean("police_verified").notNull().default(false),
    // Reputation cache (denormalized from ratings for fast feeds)
    ratingAvg: doublePrecision("rating_avg").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),
    jobsCompleted: integer("jobs_completed").notNull().default(0),
    emergencyContact: text("emergency_contact"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("worker_available_geo_idx").on(t.isAvailable, t.lastLat, t.lastLng),
    index("worker_home_locality_idx").on(t.homeLocalityId),
  ],
);

export const insertWorkerProfileSchema = createInsertSchema(
  workerProfilesTable,
).omit({
  ratingAvg: true,
  ratingCount: true,
  jobsCompleted: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertWorkerProfile = z.infer<typeof insertWorkerProfileSchema>;
export type WorkerProfile = typeof workerProfilesTable.$inferSelect;

/**
 * A worker's trades and the rate they charge for each (a mason can also do
 * tiling at a different rate/wage-type). `isPrimary` marks the headline trade.
 */
export const workerSkillsTable = pgTable(
  "worker_skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workerId: uuid("worker_id").notNull(),
    tradeId: uuid("trade_id").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    wageType: wageType("wage_type").notNull().default("daily"),
    /** Rate in rupees; interpretation depends on wageType. */
    rate: integer("rate"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("worker_skills_worker_trade_uq").on(t.workerId, t.tradeId),
    index("worker_skills_trade_idx").on(t.tradeId),
  ],
);

export type WorkerSkill = typeof workerSkillsTable.$inferSelect;
