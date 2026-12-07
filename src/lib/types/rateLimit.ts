// src/lib/types/rateLimit.ts

/** Result of a sliding window check */
export interface SlidingWindowResult {
	allowed: boolean;
	remaining: number;
	retryAfterMs?: number;
}

/** Result of a business limit check */
export interface BusinessLimitResult {
	allowed: boolean;
	reason?: string;
}
