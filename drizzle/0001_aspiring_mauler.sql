ALTER TYPE "public"."user_status" ADD VALUE 'pending' BEFORE 'active';--> statement-breakpoint
ALTER TABLE "supported_token" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;