// src/routes/(app)/account/settings/+page.server.ts
import { fail } from '@sveltejs/kit';
import { getSettingsByUserId, updateSettings } from '$lib/server/queries/settingsQueries';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const settings = await getSettingsByUserId(userId);

	return {
		settings: settings
			? {
					emailNotifications: settings.emailNotifications,
					displayCurrency: settings.displayCurrency,
					language: settings.language
				}
			: { emailNotifications: true, displayCurrency: 'USD', language: 'en' }
	};
};

export const actions: Actions = {
	updateSettings: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const emailNotifications = form.get('emailNotifications') === 'on';
		const displayCurrency = (readFormString(form, 'displayCurrency') || 'USD').toUpperCase();
		const language = readFormString(form, 'language') || 'en';

		await updateSettings(userId, { emailNotifications, displayCurrency, language });

		return { success: true };
	}
};
