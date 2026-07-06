import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Building-owner profile (1:1 with users role=owner). Owners search & hire
 * contractors and manage construction projects/quotations.
 */
export const ownerProfilesTable = pgTable("owner_profiles", {
  userId: uuid("user_id").primaryKey(),
  name: text("name").notNull(),
  photoUrl: text("photo_url"),
  localityId: uuid("locality_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertOwnerProfileSchema = createInsertSchema(
  ownerProfilesTable,
).omit({ createdAt: true, updatedAt: true });
export type InsertOwnerProfile = z.infer<typeof insertOwnerProfileSchema>;
export type OwnerProfile = typeof ownerProfilesTable.$inferSelect;
