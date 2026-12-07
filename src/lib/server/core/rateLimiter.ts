// src/lib/server/core/rateLimiter.ts

/**
 * Rate Limiter — enforces per-user action limits at two levels.
 *
 * Sliding window: in-memory, protects against automated abuse.
 *   Uses node-cache with per-key TTL. Self-healing — entries expire automatically.
 *   Called from routes before any service call.
 *
 * Business limits: database-backed, enforces financial policy.
 *   Reads daily/monthly withdrawal caps from user_profile.
 *   Called from withdrawal route only.
 *
 * Both return typed results — routes check and return fail() if denied.
 */

import { getCacheValue, setCacheValue } from '$lib/server/cache/memoryCache';
import { getUserWithdrawalLimits } from '$lib/server/queries/userQueries';
import type { SlidingWindowResult, BusinessLimitResult } from '$lib/types/rateLimit';
import { devLog, devWarn } from '$lib/server/utils/logger';

// ============ Sliding Window (in-memory) ============

interface WindowEntry {
	timestamps: number[];
}

/**
 * Check and record an action against a sliding window.
 *
 * Returns { allowed, remaining, retryAfterMs }.
 * If denied, retryAfterMs tells the caller how long to wait.
 *
 * Used by: all financial routes before service calls.
 *
 * @param userId - the user attempting the action
 * @param action - action name (e.g., 'send', 'swap', 'withdrawal')
 * @param maxPerWindow - maximum allowed actions in the window
 * @param windowMs - window duration in milliseconds
 */
export function checkSlidingWindow(
	userId: string,
	action: string,
	maxPerWindow: number,
	windowMs: number
): SlidingWindowResult {
	const key = `rateLimit:${action}:${userId}`;
	const now = Date.now();
	const cutoff = now - windowMs;

	const cached = getCacheValue<WindowEntry>(key);
	const entry: WindowEntry = cached ?? { timestamps: [] };

	entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

	if (entry.timestamps.length >= maxPerWindow) {
		const oldestValid = entry.timestamps[0];
		const retryAfterMs = oldestValid + windowMs - now;
		devWarn('rateLimit', `DENIED — ${action} (${entry.timestamps.length}/${maxPerWindow})`);
		return { allowed: false, remaining: 0, retryAfterMs };
	}

	entry.timestamps.push(now);
	setCacheValue(key, entry, Math.ceil(windowMs / 1000));

	const remaining = maxPerWindow - entry.timestamps.length;
	devLog('rateLimit', `${action} — allowed (${remaining} remaining)`);
	return { allowed: true, remaining };
}

// ============ Business Limits (database-backed) ============

/**
 * Check if a user's withdrawal would exceed daily or monthly caps.
 *
 * Reads from user_profile via getUserWithdrawalLimits.
 * A limit of 0 means unlimited (no cap configured).
 *
 * Used by: bank-withdrawals route before service call.
 *
 * @param userId - the user attempting the withdrawal
 * @param amountUSD - the withdrawal amount in USD
 */
export async function checkWithdrawalLimit(
	userId: string,
	amountUSD: number
): Promise<BusinessLimitResult> {
	const limits = await getUserWithdrawalLimits(userId);
	if (!limits) return { allowed: true };

	const dailyLimit = parseFloat(limits.dailyLimit ?? '0');
	const monthlyLimit = parseFloat(limits.monthlyLimit ?? '0');
	const dailyUsed = parseFloat(limits.dailyUsed ?? '0');
	const monthlyUsed = parseFloat(limits.monthlyUsed ?? '0');

	if (dailyLimit > 0 && dailyUsed + amountUSD > dailyLimit) {
		devWarn('rateLimit', `DENIED — daily withdrawal ($${dailyUsed.toFixed(0)} + $${amountUSD.toFixed(0)} > $${dailyLimit.toFixed(0)})`);
		return {
			allowed: false,
			reason: `Daily withdrawal limit exceeded ($${dailyUsed.toFixed(2)} used of $${dailyLimit.toFixed(2)})`
		};
	}

	if (monthlyLimit > 0 && monthlyUsed + amountUSD > monthlyLimit) {
		devWarn('rateLimit', `DENIED — monthly withdrawal ($${monthlyUsed.toFixed(0)} + $${amountUSD.toFixed(0)} > $${monthlyLimit.toFixed(0)})`);
		return {
			allowed: false,
			reason: `Monthly withdrawal limit exceeded ($${monthlyUsed.toFixed(2)} used of $${monthlyLimit.toFixed(2)})`
		};
	}

	return { allowed: true };
}
