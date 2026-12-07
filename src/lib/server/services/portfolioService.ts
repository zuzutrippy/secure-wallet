// src/lib/server/services/portfolioService.ts
import { getWalletsByUserId } from '$lib/server/queries/walletQueries';
import { getTotalStakedUSDByUserId } from '$lib/server/queries/stakeQueries';
import { getPendingHoldsByUserId } from '$lib/server/queries/pendingHoldQueries';
import { enrichWalletsWithLivePrices } from '$lib/server/services/marketDataService';

export interface PortfolioSummary {
	wallets: Awaited<ReturnType<typeof enrichWalletsWithHolds>>;
	availableUSD: number;
	stakedUSD: number;
	pendingUSD: number;
	totalUSD: number;
	totalBTC: number;
	change24hUSD: number;
	change24hPercent: number;
}

async function enrichWalletsWithHolds(userId: string) {
	const walletRows = await getWalletsByUserId(userId);
	const wallets = await enrichWalletsWithLivePrices(walletRows);

	const pendingHolds = await getPendingHoldsByUserId(userId);
	const holdMap = new Map(pendingHolds.map((h) => [h.token, parseFloat(h.totalAmount)]));

	return wallets.map((w) => {
		const held = holdMap.get(w.symbol) ?? 0;
		const available = Math.max(0, parseFloat(w.amount) - held);
		return {
			...w,
			held,
			heldUSD: held * w.price,
			available,
			availableUSD: available * w.price
		};
	});
}

/**
 * The single source of truth for portfolio totals.
 *
 * Both /dashboard and /wallet call this. Neither performs its own arithmetic —
 * that duplication is what allowed the two pages to disagree.
 *
 * `totalUSD` is DEFINED as available + staked + pending rather than derived
 * some other way and happening to reconcile, so the identity shown on the
 * wallet summary bar cannot drift.
 */
export async function getPortfolioSummary(userId: string): Promise<PortfolioSummary> {
	const wallets = await enrichWalletsWithHolds(userId);

	const pendingUSD = wallets.reduce((sum, w) => sum + w.heldUSD, 0);
	const availableUSD = wallets.reduce((sum, w) => sum + w.availableUSD, 0);
	const stakedUSD = await getTotalStakedUSDByUserId(userId);

	const totalUSD = availableUSD + stakedUSD + pendingUSD;

	// stakedUSD is a snapshot written at stake time (stakePosition.amountUSD),
	// so it genuinely did not move over 24h. Seeding previousUSD with it keeps
	// change24hPercent a true percentage of the number actually on screen.
	let previousUSD = stakedUSD;
	for (const w of wallets) {
		const value = parseFloat(w.amount) * w.price;
		previousUSD += w.change24h !== 0 ? value / (1 + w.change24h / 100) : value;
	}

	const btcPrice = wallets.find((w) => w.symbol === 'BTC')?.price ?? 0;
	const change24hUSD = totalUSD - previousUSD;

	return {
		wallets,
		availableUSD,
		stakedUSD,
		pendingUSD,
		totalUSD,
		totalBTC: btcPrice > 0 ? totalUSD / btcPrice : 0,
		change24hUSD,
		change24hPercent: previousUSD > 0 ? (change24hUSD / previousUSD) * 100 : 0
	};
}
