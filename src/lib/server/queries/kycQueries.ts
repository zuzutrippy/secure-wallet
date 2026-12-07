// src/lib/server/queries/kycQueries.ts
import { db } from '$lib/server/db';
import { kycRecord, kycTier, user } from '$lib/server/db/schema';
import { asc, desc, eq, inArray, or, sql } from 'drizzle-orm';

type KycDocumentColumn = 'docIdFront' | 'docIdBack' | 'docProofOfAddress' | 'docSelfie' | 'docBankStatement';
type KycDocumentKeyColumn =
	| 'docIdFrontKey'
	| 'docIdBackKey'
	| 'docProofOfAddressKey'
	| 'docSelfieKey'
	| 'docBankStatementKey';
type KycDocumentStatusValue = 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';

// ============ Read ============

export async function getKycRecordByUserId(userId: string) {
	const [record] = await db
		.select()
		.from(kycRecord)
		.where(eq(kycRecord.userId, userId))
		.limit(1);
	return record ?? null;
}

export async function getKycStatusByUserId(userId: string) {
	const [kyc] = await db
		.select({ currentTier: kycRecord.currentTier, status: kycRecord.status })
		.from(kycRecord)
		.where(eq(kycRecord.userId, userId))
		.limit(1);
	return kyc ?? null;
}

export async function getKycTierByUserId(userId: string): Promise<number> {
	const [kyc] = await db
		.select({ currentTier: kycRecord.currentTier })
		.from(kycRecord)
		.where(eq(kycRecord.userId, userId))
		.limit(1);
	return kyc?.currentTier ?? 0;
}

export async function getAllKycTiers() {
	return db.select().from(kycTier).orderBy(asc(kycTier.tier));
}

export async function getPendingKycCount(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(kycRecord)
		.where(eq(kycRecord.status, 'pending'));
	return total;
}

export async function getKycSummaryByUser() {
	return db
		.select({ userId: kycRecord.userId, currentTier: kycRecord.currentTier, status: kycRecord.status })
		.from(kycRecord);
}

export async function getKycSummaryByUserIds(userIds: string[]) {
	if (userIds.length === 0) return [];
	return db
		.select({ userId: kycRecord.userId, currentTier: kycRecord.currentTier, status: kycRecord.status })
		.from(kycRecord)
		.where(inArray(kycRecord.userId, userIds));
}

export async function getPendingKycSubmissions(limit = 50) {
	const rows = await db
		.select({
			userId: kycRecord.userId,
			currentTier: kycRecord.currentTier,
			status: kycRecord.status,
			submittedAt: kycRecord.submittedAt,
			docIdFront: kycRecord.docIdFront,
			docIdBack: kycRecord.docIdBack,
			docProofOfAddress: kycRecord.docProofOfAddress,
			docSelfie: kycRecord.docSelfie,
			docBankStatement: kycRecord.docBankStatement,
			userName: user.name
		})
		.from(kycRecord)
		.innerJoin(user, eq(kycRecord.userId, user.id))
		.where(eq(kycRecord.status, 'pending'))
		.orderBy(desc(kycRecord.submittedAt))
		.limit(limit);

	return rows.map((row) => ({
		...row,
		documentCount: [
			row.docIdFront,
			row.docIdBack,
			row.docProofOfAddress,
			row.docSelfie,
			row.docBankStatement
		].filter((s) => s === 'uploaded' || s === 'verified').length
	}));
}

// ============ Write ============

export async function createKycRecord(userId: string) {
	const id = crypto.randomUUID();
	await db
		.insert(kycRecord)
		.values({
			id,
			userId,
			currentTier: 0,
			status: 'not-started'
		})
		.onConflictDoNothing({ target: kycRecord.userId });
	return id;
}

export async function updateKycPersonalInfo(
	userId: string,
	data: { fullName: string; dateOfBirth: string; nationality: string; address: string }
) {
	await db
		.update(kycRecord)
		.set({
			...data,
			personalInfoCompleted: true,
			updatedAt: new Date()
		})
		.where(eq(kycRecord.userId, userId));
}

export async function updateKycDocumentStatus(
	userId: string,
	column: KycDocumentColumn,
	status: KycDocumentStatusValue
) {
	await db
		.update(kycRecord)
		.set({ [column]: status, updatedAt: new Date() })
		.where(eq(kycRecord.userId, userId));
}

export async function markKycSubmitted(userId: string) {
	await db
		.update(kycRecord)
		.set({ status: 'pending', submittedAt: new Date(), updatedAt: new Date() })
		.where(eq(kycRecord.userId, userId));
}

export async function markKycVerified(userId: string, tier: number) {
	await db
		.update(kycRecord)
		.set({ status: 'verified', currentTier: tier, verifiedAt: new Date(), updatedAt: new Date() })
		.where(eq(kycRecord.userId, userId));
}

export async function markKycRejected(userId: string) {
	await db
		.update(kycRecord)
		.set({ status: 'rejected', updatedAt: new Date() })
		.where(eq(kycRecord.userId, userId));
}

export async function saveKycPaymentMethod(
	userId: string,
	data: { bankName: string; cardHolder: string; cardNumber: string }
) {
	await db
		.update(kycRecord)
		.set({
			paymentBankName: data.bankName,
			paymentCardHolder: data.cardHolder,
			paymentCardNumber: data.cardNumber,
			status: 'pending',
			submittedAt: new Date(),
			updatedAt: new Date()
		})
		.where(eq(kycRecord.userId, userId));
}

// ============ Document File Keys ============

export async function saveKycDocumentUpload(
	userId: string,
	statusColumn: KycDocumentColumn,
	keyColumn: KycDocumentKeyColumn,
	fileKey: string
) {
	await db
		.update(kycRecord)
		.set({
			[statusColumn]: 'uploaded',
			[keyColumn]: fileKey,
			updatedAt: new Date()
		})
		.where(eq(kycRecord.userId, userId));
}

export async function getKycDocumentKey(
	userId: string,
	keyColumn: KycDocumentKeyColumn
): Promise<string | null> {
	const [record] = await db
		.select({ key: kycRecord[keyColumn] })
		.from(kycRecord)
		.where(eq(kycRecord.userId, userId))
		.limit(1);
	return record?.key ?? null;
}

/**
 * Find the userId that owns a given fileKey. Used by the document
 * serving API to authorize access — the userId is no longer encoded
 * in the fileKey path, so we look it up against the DB.
 */
export async function findUserIdByFileKey(fileKey: string): Promise<string | null> {
	const [row] = await db
		.select({ userId: kycRecord.userId })
		.from(kycRecord)
		.where(
			or(
				eq(kycRecord.docIdFrontKey, fileKey),
				eq(kycRecord.docIdBackKey, fileKey),
				eq(kycRecord.docSelfieKey, fileKey),
				eq(kycRecord.docProofOfAddressKey, fileKey),
				eq(kycRecord.docBankStatementKey, fileKey)
			)
		)
		.limit(1);
	return row?.userId ?? null;
}
