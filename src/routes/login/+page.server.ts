// src/routes/login/+page.server.ts
import { fail } from '@sveltejs/kit';
import {
	GOOGLE_CLIENT_ID,
	GOOGLE_CLIENT_SECRET,
	APPLE_CLIENT_ID,
	APPLE_CLIENT_SECRET
} from '$env/static/private';
import { auth } from '$lib/server/auth';
import { forwardSetCookies } from '$lib/server/auth/forward-cookies';
import { getUserIdByEmail, getUserRoleByUserId, getUserProfileByUserId } from '$lib/server/queries/userQueries';
import { deleteExpiredSessionsByUser } from '$lib/server/queries/sessionQueries';
import { sendSecurityAlertEmail } from '$lib/server/services/emailService';
import { logAuditEvent } from '$lib/server/services/auditService';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
    const authError = cookies.get('auth_error') ?? null;
    if (authError) {
        cookies.delete('auth_error', { path: '/login' });
    }

    return {
        providers: {
            google: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
            apple: Boolean(APPLE_CLIENT_ID && APPLE_CLIENT_SECRET)
        },
        authError
    };
};

export const actions: Actions = {
	login: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const email = (form.get('email') as string | null)?.trim().toLowerCase() ?? '';
		const password = (form.get('password') as string | null) ?? '';

		if (!email || !password) {
			return fail(400, { error: 'Email and password are required', email });
		}

		let response: Response;
		try {
			response = await auth.api.signInEmail({
				body: { email, password },
				asResponse: true
			});
		} catch (err) {
			console.error('[login] signInEmail threw', err);
			const message = err instanceof Error ? err.message : 'Invalid credentials';
			return fail(401, { error: message, email });
		}

		if (!response.ok) {
			let message = 'Invalid email or password';
			try {
				const body = (await response.clone().json()) as { message?: string };
				if (body?.message) message = body.message;
			} catch {
				/* ignore */
			}
			await logAuditEvent(null, 'user.login.failure', 'session', null, { email, ip: getClientAddress() }, getClientAddress());
			return fail(response.status === 401 || response.status === 400 ? 401 : 500, {
				error: message,
				email
			});
		}

		// Forward any cookies set by Better Auth (the temporary 2FA cookie) BEFORE
		// returning a 2FA challenge so the client can complete verification.
		forwardSetCookies(response, cookies);

		try {
			const body = (await response.clone().json()) as {
				twoFactorRedirect?: boolean;
				twoFactorMethods?: string[];
			};
			if (body?.twoFactorRedirect) {
				return {
					success: false,
					twoFactorRedirect: true,
					twoFactorMethods: body.twoFactorMethods ?? [],
					email
				};
			}
		} catch {
			/* not JSON or no body — proceed with normal login flow */
		}

		let redirectTo = '/dashboard';

		try {
			const userId = await getUserIdByEmail(email);
			if (userId) {
				// Check banned/suspended BEFORE sending any emails
				const profile = await getUserProfileByUserId(userId);

				if (profile?.status === 'banned' || profile?.status === 'suspended') {
					// Revoke session — prevent redirect loop
					try {
						const sessionToken = cookies.get('better-auth.session_token');
						if (sessionToken) {
							await auth.api.revokeSession({ body: { token: sessionToken }, headers: request.headers });
						}
					} catch { /* best effort */ }
					cookies.delete('better-auth.session_token', { path: '/' });
					cookies.delete('better-auth.session_data', { path: '/' });

					return fail(403, {
						error: profile.status === 'banned'
							? 'This account has been permanently banned for violating our terms of service.'
							: 'Your account has been temporarily suspended. Please contact support for assistance.',
						accountStatus: profile.status,
						email
					});
				}

				sendSecurityAlertEmail(userId, 'login', getClientAddress()).catch(() => {});
				deleteExpiredSessionsByUser(userId).catch(() => {});
				await logAuditEvent(
					userId,
					'user.login.success',
					'session',
					null,
					{ ip: getClientAddress(), userAgent: request.headers.get('user-agent') },
					getClientAddress()
				);

				const role = await getUserRoleByUserId(userId);
				if (role === 'admin' || role === 'super_admin') {
					redirectTo = '/admin';
				}
			}
		} catch {
			/* ignore */
		}

		return { success: true, redirectTo };
	}
};
