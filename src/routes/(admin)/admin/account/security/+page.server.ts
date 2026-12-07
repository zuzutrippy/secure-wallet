// src/routes/(admin)/admin/account/security/+page.server.ts
import { fail } from '@sveltejs/kit';
import {
	getUserSecurityByUserId,
	getTwoFactorStatus,
	getLinkedProviders,
	getLinkedWalletAddresses
} from '$lib/server/queries/userQueries';
import { auth } from '$lib/server/auth';
import { forwardSetCookies } from '$lib/server/auth/forward-cookies';
import { logAuditEvent } from '$lib/server/services/auditService';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const [profile, twoFactorEnabled, providers, walletAddresses] = await Promise.all([
		getUserSecurityByUserId(userId),
		getTwoFactorStatus(userId),
		getLinkedProviders(userId),
		getLinkedWalletAddresses(userId)
	]);

	return {
		security: {
			twoFactorEnabled: twoFactorEnabled || profile?.twoFactorEnabled || false,
			recoveryConfigured: profile?.recoveryConfigured ?? false,
			lastLogin: profile?.lastLogin?.toISOString() ?? null
		},
		connectedAccounts: {
			google: providers.includes('google'),
			apple: providers.includes('apple'),
			ethereum: walletAddresses.length > 0,
			ethereumAddress: walletAddresses[0] ?? null
		}
	};
};

export const actions: Actions = {
	changePassword: async ({ request, locals, cookies, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const form = await request.formData();
		const currentPassword = (form.get('currentPassword') as string | null) ?? '';
		const newPassword = (form.get('newPassword') as string | null) ?? '';
		const confirmPassword = (form.get('confirmPassword') as string | null) ?? '';

		if (!currentPassword || !newPassword) {
			return fail(400, { error: 'Current and new password are required' });
		}
		if (newPassword.length < 6) {
			return fail(400, { error: 'New password must be at least 6 characters' });
		}
		if (newPassword !== confirmPassword) {
			return fail(400, { error: 'New password and confirmation do not match' });
		}

		let response: Response;
		try {
			response = await auth.api.changePassword({
				body: { currentPassword, newPassword, revokeOtherSessions: true },
				headers: request.headers,
				asResponse: true
			});
		} catch (err) {
			console.error('[changePassword]', err);
			return fail(400, { error: 'Failed to change password' });
		}

		if (!response.ok) {
			let message = 'Failed to change password';
			try {
				const body = (await response.clone().json()) as { message?: string };
				if (body?.message) message = body.message;
			} catch {
				/* ignore */
			}
			return fail(response.status === 401 ? 401 : 400, { error: message });
		}

		forwardSetCookies(response, cookies);
		await logAuditEvent(locals.user.id, 'user.password.change', 'user', locals.user.id, null, getClientAddress());
		return { success: true };
	}
};
