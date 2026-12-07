// src/lib/server/core/rateLimitConfig.ts

export const RATE_LIMITS: Record<string, { maxAttempts: number; windowMs: number }> = {
	send: { maxAttempts: 10, windowMs: 60_000 },
	swap: { maxAttempts: 10, windowMs: 60_000 },
	stake: { maxAttempts: 5, windowMs: 60_000 },
	unstake: { maxAttempts: 5, windowMs: 60_000 },
	withdrawal: { maxAttempts: 5, windowMs: 60_000 },
	buy: { maxAttempts: 5, windowMs: 60_000 },
	claimRewards: { maxAttempts: 10, windowMs: 60_000 },
	login: { maxAttempts: 10, windowMs: 300_000 },
	support: { maxAttempts: 5, windowMs: 60_000 }
};

export function getRateLimit(action: string): { maxAttempts: number; windowMs: number } {
	return RATE_LIMITS[action] ?? { maxAttempts: 10, windowMs: 60_000 };
}
