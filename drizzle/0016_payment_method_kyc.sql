-- Add payment method columns to kyc_record (Tier 3)
ALTER TABLE "kyc_record" ADD COLUMN IF NOT EXISTS "payment_bank_name" text;
ALTER TABLE "kyc_record" ADD COLUMN IF NOT EXISTS "payment_card_holder" text;
ALTER TABLE "kyc_record" ADD COLUMN IF NOT EXISTS "payment_card_number" text;

-- Add app setting for Tier 3 toggle (default disabled)
INSERT INTO "app_setting" ("key", "value")
VALUES ('kyc_tier3_enabled', 'false')
ON CONFLICT ("key") DO NOTHING;
