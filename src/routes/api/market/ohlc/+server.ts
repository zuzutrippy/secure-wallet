// src/routes/api/market/ohlc/+server.ts
import { json } from '@sveltejs/kit';
import { getOhlcByRange } from '$lib/server/providers/binanceProvider';
import type { KlineInterval } from '$lib/types/providers/binance';
import type { RequestHandler } from './$types';

/**
 * GET /api/market/ohlc?symbol=BTC&interval=1d&endTime=1719792000000&limit=100
 *
 * Returns historical OHLC candles for lazy-loading the market chart.
 * Authenticated — only logged-in users can fetch market data.
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const symbol = url.searchParams.get('symbol');
	const interval = (url.searchParams.get('interval') ?? '1d') as KlineInterval;
	const endTimeStr = url.searchParams.get('endTime');
	const limitStr = url.searchParams.get('limit');

	if (!symbol || !endTimeStr) {
		return json({ error: 'Missing symbol or endTime' }, { status: 400 });
	}

	const endTime = parseInt(endTimeStr, 10);
	const limit = Math.min(parseInt(limitStr ?? '100', 10), 500);

	if (isNaN(endTime)) {
		return json({ error: 'Invalid endTime' }, { status: 400 });
	}

	try {
		const candles = await getOhlcByRange(symbol, interval, endTime, limit);
		return json({ candles: candles ?? [] });
	} catch {
		return json({ candles: [] });
	}
};
