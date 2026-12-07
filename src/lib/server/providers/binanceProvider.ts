// src/lib/server/providers/binanceProvider.ts
import { getCachedOrFetch, setCacheValue, getCacheValue } from '$lib/server/cache/memoryCache';
import type { OhlcCandle, TickerPrice, Stats24h, KlineInterval } from '$lib/types/providers/binance';

const BINANCE_BASE = 'https://data-api.binance.vision/api/v3';

// ============ Symbol Mapping ============

/** Stablecoins pegged to $1 — no Binance pair exists (USDT IS the quote currency) */
const STABLECOIN_PRICES: Record<string, number> = {
	USDT: 1.0,
	USDC: 1.0,
	DAI: 1.0,
	BUSD: 1.0,
	TUSD: 1.0,
	USD: 1.00,
	EUR: 1.08
};

/** Maps app token symbols → Binance USDT trading pairs */
const PAIR_MAP: Record<string, string> = {
	BTC: 'BTCUSDT',
	ETH: 'ETHUSDT',
	SOL: 'SOLUSDT',
	BNB: 'BNBUSDT',
	ADA: 'ADAUSDT',
	XRP: 'XRPUSDT',
	DOGE: 'DOGEUSDT',
	LTC: 'LTCUSDT',
	TRX: 'TRXUSDT',
	MATIC: 'MATICUSDT',
	AVAX: 'AVAXUSDT'
};

/** Survives well past the 60s price TTL so a failed fetch has something recent to fall back on. */
const LAST_GOOD_KEY = 'prices:last-good';
const LAST_GOOD_TTL = 86_400;

/** Returns true if this token has a known live price (Binance pair or stablecoin peg) */
export function hasBinancePair(symbol: string): boolean {
	return symbol in PAIR_MAP || symbol in STABLECOIN_PRICES;
}

/** Returns all supported token symbols that have Binance pairs */
export function getBinanceSupportedSymbols(): string[] {
	return Object.keys(PAIR_MAP);
}

// ============ OHLC / Candlestick Data ============

/**
 * Fetches OHLC candlestick data for a token.
 * Used by the market chart (lightweight-charts).
 * Returns data formatted for direct use by the chart component.
 *
 * Cache: 5 minutes (300s) — candle data doesn't change once a period closes.
 */
export async function getOhlcBySymbol(
	symbol: string,
	interval: KlineInterval = '1d',
	limit: number = 90
): Promise<OhlcCandle[] | null> {
	const pair = PAIR_MAP[symbol];
	if (!pair) return null;

	return getCachedOrFetch(`ohlc:${pair}:${interval}:${limit}`, 300, async () => {
		const url = `${BINANCE_BASE}/uiKlines?symbol=${pair}&interval=${interval}&limit=${limit}`;
		const res = await fetch(url);
		if (!res.ok) {
			console.error(`[binance] OHLC fetch failed for ${pair}: ${res.status}`);
			return [];
		}

		const raw: any[][] = await res.json();
		return raw.map((k) => ({
			time: new Date(k[0]).toISOString().split('T')[0],
			open: parseFloat(k[1]),
			high: parseFloat(k[2]),
			low: parseFloat(k[3]),
			close: parseFloat(k[4]),
			volume: parseFloat(k[5])
		}));
	});
}

/**
 * Fetches OHLC data for a specific time range.
 * Used by the market chart for lazy-loading historical candles.
 * endTime is exclusive (Binance convention).
 *
 * NOT cached — each historical range is unique and only fetched once per scroll.
 */
export async function getOhlcByRange(
	symbol: string,
	interval: KlineInterval = '1d',
	endTime: number,
	limit: number = 100
): Promise<OhlcCandle[] | null> {
	const pair = PAIR_MAP[symbol];
	if (!pair) return null;

	try {
		const url = `${BINANCE_BASE}/uiKlines?symbol=${pair}&interval=${interval}&endTime=${endTime}&limit=${limit}`;
		const res = await fetch(url);
		if (!res.ok) {
			console.error(`[binance] OHLC range fetch failed for ${pair}: ${res.status}`);
			return [];
		}

		const raw: any[][] = await res.json();
		return raw.map((k) => ({
			time: new Date(k[0]).toISOString().split('T')[0],
			open: parseFloat(k[1]),
			high: parseFloat(k[2]),
			low: parseFloat(k[3]),
			close: parseFloat(k[4]),
			volume: parseFloat(k[5])
		}));
	} catch (err) {
		console.error(`[binance] OHLC range fetch error for ${pair}:`, err);
		return null;
	}
}

