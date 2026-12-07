// src/routes/(admin)/+layout.server.ts
import { redirect } from '@sveltejs/kit';
import { getUserProfileByUserId } from '$lib/server/queries/userQueries';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Hooks already verified authentication + admin role.
	// This is a safety net — should never fire in practice.
	if (!locals.user) {
		redirect(303, '/login');
	}

	const profile = await getUserProfileByUserId(locals.user.id);
	if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin')) {
		redirect(303, '/dashboard');
	}

	return {
		user: locals.user,
		profile
	};
};
