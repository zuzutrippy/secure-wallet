// src/lib/server/services/authService.ts
import { createUserProfile } from '$lib/server/queries/userQueries';
import { createKycRecord } from '$lib/server/queries/kycQueries';
import { createDefaultSettings } from '$lib/server/queries/settingsQueries';
import { createNotification } from '$lib/server/queries/notificationQueries';
import { createDefaultWalletsForUser } from '$lib/server/queries/walletQueries';
import { getAllSupportedTokenSymbols } from '$lib/server/queries/tokenQueries';
import { generateDisplayAddress } from '$lib/server/utils/displayAddress';
import { sendWelcomeEmail } from '$lib/server/services/emailService';
import { logAuditEvent } from '$lib/server/services/auditService';
import { PUBLIC_APP_NAME } from '$env/static/public';

export async function signupNewUser(
	authUserId: string,
	firstName: string,
	lastName: string,
	email: string,
	ipAddress: string | null
) {
	const avatar = (firstName[0] + (lastName[0] ?? '')).toUpperCase();
	const fullName = `${firstName} ${lastName}`.trim();

	await createUserProfile({ userId: authUserId, avatar, status: 'pending' });
	await createKycRecord(authUserId);
	await createDefaultSettings(authUserId);
	await createNotification(
		authUserId,
		'system',
		`Welcome to ${PUBLIC_APP_NAME || 'App Name'}.`,
		`Welcome, ${firstName}. Complete KYC to unlock withdrawals and staking.`
	);

	const tokens = await getAllSupportedTokenSymbols();
	await createDefaultWalletsForUser(
		authUserId,
		tokens.map((t) => ({
			symbol: t.symbol,
			address: generateDisplayAddress(authUserId, t.symbol)
		}))
	);

	sendWelcomeEmail(email, fullName).catch(() => {});
	await logAuditEvent(authUserId, 'user.signup', 'user', authUserId, { email }, ipAddress);
}
