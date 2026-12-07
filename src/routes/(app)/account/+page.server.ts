// src/routes/(app)/account/+page.server.ts
import { fail } from '@sveltejs/kit';
import {
	getUserProfileByUserId,
	updateUserName,
	updateUserProfile
} from '$lib/server/queries/userQueries';
import { getKycStatusByUserId } from '$lib/server/queries/kycQueries';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const profile = await getUserProfileByUserId(userId);
	const kyc = await getKycStatusByUserId(userId);

	return {
		user: locals.user!,
		profile: profile
			? {
					avatar: profile.avatar,
					country: profile.country,
					memberSince: profile.memberSince.toISOString()
				}
			: null,
		kyc: {
			tier: kyc?.currentTier ?? 0,
			verified: kyc?.status === 'verified'
		}
	};
};

export const actions: Actions = {
	updateProfile: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const name = readFormString(form, 'name');
		const country = readFormString(form, 'country') || null;

		if (!name) return fail(400, { error: 'Name is required' });

		const avatar = name
			.split(/\s+/)
			.map((part) => part[0] ?? '')
			.join('')
			.slice(0, 2)
			.toUpperCase();

		await updateUserName(userId, name);
		await updateUserProfile(userId, { avatar, country });

		return { success: true };
	}
};
