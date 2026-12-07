// src/routes/(app)/swap/+page.server.ts
import { fail } from '@sveltejs/kit';
import { getRecentSwapsByUserId } from '$lib/server/queries/transactionQueries';
import { getSwapTokensWithWallets } from '$lib/server/queries/walletQueries';
import { getPendingHoldsByUserId } from '$lib/server/queries/pendingHoldQueries';
import { createTransactionWithApproval } from '$lib/server/services/transactionService';
import { checkSlidingWindow } from '$lib/server/core/rateLimiter';
import { getRateLimit } from '$lib/server/core/rateLimitConfig';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const userId = locals.user!.id;
	const preselectedFrom = url.searchParams.get('from');

	const [rows, pendingHolds] = await Promise.all([
		getSwapTokensWithWallets(userId),
		getPendingHoldsByUserId(userId)
	]);

	const holdMap = new Map(pendingHolds.map((h) => [h.token, parseFloat(h.totalAmount)]));

	const tokens = rows.map((r) => {
		const settled = parseFloat(r.amount ?? '0');
		const held = holdMap.get(r.symbol) ?? 0;
		const available = Math.max(0, settled - held);
		return {
			symbol: r.symbol,
			name: r.name,
			price: Number(r.price),
			color: r.color,
			icon: r.icon,
			amount: r.amount ?? '0',
			amountUSD: Number(r.amountUSD ?? 0),
			held,
			available
		};
	});

	const recentSwaps = await getRecentSwapsByUserId(userId, 3);

	return {
		tokens,
		preselectedFrom,
		recentSwaps: recentSwaps.map((t) => ({
			id: t.id,
			status: t.status,
			token: t.token,
			tokenTo: t.tokenTo,
			amount: t.amount,
			amountTo: t.amountTo,
			date: t.date.toISOString()
		}))
	};
};

export const actions: Actions = {
	executeSwap: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const swapLimit = getRateLimit('swap');
		const rateCheck = checkSlidingWindow(userId, 'swap', swapLimit.maxAttempts, swapLimit.windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const form = await request.formData();
		const fromToken = readFormString(form, 'fromToken');
		const toToken = readFormString(form, 'toToken');
		const fromAmountStr = readFormString(form, 'fromAmount');

		const fromAmount = Number(fromAmountStr);
		if (!fromToken || !toToken || !fromAmountStr || !Number.isFinite(fromAmount) || fromAmount <= 0) {
			return fail(400, { error: 'From token, to token, and positive amount are required' });
		}
		if (fromToken === toToken) return fail(400, { error: 'Tokens must differ' });

		// amountTo and amountUSD are NOT calculated here — the resolver in the
		// service layer fetches live prices and computes both server-side.
		const tx = await createTransactionWithApproval({
			userId,
			type: 'swap',
			token: fromToken,
			tokenTo: toToken,
			amount: fromAmountStr,
			// amountUSD resolved by service — caller passes 0, resolver overwrites with live price
			amountUSD: 0,
			fromAddress: '',
			toAddress: '',
			// Swaps are internal (no blockchain tx) — no network fee
			networkFee: '0',
			ipAddress: getClientAddress()
		});

		if ('error' in tx && tx.error) {
			return fail(400, { error: tx.error });
		}

		return {
			success: true,
			id: tx.id,
			status: tx.status,
			holdReason: 'holdReason' in tx ? tx.holdReason : null
		};
	}
};
