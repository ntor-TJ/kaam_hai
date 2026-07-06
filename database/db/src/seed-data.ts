import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { localitiesTable, tradesTable } from "./schema";
import type * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;

export const seedTrades = [
  { code: "mason", nameI18nKey: "trade.mason", level: "skilled", refDayRateMin: 900, refDayRateMax: 1300, sortOrder: 1 },
  { code: "helper", nameI18nKey: "trade.helper", level: "unskilled", refDayRateMin: 600, refDayRateMax: 750, sortOrder: 2 },
  { code: "bar_bender", nameI18nKey: "trade.bar_bender", level: "skilled", refDayRateMin: 900, refDayRateMax: 1200, sortOrder: 3 },
  { code: "centering", nameI18nKey: "trade.centering", level: "skilled", refDayRateMin: 850, refDayRateMax: 1100, sortOrder: 4 },
  { code: "plasterer", nameI18nKey: "trade.plasterer", level: "skilled", refDayRateMin: 900, refDayRateMax: 1200, sortOrder: 5 },
  { code: "tiler", nameI18nKey: "trade.tiler", level: "skilled", refDayRateMin: 1000, refDayRateMax: 1500, sortOrder: 6 },
  { code: "painter", nameI18nKey: "trade.painter", level: "skilled", refDayRateMin: 800, refDayRateMax: 1100, sortOrder: 7 },
  { code: "electrician", nameI18nKey: "trade.electrician", level: "skilled", refDayRateMin: 700, refDayRateMax: 1200, sortOrder: 8 },
  { code: "plumber", nameI18nKey: "trade.plumber", level: "skilled", refDayRateMin: 800, refDayRateMax: 1200, sortOrder: 9 },
  { code: "welder", nameI18nKey: "trade.welder", level: "skilled", refDayRateMin: 800, refDayRateMax: 1300, sortOrder: 10 },
  { code: "carpenter", nameI18nKey: "trade.carpenter", level: "skilled", refDayRateMin: 900, refDayRateMax: 1400, sortOrder: 11 },
  { code: "waterproofing", nameI18nKey: "trade.waterproofing", level: "semi_skilled", refDayRateMin: 800, refDayRateMax: 1200, sortOrder: 12 },
  { code: "machine_operator", nameI18nKey: "trade.machine_operator", level: "skilled", refDayRateMin: 900, refDayRateMax: 1600, sortOrder: 13 },
  { code: "supervisor", nameI18nKey: "trade.supervisor", level: "skilled", refDayRateMin: 1000, refDayRateMax: 1600, sortOrder: 14 },
] as const;

export const seedLocalities = [
  { name: "Kukatpally", ward: "Kukatpally", pincode: "500072", lat: 17.4849, lng: 78.4138, isAdda: true },
  { name: "Miyapur", ward: "Miyapur", pincode: "500049", lat: 17.4967, lng: 78.3573, isAdda: true },
  { name: "Madhapur", ward: "Madhapur", pincode: "500081", lat: 17.4483, lng: 78.3915, isAdda: false },
  { name: "Gachibowli", ward: "Serilingampally", pincode: "500032", lat: 17.4401, lng: 78.3489, isAdda: false },
  { name: "LB Nagar", ward: "LB Nagar", pincode: "500074", lat: 17.3457, lng: 78.5522, isAdda: true },
  { name: "Uppal", ward: "Uppal", pincode: "500039", lat: 17.4056, lng: 78.5591, isAdda: true },
  { name: "Dilsukhnagar", ward: "Dilsukhnagar", pincode: "500060", lat: 17.3687, lng: 78.5247, isAdda: true },
  { name: "Mehdipatnam", ward: "Mehdipatnam", pincode: "500028", lat: 17.3958, lng: 78.4399, isAdda: true },
  { name: "Kompally", ward: "Kompally", pincode: "500014", lat: 17.5372, lng: 78.4877, isAdda: false },
  { name: "Shamshabad", ward: "Shamshabad", pincode: "501218", lat: 17.2403, lng: 78.4294, isAdda: false },
  { name: "Tarnaka", ward: "Tarnaka", pincode: "500017", lat: 17.4256, lng: 78.5301, isAdda: true },
  { name: "ECIL", ward: "Kapra", pincode: "500062", lat: 17.4735, lng: 78.5747, isAdda: false },
  { name: "Attapur", ward: "Rajendranagar", pincode: "500048", lat: 17.3714, lng: 78.4218, isAdda: false },
  { name: "Financial District", ward: "Gandipet", pincode: "500032", lat: 17.4156, lng: 78.3419, isAdda: false },
] as const;

/** Idempotently seed the trade taxonomy and Hyderabad localities. */
export async function seedReferenceData(db: Db): Promise<void> {
  for (const t of seedTrades) {
    await db
      .insert(tradesTable)
      .values(t)
      .onConflictDoUpdate({
        target: tradesTable.code,
        set: {
          nameI18nKey: t.nameI18nKey,
          level: t.level,
          refDayRateMin: t.refDayRateMin,
          refDayRateMax: t.refDayRateMax,
          sortOrder: t.sortOrder,
        },
      });
  }
  for (const l of seedLocalities) {
    await db
      .insert(localitiesTable)
      .values({ ...l, city: "Hyderabad" })
      .onConflictDoUpdate({
        target: [localitiesTable.name, localitiesTable.city],
        set: { ward: l.ward, pincode: l.pincode, lat: l.lat, lng: l.lng, isAdda: l.isAdda },
      });
  }
}
