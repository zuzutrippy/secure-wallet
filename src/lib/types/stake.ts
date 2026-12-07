// src/lib/types/stake.ts
import type { stakePosition, stakeOption, stakeStatusEnum } from '$lib/server/db/schema';

export type StakeStatus = (typeof stakeStatusEnum.enumValues)[number];

export type StakePosition = typeof stakePosition.$inferSelect;
export type StakeOption = typeof stakeOption.$inferSelect;

/** Computed rewards for display — calculated on read, not stored */
export interface ComputedRewards {
	earned: string;
	earnedUSD: string;
	daysStaked: number;
	dailyRate: number;
}
