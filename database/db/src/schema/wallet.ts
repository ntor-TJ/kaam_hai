import {
  bigint,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { ledgerEntryType, payoutStatus } from "./enums";

/**
 * Append-only wallet ledger. Amounts are stored in **paise** (integer) to avoid
 * floating-point drift. `advance` entries model peshgi (money paid to a worker
 * upfront) which is later deducted at weekly settlement.
 */
export const walletLedgerTable = pgTable(
  "wallet_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    entryType: ledgerEntryType("entry_type").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    balanceAfterPaise: bigint("balance_after_paise", {
      mode: "number",
    }).notNull(),
    /** Reference to the source (jobId, payoutId, etc.). */
    refType: text("ref_type"),
    refId: uuid("ref_id"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("wallet_ledger_user_idx").on(t.userId, t.createdAt)],
);

export type WalletLedgerEntry = typeof walletLedgerTable.$inferSelect;

/**
 * A payout to a worker (UPI via Razorpay). `providerRef` is the gateway payout
 * id used for reconciliation.
 */
export const payoutsTable = pgTable(
  "payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id"),
    contractorId: uuid("contractor_id"),
    workerId: uuid("worker_id").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    /** Gross earnings and advance offset that produced amountPaise (for receipts). */
    earningsPaise: bigint("earnings_paise", { mode: "number" }),
    advancePaise: bigint("advance_paise", { mode: "number" }),
    status: payoutStatus("status").notNull().default("pending"),
    upiVpa: text("upi_vpa"),
    providerRef: text("provider_ref"),
    /** Client idempotency key so a retried settlement doesn't double-pay. */
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("payouts_worker_idx").on(t.workerId, t.status),
    index("payouts_contractor_idx").on(t.contractorId),
    uniqueIndex("payouts_idempotency_uq").on(t.idempotencyKey),
  ],
);

export const insertPayoutSchema = createInsertSchema(payoutsTable).omit({
  id: true,
  status: true,
  providerRef: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPayout = z.infer<typeof insertPayoutSchema>;
export type Payout = typeof payoutsTable.$inferSelect;
