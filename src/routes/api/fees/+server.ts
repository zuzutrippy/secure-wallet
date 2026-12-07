// src/routes/api/fees/+server.ts
import { json } from '@sveltejs/kit';
import { getFeeEstimateByToken } from '$lib/server/providers/tatumFeeProvider';
import {
	calculatePlatformFeeUSD,
	getFeeSchedule,
	type TransactionFeeType
} from '$lib/server/core/feeSchedule';
import { getCurrentPriceBySymbol } from '$lib/server/providers/binanceProvider';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const token = url.searchParams.get('token');
	if (!token) {
		return json({ error: 'Token parameter required' }, { status: 400 });
	}

	const type = (url.searchParams.get('type') ?? 'send') as TransactionFeeType;
	const amount = url.searchParams.get('amount') ?? '0';

	// Network fees from Tatum (slow/standard/fast tiers)
	const networkFees = await getFeeEstimateByToken(token);

	// Platform fee calculation from database schedule
	const price = await getCurrentPriceBySymbol(token);
	const amountNum = parseFloat(amount);
	const amountUSD = price ? amountNum * price : 0;
	const platformFeeUSD = await calculatePlatformFeeUSD(type, amountUSD);
	const platformFeeNative =
		price && price > 0 ? (platformFeeUSD / price).toFixed(8) : '0';
	const schedule = await getFeeSchedule(type);

	return json({
		network: networkFees,
		platform: {
			percent: schedule.percent,
			enabled: schedule.enabled,
			feeNative: `${platformFeeNative} ${token}`,
			feeUSD: `$${platformFeeUSD.toFixed(2)}`
		}
	});
};
