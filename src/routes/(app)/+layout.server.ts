// src/routes/(app)/+layout.server.ts
import { redirect } from '@sveltejs/kit';
import { getUserProfileByUserId } from '$lib/server/queries/userQueries';
import {
	getNotificationsByUserId,
	getUnreadNotificationCount
} from '$lib/server/queries/notificationQueries';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Hooks already verified authentication and authorization.
	// This null check is a safety net — should never fire in practice.
	if (!locals.user) {
		redirect(303, '/login');
	}

	const profile = await getUserProfileByUserId(locals.user.id);

	// Pending users see the branded waiting page
	if (profile?.status === 'pending') {
		redirect(303, '/pending');
	}

	const unreadCount = await getUnreadNotificationCount(locals.user.id);
	const notifRows = await getNotificationsByUserId(locals.user.id, 10);

	const notifications = notifRows.map((n) => ({
		id: n.id,
		type: n.type,
		title: n.title,
		message: n.message,
		read: n.read,
		createdAt: n.createdAt.toISOString()
	}));

	return {
		user: locals.user,
		profile,
		unreadCount,
		notifications
	};
};
