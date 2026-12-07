// src/routes/pending/+page.server.ts
import { redirect } from '@sveltejs/kit';
import { getUserProfileByUserId } from '$lib/server/queries/userQueries';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');

	const profile = await getUserProfileByUserId(locals.user.id);
	if (!profile) redirect(303, '/login');

	// If the user is already active, send them to the dashboard
	if (profile.status === 'active') redirect(303, '/dashboard');

	return {
		status: profile.status,
		name: locals.user.name ?? 'there'
	};
};
