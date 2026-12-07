// src/lib/server/cache/memoryCache.ts
import NodeCache from 'node-cache';

// Single store — TTL is set per key by each provider
const cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

/**
 * Returns cached data if available and not expired.
 * Otherwise calls the fetcher, caches the result with the given TTL, and returns it.
 * Every provider uses this — the TTL is determined by the provider, not the cache.
 */
export async function getCachedOrFetch<T>(
	key: string,
	ttlSeconds: number,
	fetcher: () => Promise<T>
): Promise<T> {
	const cached = cache.get<T>(key);
	if (cached !== undefined) return cached;

	const data = await fetcher();
	cache.set(key, data, ttlSeconds);
	return data;
}

/**
 * Invalidates all cache keys that start with the given prefix.
 * Example: invalidateByPrefix('ohlc:') clears all OHLC candle data.
 */
export function invalidateByPrefix(prefix: string) {
	const keys = cache.keys().filter((k) => k.startsWith(prefix));
	if (keys.length > 0) cache.del(keys);
}

/**
 * Returns cache stats for monitoring/debugging.
 */
export function getCacheStats() {
	return cache.getStats();
}

/**
 * Direct cache read — returns the value or undefined if expired/missing.
 * Used by rateLimiter for sliding window timestamps.
 */
export function getCacheValue<T>(key: string): T | undefined {
	return cache.get<T>(key);
}

/**
 * Direct cache write with TTL.
 * Used by rateLimiter to store sliding window entries.
 */
export function setCacheValue<T>(key: string, value: T, ttlSeconds: number): void {
	cache.set(key, value, ttlSeconds);
}
