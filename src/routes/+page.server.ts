// src/routes/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { forwardSetCookies } from '$lib/server/auth/forward-cookies';
import type { Actions } from './$types';

export const actions: Actions = {
	signup: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const firstName = (form.get('firstName') as string | null)?.trim() ?? '';
		const lastName = (form.get('lastName') as string | null)?.trim() ?? '';
		const email = (form.get('email') as string | null)?.trim().toLowerCase() ?? '';
		const password = (form.get('password') as string | null) ?? '';
		const confirmPassword = (form.get('confirmPassword') as string | null) ?? '';

		if (!firstName || !lastName || !email || !password) {
			return fail(400, { error: 'All fields are required', email, firstName, lastName });
		}
		if (password.length < 8) {
			return fail(400, { error: 'Password must be at least 8 characters', email, firstName, lastName });
		}
		if (password !== confirmPassword) {
			return fail(400, { error: 'Passwords do not match', email, firstName, lastName });
		}

		const name = `${firstName} ${lastName}`.trim();

		let userId: string;
		let authResponse: Response;
		try {
			authResponse = await auth.api.signUpEmail({
				body: { email, password, name },
				asResponse: true
			});
			if (!authResponse.ok) {
				let message = 'Signup failed';
				try {
					const body = (await authResponse.clone().json()) as { message?: string };
					if (body?.message) message = body.message;
				} catch {
					/* ignore */
				}
				return fail(400, { error: message, email, firstName, lastName });
			}
			const body = (await authResponse.clone().json()) as { user: { id: string } };
			userId = body.user.id;
		} catch (err) {
			console.error('[signup] signUpEmail failed', err);
			const message = err instanceof Error ? err.message : 'Signup failed';
			return fail(400, { error: message, email, firstName, lastName });
		}

		forwardSetCookies(authResponse, cookies);
		redirect(303, '/dashboard');
	}
};
