import {
  bigint,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { projectStatus, quotationStatus } from "./enums";

/**
 * A building owner's construction project (home, commercial, apartment). Feeds
 * the AI cost/material estimator and the quotation flow.
 */
export const projectsTable = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    localityId: uuid("locality_id"),
    /** Built-up area in sqft; drives the estimator. */
    builtUpAreaSqft: integer("built_up_area_sqft"),
    floors: integer("floors"),
    /** basic | standard | premium — finish grade for cost bands. */
    finishGrade: text("finish_grade"),
    budgetPaise: bigint("budget_paise", { mode: "number" }),
    status: projectStatus("status").notNull().default("planning"),
    startDate: date("start_date"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("projects_owner_idx").on(t.ownerId, t.status)],
);

export const insertProjectSchema = createInsertSchema(projectsTable).omit({
  id: true,
  status: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projectsTable.$inferSelect;

/**
 * A contractor's quotation against an owner's project. Owners compare quotations
 * side by side before hiring.
 */
export const quotationsTable = pgTable(
  "quotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull(),
    contractorId: uuid("contractor_id").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    timelineDays: integer("timeline_days"),
    notes: text("notes"),
    status: quotationStatus("status").notNull().default("submitted"),
    validUntil: date("valid_until"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("quotations_project_idx").on(t.projectId, t.status),
    index("quotations_contractor_idx").on(t.contractorId),
  ],
);

export const insertQuotationSchema = createInsertSchema(quotationsTable).omit({
  id: true,
  status: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertQuotation = z.infer<typeof insertQuotationSchema>;
export type Quotation = typeof quotationsTable.$inferSelect;
