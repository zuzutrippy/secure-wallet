// src/routes/(app)/wallet/+page.server.ts
import { fail } from '@sveltejs/kit';
import { getWalletByUserIdAndToken } from '$lib/server/queries/walletQueries';
import { getPortfolioSummary } from '$lib/server/services/portfolioService';
import { createTransactionWithApproval } from '$lib/server/services/transactionService';
import { checkSlidingWindow } from '$lib/server/core/rateLimiter';
import { getRateLimit } from '$lib/server/core/rateLimitConfig';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const summary = await getPortfolioSummary(userId);

	// Coins the user holds (send dropdown)
	const heldCoins = summary.wallets.filter((w) => parseFloat(w.amount) > 0);

	// All platform coins (receive dropdown)
	const allCoins = summary.wallets;

	return {
		wallets: summary.wallets,
		heldCoins,
		allCoins,
		totalUSD: summary.totalUSD,
		availableUSD: summary.availableUSD,
		stakedUSD: summary.stakedUSD,
		pendingUSD: summary.pendingUSD
	};
};

export const actions: Actions = {
	send: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const sendLimit = getRateLimit('send');
		const rateCheck = checkSlidingWindow(userId, 'send', sendLimit.maxAttempts, sendLimit.windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const form = await request.formData();
		const symbol = readFormString(form, 'token');
		const toAddress = readFormString(form, 'to');
		const amountStr = readFormString(form, 'amount');
		const networkFee = readFormString(form, 'networkFee') || '0';

		if (!symbol || !toAddress || !amountStr) {
			return fail(400, { error: 'Token, recipient and amount are required' });
		}

		const amount = Number(amountStr);
		if (!Number.isFinite(amount) || amount <= 0) {
			return fail(400, { error: 'Amount must be a positive number' });
		}

		const wallet = await getWalletByUserIdAndToken(userId, symbol);

		// amountUSD and all fees are calculated server-side by the resolver
		const inserted = await createTransactionWithApproval({
			userId,
			type: 'send',
			token: symbol,
			amount: amountStr,
			// amountUSD resolved by service — caller passes 0, resolver overwrites with live price
			amountUSD: 0,
			fromAddress: wallet?.address ?? '',
			toAddress,
			networkFee,
			ipAddress: getClientAddress()
		});

		if ('error' in inserted && inserted.error) {
			return fail(400, { error: inserted.error });
		}

		return {
			success: true,
			id: inserted.id,
			status: inserted.status,
			holdReason: 'holdReason' in inserted ? inserted.holdReason : null
		};
	}
};
