// src/lib/server/queries/approvalRuleQueries.ts
import { db } from '$lib/server/db';
import { adminApprovalRule } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { TransactionType } from '$lib/types/transaction';

// ============ Read ============

export async function getEnabledApprovalRules() {
	return db.select().from(adminApprovalRule).where(eq(adminApprovalRule.enabled, true));
}

export async function getAllApprovalRules() {
	return db.select().from(adminApprovalRule);
}

// ============ Write ============

export async function createApprovalRule(data: {
	name: string;
	description?: string;
	txType?: TransactionType | null;
	minAmountUSD?: string | null;
	kycTierBelow?: number | null;
	newUserDays?: number | null;
	enabled?: boolean;
}) {
	const [row] = await db
		.insert(adminApprovalRule)
		.values({
			name: data.name,
			description: data.description ?? '',
			txType: data.txType ?? null,
			minAmountUSD: data.minAmountUSD ?? null,
			kycTierBelow: data.kycTierBelow ?? null,
			newUserDays: data.newUserDays ?? null,
			enabled: data.enabled ?? true
		})
		.returning({ id: adminApprovalRule.id });
	return row;
}

export async function updateApprovalRule(
	ruleId: string,
	data: Partial<{
		name: string;
		description: string;
		txType: TransactionType | null;
		minAmountUSD: string | null;
		kycTierBelow: number | null;
		newUserDays: number | null;
		enabled: boolean;
	}>
) {
	await db
		.update(adminApprovalRule)
		.set({ ...data, updatedAt: new Date() })
		.where(eq(adminApprovalRule.id, ruleId));
}

export async function toggleApprovalRule(ruleId: string, enabled: boolean) {
	await db
		.update(adminApprovalRule)
		.set({ enabled, updatedAt: new Date() })
		.where(eq(adminApprovalRule.id, ruleId));
}

export async function deleteApprovalRule(ruleId: string) {
	await db.delete(adminApprovalRule).where(eq(adminApprovalRule.id, ruleId));
}
