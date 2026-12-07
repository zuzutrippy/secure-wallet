// src/routes/(app)/stake/+page.server.ts
import { fail } from '@sveltejs/kit';
import {
	getAllStakeOptionsWithToken,
	getStakePositionsByUserIdWithToken
} from '$lib/server/queries/stakeQueries';
import {
	createStakeWithApproval,
	claimStakeRewards,
	unstakePosition,
	enrichStakePositions
} from '$lib/server/services/stakeService';
import { checkSlidingWindow } from '$lib/server/core/rateLimiter';
import { getRateLimit } from '$lib/server/core/rateLimitConfig';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const [positionRows, optionRows] = await Promise.all([
		getStakePositionsByUserIdWithToken(userId),
		getAllStakeOptionsWithToken()
	]);

	const positions = enrichStakePositions(positionRows);

	const options = optionRows.map((o) => ({
		id: o.id,
		token: o.token,
		tokenName: o.name ?? o.token,
		apy: Number(o.apy),
		commission: Number(o.commission ?? 10),
		minStake: o.minStake,
		lockPeriod: o.lockPeriod,
		available: o.available,
		color: o.color ?? '#243352',
		icon: o.icon ?? ''
	}));

	return { positions, options };
};

export const actions: Actions = {
	createStake: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const stakeLimit = getRateLimit('stake');
		const rateCheck = checkSlidingWindow(locals.user.id, 'stake', stakeLimit.maxAttempts, stakeLimit.windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const form = await request.formData();
		const token = readFormString(form, 'token');
		const amountStr = readFormString(form, 'amount');
		const lockPeriod = readFormString(form, 'lockPeriod') || 'Flexible';

		const amount = Number(amountStr);
		if (!token || !amountStr || !Number.isFinite(amount) || amount <= 0) {
			return fail(400, { error: 'Token and positive amount are required' });
		}

		const result = await createStakeWithApproval({
			userId: locals.user.id,
			token,
			amount: amountStr,
			lockPeriod,
			ipAddress: getClientAddress()
		});

		if ('error' in result && result.error) {
			return fail(400, { error: result.error });
		}

		return { success: true, ...result };
	},

	claimRewards: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const claimLimit = getRateLimit('claimRewards');
		const rateCheck = checkSlidingWindow(locals.user.id, 'claimRewards', claimLimit.maxAttempts, claimLimit.windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const form = await request.formData();
		const id = readFormString(form, 'id');
		if (!id) return fail(400, { error: 'Stake id is required' });

		const result = await claimStakeRewards({
			userId: locals.user.id,
			positionId: id,
			ipAddress: getClientAddress()
		});

		if ('error' in result && result.error) {
			return fail(400, { error: result.error });
		}

		return { success: true, claimed: result.claimed };
	},

	unstake: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const unstakeLimit = getRateLimit('unstake');
		const rateCheck = checkSlidingWindow(locals.user.id, 'unstake', unstakeLimit.maxAttempts, unstakeLimit.windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const form = await request.formData();
		const id = readFormString(form, 'id');
		if (!id) return fail(400, { error: 'Stake id is required' });

		const result = await unstakePosition({
			userId: locals.user.id,
			positionId: id,
			ipAddress: getClientAddress()
		});

		if ('error' in result && result.error) {
			return fail(400, { error: result.error });
		}

		return { success: true };
	}
};
