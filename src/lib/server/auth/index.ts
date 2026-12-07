// src/lib/server/auth/index.ts
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor, siwe } from 'better-auth/plugins';
import { generateRandomString } from 'better-auth/crypto';
import { verifyMessage, createPublicClient, http } from 'viem';
import { mainnet } from 'viem/chains';
import {
	BETTER_AUTH_SECRET,
	BETTER_AUTH_URL,
	GOOGLE_CLIENT_ID,
	GOOGLE_CLIENT_SECRET,
	APPLE_CLIENT_ID,
	APPLE_CLIENT_SECRET
} from '$env/static/private';
import { PUBLIC_APP_NAME } from '$env/static/public';
import { db } from '../db';
import {
	account,
	session,
	twoFactor as twoFactorTable,
	user,
	verification,
	walletAddress as walletAddressTable
} from '../db/schema';
import {
	sendPasswordResetEmail,
	sendTwoFactorOTPEmail,
	sendEmailVerificationEmail
} from '../services/emailService';
import { signupNewUser } from '../services/authService';
import { getUserProfileByUserId } from '../queries/userQueries';

const SIWE_DOMAIN = (() => {
	try {
		return new URL(BETTER_AUTH_URL).hostname;
	} catch {
		return 'localhost';
	}
})();

const socialProviders: Record<string, unknown> = {};
if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
	socialProviders.google = {
		clientId: GOOGLE_CLIENT_ID,
		clientSecret: GOOGLE_CLIENT_SECRET
	};
}
if (APPLE_CLIENT_ID && APPLE_CLIENT_SECRET) {
	socialProviders.apple = {
		clientId: APPLE_CLIENT_ID,
		clientSecret: APPLE_CLIENT_SECRET,
		appBundleIdentifier: APPLE_CLIENT_ID
	};
}

export const auth = betterAuth({
	appName: `${PUBLIC_APP_NAME || 'App Name'}.`,
	database: drizzleAdapter(db, {
		provider: 'pg',
		schema: {
			user,
			session,
			account,
			verification,
			twoFactor: twoFactorTable,
			walletAddress: walletAddressTable
		}
	}),
	baseURL: BETTER_AUTH_URL,
	secret: BETTER_AUTH_SECRET,
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: false,
		minPasswordLength: 6,
		sendResetPassword: async ({ user, url }) => {
			await sendPasswordResetEmail(user.email, url);
		}
	},
	emailVerification: {
		sendVerificationEmail: async ({ user, url }) => {
			await sendEmailVerificationEmail(user.email, url);
		}
	},
	user: {
		changeEmail: {
			enabled: true,
			sendChangeEmailConfirmation: async ({ newEmail, url }) => {
				await sendEmailVerificationEmail(newEmail, url);
			}
		}
	},
	account: {
		accountLinking: {
			enabled: true,
			trustedProviders: ['google', 'apple']
		}
	},
	socialProviders,
	plugins: [
		twoFactor({
			issuer: `${PUBLIC_APP_NAME || 'App Name'}.`,
			totpOptions: {
				digits: 6,
				period: 30
			},
			otpOptions: {
				sendOTP: async ({ user, otp }) => {
					await sendTwoFactorOTPEmail(user.email, otp);
				},
				period: 5,
				digits: 6,
				allowedAttempts: 5
			},
			skipVerificationOnEnable: false
		}),
		siwe({
			domain: SIWE_DOMAIN,
			emailDomainName: SIWE_DOMAIN,
			anonymous: false,
			getNonce: async () => generateRandomString(32, 'a-z', 'A-Z', '0-9'),
			verifyMessage: async ({ message, signature, address }) => {
				try {
					return await verifyMessage({
						address: address as `0x${string}`,
						message,
						signature: signature as `0x${string}`
					});
				} catch (err) {
					console.error('[siwe] verification failed:', err);
					return false;
				}
			},
			ensLookup: async ({ walletAddress }) => {
				try {
					const client = createPublicClient({ chain: mainnet, transport: http() });
					const ensName = await client.getEnsName({
						address: walletAddress as `0x${string}`
					});
					const ensAvatar = ensName ? await client.getEnsAvatar({ name: ensName }) : null;
					return {
						name: ensName ?? walletAddress,
						avatar: ensAvatar ?? ''
					};
				} catch {
					return { name: walletAddress, avatar: '' };
				}
			}
		})
	],
	rateLimit: {
		enabled: true,
		window: 60,
		max: 100,
		customRules: {
			'/sign-in/email': {
				window: 60,
				max: 5
			},
			'/sign-up/email': {
				window: 3600,
				max: 5
			},
			'/forget-password': {
				window: 60,
				max: 3
			}
		},
		storage: 'memory'
	},
	session: {
		expiresIn: 60 * 60 * 24 * 7,
		updateAge: 60 * 60 * 24,
		cookieCache: { enabled: true, maxAge: 60 * 5 }
	},
	advanced: {
		database: { generateId: () => crypto.randomUUID() }
	},
	databaseHooks: {
		user: {
			create: {
				before: async (user) => {
					// SIWE without email — sign-in only (anonymous: false blocks new wallets).
					// For social/email signups we let creation proceed; the after hook
					// guarantees every new user record gets a profile.
					if (!user.email) {
						return;
					}
					return;
				},
				after: async (user) => {
					// Email/password signup also calls signupNewUser from the route. The
					// `after` hook is queued via queueAfterTransactionHook, so it runs
					// AFTER the route's call — the existing-profile guard prevents
					// double-creation. For social/SIWE-driven user creation (no route
					// call), this hook performs the full pending-account setup.
					const existing = await getUserProfileByUserId(user.id);
					if (existing) return;

					const nameParts = (user.name || 'User').split(' ');
					const firstName = nameParts[0] || 'User';
					const lastName = nameParts.slice(1).join(' ') || '';

					await signupNewUser(
						user.id,
						firstName,
						lastName,
						user.email || '',
						null
					);
				}
			}
		}
	}
});
