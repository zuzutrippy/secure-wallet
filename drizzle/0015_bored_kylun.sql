CREATE TABLE "app_setting" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"description" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "app_setting_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "buy_crypto_enabled" boolean DEFAULT false NOT NULL;