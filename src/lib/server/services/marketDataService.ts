// src/lib/server/services/marketDataService.ts
import {
	getOhlcBySymbol,
	getCurrentPriceBySymbol,
	getAllCurrentPrices,
	get24hStatsBySymbol,
	hasBinancePair
} from '$lib/server/providers/binanceProvider';
import { getAllSupportedTokens, getTokenBySymbol } from '$lib/server/queries/tokenQueries';
import type { Stats24h, KlineInterval } from '$lib/types/providers/binance';

// ============ Market Overview ============

/**
 * Builds the full market overview: DB token metadata enriched with live Binance prices.
 * Used on the market page to show all coins with real-time pricing.
 * Stablecoins/fiat return DB prices (they don't have Binance pairs).
 */
export async function getMarketOverview() {
	const tokens = await getAllSupportedTokens();
	const livePrices = await getAllCurrentPrices();

	// Build a price lookup map from Binance data
	const priceMap = new Map(livePrices.map((p) => [p.symbol, p.price]));

	// Enrich each token — live price if available, DB fallback if not
	const enriched = await Promise.all(
		tokens.map(async (token) => {
			const livePrice = priceMap.get(token.symbol) ?? null;
			let stats: Stats24h | null = null;

			if (hasBinancePair(token.symbol)) {
				stats = await get24hStatsBySymbol(token.symbol);
			}

			return {
				symbol: token.symbol,
				name: token.name,
				price: livePrice ?? parseFloat(token.price),
				change24h: stats?.priceChangePercent ?? parseFloat(token.change24h),
				change7d: parseFloat(token.change7d),
				high24h: stats?.high ?? null,
				low24h: stats?.low ?? null,
				volume24h: stats?.quoteVolume ?? null,
				marketCap: token.marketCap,
				color: token.color,
				icon: token.icon,
				isLive: livePrice !== null
			};
		})
	);

	return enriched;
}

// ============ Portfolio Enrichment ============

/**
 * Enriches wallet rows with live Binance prices and 24h change stats.
 * Replaces stale `amountUSD` snapshots with `amount × livePrice`.
 *
 * Used by: dashboard route (portfolio total) and wallet route (token list).
 */
export async function enrichWalletsWithLivePrices<
	T extends {
		symbol: string;
		price: string;
		change24h: string;
		amount: string;
		amountUSD: string;
	}
>(walletRows: T[]) {
	const livePrices = await getAllCurrentPrices();
	const priceMap = new Map(livePrices.map((p) => [p.symbol, p.price]));

	return Promise.all(
		walletRows.map(async (w) => {
			const livePrice = priceMap.get(w.symbol) ?? null;
			const price = livePrice ?? parseFloat(w.price);
			const amount = parseFloat(w.amount ?? '0');
			const amountUSD = amount * price;

			let change24h = parseFloat(w.change24h);
			if (hasBinancePair(w.symbol)) {
				const stats = await get24hStatsBySymbol(w.symbol);
				if (stats) change24h = stats.priceChangePercent;
			}

			return {
				...w,
				price,
				change24h,
				amountUSD,
				isLive: livePrice !== null
			};
		})
	);
}

// ============ Single Token Detail ============

/**
 * Fetches full detail for a single token: metadata + live price + OHLC chart data.
 * Used when user selects a token on the market page.
 */
export async function getTokenMarketDetail(
	symbol: string,
	chartInterval: KlineInterval = '1d',
	chartLimit: number = 90
) {
	const token = await getTokenBySymbol(symbol);
	if (!token) return null;

	const [livePrice, stats, ohlc] = await Promise.all([
		getCurrentPriceBySymbol(symbol),
		get24hStatsBySymbol(symbol),
		getOhlcBySymbol(symbol, chartInterval, chartLimit)
	]);

	return {
		symbol: token.symbol,
		name: token.name,
		price: livePrice ?? parseFloat(token.price),
		change24h: stats?.priceChangePercent ?? parseFloat(token.change24h),
		change7d: parseFloat(token.change7d),
		high24h: stats?.high ?? null,
		low24h: stats?.low ?? null,
		volume24h: stats?.quoteVolume ?? null,
		marketCap: token.marketCap,
		circulatingSupply: token.circulatingSupply,
		maxSupply: token.maxSupply,
		ath: token.ath,
		color: token.color,
		icon: token.icon,
		isLive: livePrice !== null,
		ohlc: ohlc ?? []
	};
}