// ============ Current Price ============

/**
 * Fetches the current price for a token in USD.
 * Used by wallet display, dashboard portfolio values, and price refreshes.
 *
 * Cache: 60 seconds — prices move fast but we don't need sub-second accuracy.
 */
export async function getCurrentPriceBySymbol(symbol: string): Promise<number | null> {
	// Stablecoins: pegged to $1, no Binance pair exists
	if (symbol in STABLECOIN_PRICES) return STABLECOIN_PRICES[symbol];

	const pair = PAIR_MAP[symbol];
	if (!pair) return null;

	return getCachedOrFetch(`price:${pair}`, 60, async () => {
		const url = `${BINANCE_BASE}/ticker/price?symbol=${pair}`;
		const res = await fetch(url);
		if (!res.ok) {
			console.error(`[binance] Price fetch failed for ${pair}: ${res.status}`);
			return 0;
		}

		const data = await res.json();
		return parseFloat(data.price);
	});
}

/**
 * Fetches current prices for ALL supported tokens in one call.
 * More efficient than calling getCurrentPriceBySymbol per token.
 *
 * Cache: 60 seconds.
 */
export async function getAllCurrentPrices(): Promise<TickerPrice[]> {
	const prices = await getCachedOrFetch('prices:all', 60, async () => {
		const url = `${BINANCE_BASE}/ticker/price`;

		// A network-level failure (DNS, timeout, refused) rejects rather than
		// returning !res.ok, and an uncaught rejection here 500s both pages
		// instead of reaching the last-known-good fallback below.
		let res: Response;
		try {
			res = await fetch(url);
		} catch (err) {
			console.error('[binance] Bulk price fetch error:', err);
			return [];
		}

		if (!res.ok) {
			console.error(`[binance] Bulk price fetch failed: ${res.status}`);
			return [];
		}

		const allPrices: Array<{ symbol: string; price: string }> = await res.json();

		// Filter to only our supported pairs and map back to app symbols
		const reversePairMap = Object.fromEntries(
			Object.entries(PAIR_MAP).map(([appSymbol, binancePair]) => [binancePair, appSymbol])
		);

		const mapped = allPrices
			.filter((p) => p.symbol in reversePairMap)
			.map((p) => ({
				symbol: reversePairMap[p.symbol],
				price: parseFloat(p.price)
			}));

		// Include stablecoins — they have no Binance pair but a known peg
		for (const [symbol, price] of Object.entries(STABLECOIN_PRICES)) {
			mapped.push({ symbol, price });
		}

		return mapped;
	});

	// Successful fetch — refresh the fallback and return.
	if (prices.length > 0) {
		setCacheValue(LAST_GOOD_KEY, prices, LAST_GOOD_TTL);
		return prices;
	}

	// Failed fetch. Serving a price from minutes ago beats a seed price from
	// the initial migration, which is what the routes fall back to otherwise.
	const lastGood = getCacheValue<TickerPrice[]>(LAST_GOOD_KEY);
	if (lastGood && lastGood.length > 0) {
		console.warn('[binance] Bulk fetch empty — serving last-known-good prices');
		return lastGood;
	}

	return [];
}

// ============ 24h Statistics ============

/**
 * Fetches 24-hour rolling window statistics for a token.
 * Used for market overview page, price change badges, volume display.
 *
 * Cache: 2 minutes (120s) — balances freshness vs API weight.
 */
export async function get24hStatsBySymbol(symbol: string): Promise<Stats24h | null> {
	const pair = PAIR_MAP[symbol];
	if (!pair) return null;

	return getCachedOrFetch(`stats24h:${pair}`, 120, async () => {
		const url = `${BINANCE_BASE}/ticker/24hr?symbol=${pair}`;
		const res = await fetch(url);
		if (!res.ok) {
			console.error(`[binance] 24h stats failed for ${pair}: ${res.status}`);
			return null;
		}

		const data = await res.json();
		return {
			priceChange: parseFloat(data.priceChange),
			priceChangePercent: parseFloat(data.priceChangePercent),
			high: parseFloat(data.highPrice),
			low: parseFloat(data.lowPrice),
			volume: parseFloat(data.volume),
			quoteVolume: parseFloat(data.quoteVolume)
		};
	});
}
