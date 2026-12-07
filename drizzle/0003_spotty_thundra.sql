ALTER TABLE "stake_option" ADD COLUMN "gross_apy" numeric(10, 4);--> statement-breakpoint
ALTER TABLE "stake_option" ADD COLUMN "commission" numeric(5, 2) DEFAULT '10' NOT NULL;--> statement-breakpoint
ALTER TABLE "stake_option" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;