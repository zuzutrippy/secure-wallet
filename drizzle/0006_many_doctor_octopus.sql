CREATE TYPE "public"."bank_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
ALTER TABLE "bank_account" ADD COLUMN "status" "bank_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "bank_account" ADD COLUMN "rejected_reason" text;