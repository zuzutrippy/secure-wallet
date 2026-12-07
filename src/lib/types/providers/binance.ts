// src/lib/types/providers/binance.ts

/** A single OHLC candlestick bar, ready for lightweight-charts */
export interface OhlcCandle {
	time: string; // 'YYYY-MM-DD' format
	open: number;
	high: number;
	low: number;
	close: number;
	volume: number;
}

/** Current ticker price for a trading pair */
export interface TickerPrice {
	symbol: string;
	price: number;
}

/** 24-hour rolling window statistics */
export interface Stats24h {
	priceChange: number;
	priceChangePercent: number;
	high: number;
	low: number;
	volume: number;
	quoteVolume: number;
}

/** Valid kline intervals supported by Binance */
export type KlineInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w' | '1M';
