// src/routes/(admin)/admin/users/[userId]/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import {
	getAllUsersWithDetails,
	getUserProfileByUserId,
	setBuyCryptoEnabled,
	setUserRole,
	updateUserStatus
} from '$lib/server/queries/userQueries';
import { getBalanceTotalsByUser } from '$lib/server/queries/walletQueries';
import { getTransactionCountsByUser } from '$lib/server/queries/transactionQueries';
import { getKycSummaryByUser, getKycTierByUserId } from '$lib/server/queries/kycQueries';
import { approveKycVerification, rejectKycVerification } from '$lib/server/services/kycService';
import { createUserNotification, logAuditEvent } from '$lib/server/services/auditService';
import { sendUserApprovalEmail } from '$lib/server/services/emailService';
import { auth } from '$lib/server/auth';
import { setCacheValue } from '$lib/server/cache/memoryCache';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { UserStatus } from '$lib/types/user';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const userId = params.userId;

	const [rows, balances, txCounts, kycRows] = await Promise.all([
		getAllUsersWithDetails(),
		getBalanceTotalsByUser(),
		getTransactionCountsByUser(),
		getKycSummaryByUser()
	]);

	const row = rows.find((r) => r.id === userId);
	if (!row) throw redirect(302, '/admin/users');

	const balanceMap = new Map(balances.map((b) => [b.userId, Number(b.total)]));
	const txCountMap = new Map(txCounts.map((t) => [t.userId, t.count]));
	const kycMap = new Map(kycRows.map((k) => [k.userId, k]));

	const kyc = kycMap.get(userId);
	const user = {
		id: row.id,
		name: row.name,
		email: row.email,
		avatar: row.avatar ?? '',
		kycTier: (kyc?.currentTier ?? 0) as 0 | 1 | 2 | 3,
		kycStatus: kyc?.status ?? 'not-started',
		role: row.role ?? 'user',
		status: row.status ?? 'active',
		balanceUSD: balanceMap.get(row.id) ?? 0,
		joinDate: (row.memberSince ?? new Date()).toISOString().slice(0, 10),
		lastActive: (row.lastLogin ?? row.memberSince ?? new Date()).toISOString().slice(0, 10),
		country: row.country ?? '—',
		transactionCount: txCountMap.get(row.id) ?? 0,
		buyCryptoEnabled: row.buyCryptoEnabled ?? false
	};

	return { user };
};

async function applyUserStatus(
	targetUserId: string,
	status: UserStatus,
	actorId: string,
	ip: string | null,
	actionName: string,
	notificationTitle: string,
	notificationMessage: string
) {
	await updateUserStatus(targetUserId, status);
	// Refresh the cached profile status so hooks catches banned/suspended users on the next request,
	// not 15s later when the cache TTL expires.
	setCacheValue(`profile:auth:${targetUserId}`, null, 1);
	await logAuditEvent(actorId, actionName, 'user', targetUserId, { status }, ip);
	await createUserNotification(targetUserId, 'security', notificationTitle, notificationMessage);
}

export const actions: Actions = {
	suspendUser: async ({ locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		await applyUserStatus(
			params.userId,
			'suspended',
			locals.user.id,
			getClientAddress(),
			'user.suspend',
			'Account Suspended',
			'Your account has been temporarily suspended. Please contact support for details.'
		);
		return { success: true };
	},

	banUser: async ({ locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		await applyUserStatus(
			params.userId,
			'banned',
			locals.user.id,
			getClientAddress(),
			'user.ban',
			'Account Banned',
			'Your account has been banned for violating our terms of service.'
		);
		return { success: true };
	},

	activateUser: async ({ locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const profile = await getUserProfileByUserId(params.userId);
		const wasPending = profile?.status === 'pending';

		await applyUserStatus(
			params.userId,
			'active',
			locals.user.id,
			getClientAddress(),
			wasPending ? 'user.approve' : 'user.activate',
			wasPending ? 'Account Approved' : 'Account Reactivated',
			wasPending
				? 'Your account has been approved. You can now access all features.'
				: 'Your account has been reactivated.'
		);

		if (wasPending) {
			sendUserApprovalEmail(params.userId).catch(() => {});
		}

		return { success: true };
	},

	resetPassword: async ({ locals, getClientAddress, params, request }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const target = (await getAllUsersWithDetails()).find((r) => r.id === params.userId);
		if (!target) return fail(404, { error: 'User not found' });

		try {
			await auth.api.requestPasswordReset({
				body: { email: target.email, redirectTo: '/login?reset=true' },
				headers: request.headers
			});
		} catch {
			return fail(500, { error: 'Failed to send password reset email' });
		}

		await logAuditEvent(
			locals.user.id,
			'user.resetPassword',
			'user',
			params.userId,
			{ email: target.email },
			getClientAddress()
		);

		return { success: true };
	},

	approveKyc: async ({ request, locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const tierRaw = readFormString(form, 'tier');
		const currentTier = await getKycTierByUserId(params.userId);
		const tier = tierRaw ? Number(tierRaw) : Math.min(3, currentTier + 1);
		await approveKycVerification(params.userId, tier, locals.user.id, getClientAddress());
		return { success: true };
	},

	rejectKyc: async ({ request, locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const reason = readFormString(form, 'reason') || 'Documents did not meet requirements';
		await rejectKycVerification(params.userId, reason, locals.user.id, getClientAddress());
		return { success: true };
	},

	toggleBuyCrypto: async ({ request, locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const enabled = form.get('enabled') === 'true';
		await setBuyCryptoEnabled(params.userId, enabled);
		await logAuditEvent(
			locals.user.id,
			enabled ? 'user.buyCrypto.enable' : 'user.buyCrypto.disable',
			'user',
			params.userId,
			{ enabled },
			getClientAddress()
		);
		return { success: true };
	},

	toggleAdmin: async ({ request, locals, getClientAddress, params }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const actorProfile = await getUserProfileByUserId(locals.user.id);
		if (actorProfile?.role !== 'super_admin') {
			return fail(403, { error: 'Super admin access required' });
		}
		if (params.userId === locals.user.id) {
			return fail(400, { error: 'Cannot change your own role' });
		}

		const form = await request.formData();
		const newRole = form.get('role') === 'admin' ? 'admin' : 'user';

		await setUserRole(params.userId, newRole);

		await logAuditEvent(
			locals.user.id,
			newRole === 'admin' ? 'user.promote' : 'user.demote',
			'user',
			params.userId,
			{ newRole },
			getClientAddress()
		);

		return { success: true };
	}
};
