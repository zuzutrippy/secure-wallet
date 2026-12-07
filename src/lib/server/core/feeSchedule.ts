// src/lib/server/core/feeSchedule.ts
import { getCachedOrFetch } from '$lib/server/cache/memoryCache';
import { getFeeScheduleByType } from '$lib/server/queries/feeScheduleQueries';
import feeDefaults from '$lib/server/core/feeDefaults.json';
import { devLog } from '$lib/server/utils/logger';

/**
 * Platform fee schedule — the rates the business charges on top of network fees.
 * Network fees go to blockchain miners/validators. Platform fees are revenue.
 *
 * Priority: database (cached 5 min) → JSON defaults file → hardcoded fallback.
 *
 * A new deployment works with zero database rows — reads from feeDefaults.json.
 * Admin edits write to the database, which takes priority on next cache miss.
 * White-label clients adjust rates from the admin settings page.
 */

export interface FeeScheduleEntry {
	/** Percentage of transaction amount charged as platform fee (0.5 = 0.5%) */
	percent: number;
	/** Minimum platform fee in USD */
	minUSD: number;
	/** Maximum platform fee in USD */
	maxUSD: number;
	/** Whether this transaction type charges a platform fee */
	enabled: boolean;
}

export type TransactionFeeType =
	| 'send'
	| 'swap'
	| 'buy'
	| 'withdraw'
	| 'stake'
	| 'unstake'
	| 'deposit'
	| 'receive';

// ============ JSON Defaults (fallback when DB row is missing) ============

/** Build a lookup from the JSON defaults file — one source of truth for defaults */
const DEFAULT_SCHEDULE: Record<string, FeeScheduleEntry> = {};
for (const entry of feeDefaults) {
	DEFAULT_SCHEDULE[entry.type] = {
		percent: parseFloat(entry.percent),
		minUSD: parseFloat(entry.minUSD),
		maxUSD: parseFloat(entry.maxUSD),
		enabled: entry.enabled
	};
}

/** Ultimate fallback if the type isn't even in the JSON */
const FALLBACK: FeeScheduleEntry = { percent: 0, minUSD: 0, maxUSD: 0, enabled: false };

// ============ Public API ============

/**
 * Returns the fee schedule entry for a transaction type.
 * Priority: database (cached 5 min) → JSON defaults → disabled fallback.
 *
 * Admin changes rates in the settings page → DB updates → cache expires → new rate applies.
 * No code changes, no redeployment, no seed required.
 */
export async function getFeeSchedule(type: TransactionFeeType): Promise<FeeScheduleEntry> {
	return getCachedOrFetch(`feeSchedule:${type}`, 300, async () => {
		const row = await getFeeScheduleByType(type);
		if (!row) return DEFAULT_SCHEDULE[type] ?? FALLBACK;

		return {
			percent: parseFloat(row.percent),
			minUSD: parseFloat(row.minUSD),
			maxUSD: parseFloat(row.maxUSD),
			enabled: row.enabled
		};
	});
}

/**
 * Calculates the platform fee in USD for a given transaction amount.
 * Applies min/max caps from the schedule. Returns 0 if disabled.
 */
export async function calculatePlatformFeeUSD(
	type: TransactionFeeType,
	amountUSD: number
): Promise<number> {
	const schedule = await getFeeSchedule(type);
	if (!schedule.enabled) return 0;

	let fee = amountUSD * (schedule.percent / 100);
	fee = Math.max(fee, schedule.minUSD);
	fee = Math.min(fee, schedule.maxUSD);
	devLog('fee', `${type} — $${amountUSD.toFixed(2)} × ${schedule.percent}% = $${fee.toFixed(2)}`);
	return fee;
}
