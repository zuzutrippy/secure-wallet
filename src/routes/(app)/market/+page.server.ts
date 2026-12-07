// src/routes/(app)/market/+page.server.ts
import { getMarketOverview, getTokenMarketDetail } from '$lib/server/services/marketDataService';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const selectedSymbol = url.searchParams.get('symbol') ?? 'BTC';

	let tokens: Awaited<ReturnType<typeof getMarketOverview>> = [];
	let selectedToken: Awaited<ReturnType<typeof getTokenMarketDetail>> = null;

	try {
		[tokens, selectedToken] = await Promise.all([
			getMarketOverview(),
			getTokenMarketDetail(selectedSymbol)
		]);
	} catch (err) {
		console.error('[market] load failed — returning fallback:', err);
		// Return empty data — the page renders "no data" state instead of 500
		try {
			tokens = await getMarketOverview();
		} catch {
			// Total API failure — return empty array
		}
	}

	return { tokens, selectedToken, selectedSymbol };
};
