// src/routes/(app)/dashboard/+page.server.ts
import { getRecentTransactionsByUserId } from '$lib/server/queries/transactionQueries';
import { getKycRecordByUserId } from '$lib/server/queries/kycQueries';
import { getLatestNotificationByUserId } from '$lib/server/queries/notificationQueries';
import { getPortfolioSummary } from '$lib/server/services/portfolioService';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const summary = await getPortfolioSummary(userId);

	const portfolioTotal = {
		totalUSD: summary.totalUSD,
		totalBTC: summary.totalBTC,
		change24h: Number(summary.change24hPercent.toFixed(2)),
		change24hUSD: summary.change24hUSD
	};

	const chartWallets =
		summary.stakedUSD > 0
			? [...summary.wallets, { symbol: 'STAKED', color: '#C9B398', amountUSD: summary.stakedUSD }]
			: summary.wallets;

	const recentRows = await getRecentTransactionsByUserId(userId, 5);
	const recentTransactions = recentRows.map((t) => ({
		id: t.id,
		type: t.type,
		status: t.status,
		token: t.token,
		tokenTo: t.tokenTo,
		amount: t.amount,
		amountUSD: Number(t.amountUSD),
		date: t.date.toISOString()
	}));

	const kyc = await getKycRecordByUserId(userId);
	const latestNotif = await getLatestNotificationByUserId(userId);

	return {
		wallets: summary.wallets,
		portfolioTotal,
		chartWallets,
		recentTransactions,
		kycStatus: {
			tier: kyc?.currentTier ?? 0,
			status: kyc?.status ?? 'not-started',
			verified: kyc?.status === 'verified'
		},
		lastLoginIso: latestNotif?.createdAt?.toISOString() ?? null
	};
};
