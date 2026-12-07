// src/routes/(app)/buy-crypto/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import { getCryptoTokensOnly } from '$lib/server/queries/tokenQueries';
import { createBuyOrderWithApproval } from '$lib/server/services/transactionService';
import { checkSlidingWindow } from '$lib/server/core/rateLimiter';
import { getRateLimit } from '$lib/server/core/rateLimitConfig';
import { getAppSetting } from '$lib/server/queries/appSettingQueries';
import { getUserProfileByUserId } from '$lib/server/queries/userQueries';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(302, '/login');

	const [buyCryptoGlobal, profile, rows] = await Promise.all([
		getAppSetting('buyCryptoEnabled'),
		getUserProfileByUserId(locals.user.id),
		getCryptoTokensOnly()
	]);

	const featureEnabled = buyCryptoGlobal === 'true';
	const userEligible = profile?.buyCryptoEnabled ?? false;

	const tokens = rows.map((t) => ({
		symbol: t.symbol,
		name: t.name,
		price: Number(t.price),
		color: t.color,
		icon: t.icon
	}));

	return { tokens, featureEnabled, userEligible };
};

export const actions: Actions = {
	buyOrder: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const buyLimit = getRateLimit('buy');
		const rateCheck = checkSlidingWindow(locals.user.id, 'buy', buyLimit.maxAttempts, buyLimit.windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const [buyCryptoGlobal, profile] = await Promise.all([
			getAppSetting('buyCryptoEnabled'),
			getUserProfileByUserId(locals.user.id)
		]);
		if (buyCryptoGlobal !== 'true') {
			return fail(403, { error: 'Buy crypto is not available' });
		}
		if (!profile?.buyCryptoEnabled) {
			return fail(403, { error: 'Your account is not eligible for buy crypto' });
		}

		const form = await request.formData();
		const symbol = readFormString(form, 'token');
		const usdAmountStr = readFormString(form, 'usdAmount');
		const paymentMethod = readFormString(form, 'paymentMethod') || 'card';

		const usdAmount = Number(usdAmountStr);
		if (!symbol || !Number.isFinite(usdAmount) || usdAmount <= 0) {
			return fail(400, { error: 'Token and positive USD amount are required' });
		}

		const result = await createBuyOrderWithApproval({
			userId: locals.user.id,
			token: symbol,
			usdAmount,
			paymentMethod,
			ipAddress: getClientAddress()
		});

		if ('error' in result && result.error) {
			return fail(400, { error: result.error });
		}

		if (!('id' in result)) {
			return fail(400, { error: 'Transaction creation failed' });
		}


		return {
			success: true,
			id: result.id,
			status: result.status,
			holdReason: 'holdReason' in result ? result.holdReason : null
		};
	}
};
