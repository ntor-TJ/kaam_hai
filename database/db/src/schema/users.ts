import { sql } from "drizzle-orm";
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

import { userRole, userStatus } from "./enums";

/**
 * Root identity record. One row per person/company account.
 * Phone (E.164, India) is the primary login credential via OTP.
 * `deletedAt` supports DPDP right-to-erasure (soft delete + scrub job).
 */
export const usersTable = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phone: text("phone").notNull(),
    role: userRole("role").notNull(),
    status: userStatus("status").notNull().default("active"),
    /** Preferred UI language (BCP-47-ish: en, hi, te, ur, ta, ...). */
    language: text("language").notNull().default("te"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    // One active account per (phone, role). Soft-deleted rows are excluded so a
    // number can re-register after erasure.
    uniqueIndex("users_phone_role_active_uq")
      .on(t.phone, t.role)
      .where(sql`${t.deletedAt} is null`),
    index("users_phone_idx").on(t.phone),
  ],
);

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
