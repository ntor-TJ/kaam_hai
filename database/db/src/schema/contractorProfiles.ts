import {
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

import { verificationStatus } from "./enums";

/**
 * Contractor / construction-company profile (1:1 with users role=contractor).
 * GST + trade license drive the verified badge that building owners filter on.
 */
export const contractorProfilesTable = pgTable(
  "contractor_profiles",
  {
    userId: uuid("user_id").primaryKey(),
    name: text("name").notNull(),
    company: text("company"),
    photoUrl: text("photo_url"),
    officeLocalityId: uuid("office_locality_id"),
    officeLat: doublePrecision("office_lat"),
    officeLng: doublePrecision("office_lng"),
    gstNumber: text("gst_number"),
    licenseUrl: text("license_url"),
    verificationStatus: verificationStatus("verification_status")
      .notNull()
      .default("unverified"),
    ratingAvg: doublePrecision("rating_avg").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),
    projectsCompleted: integer("projects_completed").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("contractor_office_locality_idx").on(t.officeLocalityId)],
);

export const insertContractorProfileSchema = createInsertSchema(
  contractorProfilesTable,
).omit({
  ratingAvg: true,
  ratingCount: true,
  projectsCompleted: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertContractorProfile = z.infer<
  typeof insertContractorProfileSchema
>;
export type ContractorProfile = typeof contractorProfilesTable.$inferSelect;
