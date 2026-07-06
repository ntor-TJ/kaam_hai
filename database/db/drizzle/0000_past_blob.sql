CREATE TYPE "public"."application_status" AS ENUM('applied', 'shortlisted', 'accepted', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."attendance_status" AS ENUM('full_day', 'half_day', 'absent', 'overtime');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('draft', 'open', 'in_progress', 'filled', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."ledger_entry_type" AS ENUM('credit', 'debit', 'advance', 'settlement');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('job_alert', 'application_update', 'hire_confirmation', 'payment', 'message', 'announcement');--> statement-breakpoint
CREATE TYPE "public"."payout_status" AS ENUM('pending', 'processing', 'paid', 'failed');--> statement-breakpoint
CREATE TYPE "public"."project_status" AS ENUM('planning', 'in_progress', 'completed', 'on_hold');--> statement-breakpoint
CREATE TYPE "public"."quotation_status" AS ENUM('requested', 'submitted', 'accepted', 'rejected', 'expired');--> statement-breakpoint
CREATE TYPE "public"."skill_level" AS ENUM('unskilled', 'semi_skilled', 'skilled');--> statement-breakpoint
CREATE TYPE "public"."urgency" AS ENUM('normal', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('worker', 'contractor', 'owner', 'admin');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'suspended', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('unverified', 'pending', 'verified', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."wage_type" AS ENUM('daily', 'monthly', 'piece');--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"role" "user_role" NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"language" text DEFAULT 'te' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "otp_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name_i18n_key" text NOT NULL,
	"level" "skill_level" NOT NULL,
	"ref_day_rate_min" integer,
	"ref_day_rate_max" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "localities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"city" text DEFAULT 'Hyderabad' NOT NULL,
	"ward" text,
	"pincode" text,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"is_adda" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worker_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"photo_url" text,
	"experience_years" integer DEFAULT 0 NOT NULL,
	"languages" text[] DEFAULT '{}' NOT NULL,
	"home_locality_id" uuid,
	"last_lat" double precision,
	"last_lng" double precision,
	"is_available" boolean DEFAULT false NOT NULL,
	"default_wage_type" "wage_type" DEFAULT 'daily' NOT NULL,
	"expected_day_rate" integer,
	"aadhaar_masked" text,
	"aadhaar_status" "verification_status" DEFAULT 'unverified' NOT NULL,
	"eshram_id" text,
	"bocw_id" text,
	"police_verified" boolean DEFAULT false NOT NULL,
	"rating_avg" double precision DEFAULT 0 NOT NULL,
	"rating_count" integer DEFAULT 0 NOT NULL,
	"jobs_completed" integer DEFAULT 0 NOT NULL,
	"emergency_contact" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worker_skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"worker_id" uuid NOT NULL,
	"trade_id" uuid NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"wage_type" "wage_type" DEFAULT 'daily' NOT NULL,
	"rate" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gang_members" (
	"gang_id" uuid NOT NULL,
	"worker_id" uuid NOT NULL,
	"trade_id" uuid
);
--> statement-breakpoint
CREATE TABLE "gangs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mukadam_worker_id" uuid NOT NULL,
	"name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contractor_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"company" text,
	"photo_url" text,
	"office_locality_id" uuid,
	"office_lat" double precision,
	"office_lng" double precision,
	"gst_number" text,
	"license_url" text,
	"verification_status" "verification_status" DEFAULT 'unverified' NOT NULL,
	"rating_avg" double precision DEFAULT 0 NOT NULL,
	"rating_count" integer DEFAULT 0 NOT NULL,
	"projects_completed" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owner_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"photo_url" text,
	"locality_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contractor_id" uuid NOT NULL,
	"trade_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"workers_needed" integer DEFAULT 1 NOT NULL,
	"wage_type" "wage_type" DEFAULT 'daily' NOT NULL,
	"rate" integer NOT NULL,
	"locality_id" uuid,
	"lat" double precision,
	"lng" double precision,
	"address" text,
	"start_date" date,
	"duration_days" integer,
	"urgency" "urgency" DEFAULT 'normal' NOT NULL,
	"status" "job_status" DEFAULT 'open' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"worker_id" uuid,
	"gang_id" uuid,
	"status" "application_status" DEFAULT 'applied' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"worker_id" uuid NOT NULL,
	"job_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"worker_id" uuid NOT NULL,
	"work_date" date NOT NULL,
	"status" "attendance_status" DEFAULT 'full_day' NOT NULL,
	"check_in_at" timestamp with time zone,
	"check_out_at" timestamp with time zone,
	"check_in_lat" double precision,
	"check_in_lng" double precision,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid,
	"worker_id" uuid NOT NULL,
	"amount_paise" bigint NOT NULL,
	"status" "payout_status" DEFAULT 'pending' NOT NULL,
	"upi_vpa" text,
	"provider_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"entry_type" "ledger_entry_type" NOT NULL,
	"amount_paise" bigint NOT NULL,
	"balance_after_paise" bigint NOT NULL,
	"ref_type" text,
	"ref_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"from_user_id" uuid NOT NULL,
	"to_user_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"review" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"locality_id" uuid,
	"built_up_area_sqft" integer,
	"floors" integer,
	"finish_grade" text,
	"budget_paise" bigint,
	"status" "project_status" DEFAULT 'planning' NOT NULL,
	"start_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"contractor_id" uuid NOT NULL,
	"amount_paise" bigint NOT NULL,
	"timeline_days" integer,
	"notes" text,
	"status" "quotation_status" DEFAULT 'submitted' NOT NULL,
	"valid_until" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "notification_type" NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"data" jsonb,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "device_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"platform" text DEFAULT 'expo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid,
	"user_a_id" uuid NOT NULL,
	"user_b_id" uuid NOT NULL,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"kind" text DEFAULT 'text' NOT NULL,
	"body" text,
	"media_url" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"entity_type" text,
	"entity_id" uuid,
	"metadata" jsonb,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_role_active_uq" ON "users" USING btree ("phone","role") WHERE "users"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "users_phone_idx" ON "users" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "otp_phone_created_idx" ON "otp_challenges" USING btree ("phone","created_at");--> statement-breakpoint
CREATE INDEX "refresh_user_idx" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "trades_code_uq" ON "trades" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "localities_name_city_uq" ON "localities" USING btree ("name","city");--> statement-breakpoint
CREATE INDEX "localities_geo_idx" ON "localities" USING btree ("lat","lng");--> statement-breakpoint
CREATE INDEX "localities_pincode_idx" ON "localities" USING btree ("pincode");--> statement-breakpoint
CREATE INDEX "worker_available_geo_idx" ON "worker_profiles" USING btree ("is_available","last_lat","last_lng");--> statement-breakpoint
CREATE INDEX "worker_home_locality_idx" ON "worker_profiles" USING btree ("home_locality_id");--> statement-breakpoint
CREATE UNIQUE INDEX "worker_skills_worker_trade_uq" ON "worker_skills" USING btree ("worker_id","trade_id");--> statement-breakpoint
CREATE INDEX "worker_skills_trade_idx" ON "worker_skills" USING btree ("trade_id");--> statement-breakpoint
CREATE UNIQUE INDEX "gang_members_pk" ON "gang_members" USING btree ("gang_id","worker_id");--> statement-breakpoint
CREATE INDEX "gang_members_worker_idx" ON "gang_members" USING btree ("worker_id");--> statement-breakpoint
CREATE INDEX "contractor_office_locality_idx" ON "contractor_profiles" USING btree ("office_locality_id");--> statement-breakpoint
CREATE INDEX "jobs_status_trade_idx" ON "jobs" USING btree ("status","trade_id","created_at");--> statement-breakpoint
CREATE INDEX "jobs_contractor_idx" ON "jobs" USING btree ("contractor_id");--> statement-breakpoint
CREATE INDEX "jobs_geo_idx" ON "jobs" USING btree ("lat","lng");--> statement-breakpoint
CREATE UNIQUE INDEX "applications_job_worker_uq" ON "applications" USING btree ("job_id","worker_id");--> statement-breakpoint
CREATE INDEX "applications_worker_idx" ON "applications" USING btree ("worker_id","status");--> statement-breakpoint
CREATE INDEX "applications_job_idx" ON "applications" USING btree ("job_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_jobs_worker_job_uq" ON "saved_jobs" USING btree ("worker_id","job_id");--> statement-breakpoint
CREATE INDEX "saved_jobs_worker_idx" ON "saved_jobs" USING btree ("worker_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_job_worker_date_uq" ON "attendance" USING btree ("job_id","worker_id","work_date");--> statement-breakpoint
CREATE INDEX "attendance_worker_date_idx" ON "attendance" USING btree ("worker_id","work_date");--> statement-breakpoint
CREATE INDEX "payouts_worker_idx" ON "payouts" USING btree ("worker_id","status");--> statement-breakpoint
CREATE INDEX "wallet_ledger_user_idx" ON "wallet_ledger" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ratings_job_from_to_uq" ON "ratings" USING btree ("job_id","from_user_id","to_user_id");--> statement-breakpoint
CREATE INDEX "ratings_to_user_idx" ON "ratings" USING btree ("to_user_id");--> statement-breakpoint
CREATE INDEX "projects_owner_idx" ON "projects" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "quotations_project_idx" ON "quotations" USING btree ("project_id","status");--> statement-breakpoint
CREATE INDEX "quotations_contractor_idx" ON "quotations" USING btree ("contractor_id");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","is_read","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "device_tokens_token_uq" ON "device_tokens" USING btree ("token");--> statement-breakpoint
CREATE INDEX "device_tokens_user_idx" ON "device_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_pair_job_uq" ON "conversations" USING btree ("user_a_id","user_b_id","job_id");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_actor_idx" ON "audit_logs" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");