// src/routes/(admin)/admin/users/[userId]/wallets/+page.server.ts
import { redirect } from '@sveltejs/kit';
import { getUserNameById } from '$lib/server/queries/userQueries';
import { getWalletsByUserId } from '$lib/server/queries/walletQueries';
import { enrichWalletsWithLivePrices } from '$lib/server/services/marketDataService';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const userId = params.userId;
	const userName = await getUserNameById(userId);
	if (!userName) redirect(303, '/admin/users');

	// Same enrichment the user's own /wallet page uses, so admin and user
	// never see different numbers for the same account.
	const walletRows = await getWalletsByUserId(userId);
	const enriched = await enrichWalletsWithLivePrices(walletRows);

	const wallets = enriched.map((w) => ({
		symbol: w.symbol,
		name: w.name,
		icon: w.icon,
		color: w.color,
		amount: w.amount,
		amountUSD: w.amountUSD,
		address: w.address
	}));

	const totalUSD = wallets.reduce((sum, w) => sum + w.amountUSD, 0);

	return { userId, userName, wallets, totalUSD };
};

// No actions. Wallets are provisioned by signupNewUser and are read-only here —
// admins cannot create, assign, or edit them.
