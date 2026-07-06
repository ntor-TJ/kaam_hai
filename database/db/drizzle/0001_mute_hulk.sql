ALTER TABLE "worker_profiles" ADD COLUMN "upi_vpa" text;--> statement-breakpoint
ALTER TABLE "attendance" ADD COLUMN "payout_id" uuid;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "contractor_id" uuid;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "earnings_paise" bigint;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "advance_paise" bigint;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE INDEX "payouts_contractor_idx" ON "payouts" USING btree ("contractor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payouts_idempotency_uq" ON "payouts" USING btree ("idempotency_key");