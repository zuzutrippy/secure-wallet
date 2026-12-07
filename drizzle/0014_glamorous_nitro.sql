CREATE TYPE "public"."event_status" AS ENUM('processing', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "domain_event" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "event_status" DEFAULT 'processing' NOT NULL,
	"error" text,
	"emitted_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
