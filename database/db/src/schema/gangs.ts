import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * A gang/crew led by a mukadam (a worker who supervises and is paid to manage
 * the crew). Gangs are hireable as a unit — central to how construction labour
 * is actually engaged in Hyderabad.
 */
export const gangsTable = pgTable("gangs", {
  id: uuid("id").primaryKey().defaultRandom(),
  mukadamWorkerId: uuid("mukadam_worker_id").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const gangMembersTable = pgTable(
  "gang_members",
  {
    gangId: uuid("gang_id").notNull(),
    workerId: uuid("worker_id").notNull(),
    tradeId: uuid("trade_id"),
  },
  (t) => [
    uniqueIndex("gang_members_pk").on(t.gangId, t.workerId),
    index("gang_members_worker_idx").on(t.workerId),
  ],
);

export type Gang = typeof gangsTable.$inferSelect;
export type GangMember = typeof gangMembersTable.$inferSelect;
