import {
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { skillLevel } from "./enums";

/**
 * Construction trade taxonomy (mason, helper, bar-bender, ...). Seeded from the
 * civil-domain table in docs/ARCHITECTURE_AND_ROADMAP.md.
 *
 * `nameI18nKey` points at a translation key so the mobile app renders the trade
 * in Telugu/Hindi/Urdu. `refDayRateMin/Max` seed the wage-transparency band and
 * the AI salary estimator (paise to avoid float drift).
 */
export const tradesTable = pgTable(
  "trades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    nameI18nKey: text("name_i18n_key").notNull(),
    level: skillLevel("level").notNull(),
    refDayRateMin: integer("ref_day_rate_min"),
    refDayRateMax: integer("ref_day_rate_max"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("trades_code_uq").on(t.code)],
);

export const insertTradeSchema = createInsertSchema(tradesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTrade = z.infer<typeof insertTradeSchema>;
export type Trade = typeof tradesTable.$inferSelect;
