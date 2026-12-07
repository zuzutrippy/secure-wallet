// src/lib/utils/stakeRewards.ts

/**
 * Calculates accrued staking rewards based on APY and elapsed time.
 *
 * Pure function — no DB access, no API calls. Called on page load to compute
 * real-time rewards for display.
 *
 * Simple interest formula: rewards = amount × (APY/100) × (daysElapsed/365).
 * Compound interest would require a background job; simple interest is the
 * standard for custodial staking platforms.
 */
export function calculateAccruedRewards(
	amount: string,
	apy: number,
	stakedSince: Date,
	alreadyClaimed: string = '0'
): {
	totalEarned: string;
	unclaimed: string;
	daysStaked: number;
	dailyRate: number;
} {
	const amountNum = parseFloat(amount);
	const now = new Date();
	const msElapsed = now.getTime() - stakedSince.getTime();
	const daysStaked = Math.max(0, msElapsed / 86_400_000);

	const dailyRate = apy / 365 / 100;
	const totalEarned = amountNum * dailyRate * daysStaked;
	const claimed = parseFloat(alreadyClaimed);
	const unclaimed = Math.max(0, totalEarned - claimed);

	return {
		totalEarned: totalEarned.toFixed(8),
		unclaimed: unclaimed.toFixed(8),
		daysStaked: Math.floor(daysStaked),
		dailyRate
	};
}

/**
 * Parses a lock period string and returns the unlock date.
 * Returns null for 'Flexible' (no lock).
 */
export function getUnlockDate(stakedSince: Date, lockPeriod: string): Date | null {
	if (lockPeriod === 'Flexible') return null;

	const match = lockPeriod.match(/^(\d+)\s*(days?|months?)/i);
	if (!match) return null;

	const value = parseInt(match[1]);
	const unit = match[2].toLowerCase();
	const unlock = new Date(stakedSince);

	if (unit.startsWith('day')) {
		unlock.setDate(unlock.getDate() + value);
	} else if (unit.startsWith('month')) {
		unlock.setMonth(unlock.getMonth() + value);
	}

	return unlock;
}

/**
 * Checks if a stake position can be unstaked based on lock period.
 */
export function canUnstake(
	stakedSince: Date,
	lockPeriod: string
): {
	allowed: boolean;
	unlockDate: Date | null;
	daysRemaining: number;
} {
	const unlockDate = getUnlockDate(stakedSince, lockPeriod);
	if (!unlockDate) return { allowed: true, unlockDate: null, daysRemaining: 0 };

	const now = new Date();
	const allowed = now >= unlockDate;
	const daysRemaining = allowed
		? 0
		: Math.ceil((unlockDate.getTime() - now.getTime()) / 86_400_000);

	return { allowed, unlockDate, daysRemaining };
}
