import {
  boolean,
  doublePrecision,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Geographic areas (GHMC wards, addas, neighbourhoods). Seeded for Hyderabad
 * first: Kukatpally, Miyapur, Madhapur, Gachibowli, LB Nagar, Uppal, etc.
 *
 * MVP stores lat/lng as double precision and does nearby search with a
 * bounding-box + Haversine. Phase 2 adds a PostGIS `geography(Point,4326)`
 * column + GiST index; the query layer swaps with no schema break.
 */
export const localitiesTable = pgTable(
  "localities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    /** City/district, e.g. "Hyderabad". */
    city: text("city").notNull().default("Hyderabad"),
    ward: text("ward"),
    pincode: text("pincode"),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    /** True for known labour addas / nakas (hiring hotspots). */
    isAdda: boolean("is_adda").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("localities_name_city_uq").on(t.name, t.city),
    index("localities_geo_idx").on(t.lat, t.lng),
    index("localities_pincode_idx").on(t.pincode),
  ],
);

export const insertLocalitySchema = createInsertSchema(localitiesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertLocality = z.infer<typeof insertLocalitySchema>;
export type Locality = typeof localitiesTable.$inferSelect;
