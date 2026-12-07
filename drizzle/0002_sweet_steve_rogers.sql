CREATE TABLE "fee_schedule" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"percent" numeric(5, 2) DEFAULT '0.50' NOT NULL,
	"min_usd" numeric(10, 2) DEFAULT '0.50' NOT NULL,
	"max_usd" numeric(10, 2) DEFAULT '50.00' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "fee_schedule_type_unique" UNIQUE("type")
);
