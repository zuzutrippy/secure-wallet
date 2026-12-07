// src/lib/types/kyc.ts
import type { kycRecord, kycTier, docStatusEnum, kycStatusEnum } from '$lib/server/db/schema';

export type KYCDocumentStatus = (typeof docStatusEnum.enumValues)[number];
export type KYCStatus = (typeof kycStatusEnum.enumValues)[number];

export type KYCRecord = typeof kycRecord.$inferSelect;
export type KYCTier = typeof kycTier.$inferSelect;
