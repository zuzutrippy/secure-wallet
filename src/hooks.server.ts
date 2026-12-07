// src/hooks.server.ts
import { env } from '$env/dynamic/private';
import { PUBLIC_APP_NAME } from '$env/static/public';
import { auth } from '$lib/server/auth';
import { redirect, type Handle } from '@sveltejs/kit';
import { getCacheValue, setCacheValue } from '$lib/server/cache/memoryCache';
import { deleteExpiredSessions } from '$lib/server/queries/sessionQueries';
import { getUserProfileByUserId } from '$lib/server/queries/userQueries';
import { devLog } from '$lib/server/utils/logger';

const MAINTENANCE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Under maintenance — ${PUBLIC_APP_NAME || 'App Name'}</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; height: 100%; }
  body {
    background: #ffffff;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { text-align: center; max-w: 24rem; max-width: 24rem; }
  .logo { font-size: 1.25rem; font-weight: 700; letter-spacing: -0.025em; }
  .logo-dot { color: #0ea5e9; }
  h1 { margin: 2rem 0 0; font-size: 1.5rem; font-weight: 600; letter-spacing: -0.02em; }
  p { margin: 0.75rem 0 0; font-size: 0.875rem; line-height: 1.6; color: #64748b; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="logo">${PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></div>
    <h1>Under maintenance</h1>
    <p>We're carrying out scheduled improvements. The service will be available again shortly.</p>
  </div>
</body>
</html>`;



const CLEANUP_KEY = 'session:lastCleanup';
const CLEANUP_INTERVAL = 3600; // 1 hour

// Profile status cached per user — DB hit at most once per 15s
const PROFILE_STATUS_TTL = 30; // seconds

// Routes that require authentication — enforced before any load function runs
const PROTECTED_PREFIXES = [
	'/dashboard',
	'/wallet',
	'/swap',
	'/stake',
	'/buy-crypto',
	'/bank-withdrawals',
	'/transactions',
	'/market',
	'/support',
	'/account',
	'/kyc'
];
const ADMIN_PREFIXES = ['/admin'];

export const handle: Handle = async ({ event, resolve }) => {

	// ============ Maintenance Mode Gate ============
	if (env.MAINTENANCE_MODE === 'true') {
		return new Response(MAINTENANCE_HTML, {
			status: 503,
			headers: {
				'content-type': 'text/html; charset=utf-8',
				'cache-control': 'no-store',
				'retry-after': '3600'
			}
		});
	}

	// ============ Session Resolution ============
	const sessionData = await auth.api.getSession({ headers: event.request.headers });
	event.locals.session = sessionData?.session ?? null;
	event.locals.user = sessionData?.user ?? null;

	const path = event.url.pathname;
	const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));
	const isAdmin = ADMIN_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));

	// ============ Gate 1: Authentication ============
	// No session → no access to any protected or admin route
	if ((isProtected || isAdmin) && !event.locals.user) {
		throw redirect(303, '/login');
	}

	// ============ Gate 2: Authorization ============
	// Banned/suspended users get session revoked + kicked to login.
	// Profile status is cached for 15s so navigation doesn't pound the DB.
	if (event.locals.user && (isProtected || isAdmin)) {
		const userId = event.locals.user.id;
		const cacheKey = `profile:auth:${userId}`;

		let cached = getCacheValue<{ status: string; role: string }>(cacheKey);
		if (!cached) {
			const profile = await getUserProfileByUserId(userId);
			cached = {
				status: profile?.status ?? 'active',
				role: profile?.role ?? 'user'
			};
			setCacheValue(cacheKey, cached, PROFILE_STATUS_TTL);
		}

		if (cached.status === 'banned' || cached.status === 'suspended') {
			try {
				const sessionToken = event.cookies.get('better-auth.session_token');
				if (sessionToken) {
					await auth.api.revokeSession({
						body: { token: sessionToken },
						headers: event.request.headers
					});
				}
			} catch {}
			event.cookies.delete('better-auth.session_token', { path: '/' });
			event.cookies.delete('better-auth.session_data', { path: '/' });
			event.cookies.set('auth_error', cached.status, { path: '/login', maxAge: 10, httpOnly: true });
			throw redirect(303, '/login');
		}

		if (isAdmin && cached.role !== 'admin' && cached.role !== 'super_admin') {
			throw redirect(303, '/dashboard');
		}
	}

	// ============ Throttled Session Cleanup ============
	// Once per hour, delete expired sessions from the database
	if (!getCacheValue<boolean>(CLEANUP_KEY)) {
		setCacheValue(CLEANUP_KEY, true, CLEANUP_INTERVAL);
		deleteExpiredSessions()
			.then((count) => {
				if (count > 0) devLog('hooks', `cleaned ${count} expired sessions`);
			})
			.catch(() => {});
	}

	return resolve(event);
};
