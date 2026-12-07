// src/lib/server/services/approvalService.ts
import { getEnabledApprovalRules } from '$lib/server/queries/approvalRuleQueries';
import { getKycTierByUserId } from '$lib/server/queries/kycQueries';
import { getUserMemberSince } from '$lib/server/queries/userQueries';
import type { ApprovalContext, ApprovalResult } from '$lib/types/admin';

/**
 * Checks all enabled approval rules against a transaction.
 * Returns { required: true, matchedRules } if any rule triggers.
 * Called by transactionService and withdrawalService before creating records.
 */
export async function shouldRequireApproval(ctx: ApprovalContext): Promise<ApprovalResult> {
	const rules = await getEnabledApprovalRules();
	if (rules.length === 0) return { required: false, matchedRules: [] };

	const memberSince = await getUserMemberSince(ctx.userId);
	const accountAgeDays = memberSince
		? (Date.now() - memberSince.getTime()) / 86_400_000
		: Infinity;
	const kycTier = await getKycTierByUserId(ctx.userId);

	const matched: string[] = [];
	for (const rule of rules) {
		if (rule.txType && rule.txType !== ctx.txType) continue;

		const min = rule.minAmountUSD ? Number(rule.minAmountUSD) : null;
		const newDays = rule.newUserDays ?? null;
		const tierBelow = rule.kycTierBelow ?? null;

		const conditions: boolean[] = [];
		if (min !== null) conditions.push(ctx.amountUSD > min);
		if (newDays !== null) conditions.push(accountAgeDays < newDays);
		if (tierBelow !== null) conditions.push(kycTier < tierBelow);

		if (conditions.length === 0) continue;
		if (conditions.every(Boolean)) matched.push(rule.name);
	}

	return { required: matched.length > 0, matchedRules: matched };
}
