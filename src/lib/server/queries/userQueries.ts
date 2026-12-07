// src/lib/server/queries/userQueries.ts
import { db } from '$lib/server/db';
import { account, user, userProfile, userSettings, walletAddress } from '$lib/server/db/schema';
import { and, asc, desc, eq, gte, ilike, inArray, or, sql } from 'drizzle-orm';
import type { AnyColumn, SQL } from 'drizzle-orm';
import type { UserRole, UserStatus } from '$lib/types/user';
import type { TableFetchOpts } from '$lib/tables/types';

// ============ Read ============

export async function getUserProfileByUserId(userId: string) {
	const [profile] = await db
		.select()
		.from(userProfile)
		.where(eq(userProfile.userId, userId))
		.limit(1);
	return profile ?? null;
}

export async function getUserSecurityByUserId(userId: string) {
	const [profile] = await db
		.select({
			twoFactorEnabled: userProfile.twoFactorEnabled,
			recoveryConfigured: userProfile.recoveryConfigured,
			lastLogin: userProfile.lastLogin
		})
		.from(userProfile)
		.where(eq(userProfile.userId, userId))
		.limit(1);
	return profile ?? null;
}

export async function getTwoFactorStatus(userId: string): Promise<boolean> {
	const rows = await db
		.select({ twoFactorEnabled: user.twoFactorEnabled })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);
	return rows[0]?.twoFactorEnabled ?? false;
}

export async function getLinkedProviders(userId: string): Promise<string[]> {
	const rows = await db
		.select({ provider: account.providerId })
		.from(account)
		.where(eq(account.userId, userId));
	return rows.map((r) => r.provider);
}

export async function getLinkedWalletAddresses(userId: string): Promise<string[]> {
	const rows = await db
		.select({ address: walletAddress.address })
		.from(walletAddress)
		.where(eq(walletAddress.userId, userId));
	return rows.map((r) => r.address);
}

export async function setBuyCryptoEnabled(userId: string, enabled: boolean): Promise<void> {
	await db
		.update(userProfile)
		.set({ buyCryptoEnabled: enabled, updatedAt: new Date() })
		.where(eq(userProfile.userId, userId));
}

export async function setUserRole(userId: string, role: UserRole): Promise<void> {
	await db
		.update(userProfile)
		.set({ role, updatedAt: new Date() })
		.where(eq(userProfile.userId, userId));
}

export async function getUserWithdrawalLimits(userId: string) {
	const [profile] = await db
		.select({
			dailyLimit: userProfile.dailyWithdrawalLimit,
			monthlyLimit: userProfile.monthlyWithdrawalLimit,
			dailyUsed: userProfile.dailyWithdrawalUsed,
			monthlyUsed: userProfile.monthlyWithdrawalUsed
		})
		.from(userProfile)
		.where(eq(userProfile.userId, userId))
		.limit(1);
	return profile ?? null;
}

export async function getUserMemberSince(userId: string): Promise<Date | null> {
	const [row] = await db
		.select({ memberSince: userProfile.memberSince })
		.from(userProfile)
		.where(eq(userProfile.userId, userId))
		.limit(1);
	return row?.memberSince ?? null;
}

export async function getUserRoleByUserId(userId: string): Promise<UserRole | null> {
	const [row] = await db
		.select({ role: userProfile.role })
		.from(userProfile)
		.where(eq(userProfile.userId, userId))
		.limit(1);
	return row?.role ?? null;
}

export async function getUserNameById(userId: string): Promise<string | null> {
	const [row] = await db
		.select({ name: user.name })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);
	return row?.name ?? null;
}

export async function getUserIdByEmail(email: string): Promise<string | null> {
	const [row] = await db
		.select({ id: user.id })
		.from(user)
		.where(eq(user.email, email))
		.limit(1);
	return row?.id ?? null;
}

export async function getUserEmailById(userId: string): Promise<string | null> {
	const rows = await db
		.select({ email: user.email })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);
	return rows[0]?.email ?? null;
}

export async function getUserEmailWithSettings(userId: string) {
	const [row] = await db
		.select({
			email: user.email,
			name: user.name,
			emailNotifications: userSettings.emailNotifications
		})
		.from(user)
		.leftJoin(userSettings, eq(userSettings.userId, user.id))
		.where(eq(user.id, userId))
		.limit(1);
	return row ?? null;
}

export async function getAdminEmailAddresses() {
	const admins = await db
		.select({ email: user.email, enabled: userSettings.emailNotifications })
		.from(userProfile)
		.innerJoin(user, eq(user.id, userProfile.userId))
		.leftJoin(userSettings, eq(userSettings.userId, userProfile.userId))
		.where(inArray(userProfile.role, ['admin', 'super_admin']));
	return admins.filter((a) => a.enabled !== false).map((a) => a.email);
}

export async function getAllUsersForSelect() {
	return db
		.select({ id: user.id, name: user.name, email: user.email })
		.from(user)
		.orderBy(asc(user.name));
}

export async function getAllUsersWithDetails() {
	return db
		.select({
			id: user.id,
			name: user.name,
			email: user.email,
			avatar: userProfile.avatar,
			country: userProfile.country,
			role: userProfile.role,
			status: userProfile.status,
			memberSince: userProfile.memberSince,
			lastLogin: userProfile.lastLogin,
			buyCryptoEnabled: userProfile.buyCryptoEnabled
		})
		.from(user)
		.leftJoin(userProfile, eq(userProfile.userId, user.id));
}

export async function getPendingUsers() {
	return db
		.select({
			id: user.id,
			name: user.name,
			email: user.email,
			createdAt: user.createdAt
		})
		.from(user)
		.innerJoin(userProfile, eq(user.id, userProfile.userId))
		.where(eq(userProfile.status, 'pending'))
		.orderBy(sql`${user.createdAt} DESC`);
}

export async function countUserProfiles(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(userProfile);
	return total;
}

export async function countNewUserProfilesSince(date: Date): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(userProfile)
		.where(gte(userProfile.memberSince, date));
	return total;
}

export async function countActiveUserProfilesSince(date: Date): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(userProfile)
		.where(and(sql`${userProfile.lastLogin} IS NOT NULL`, gte(userProfile.lastLogin, date)));
	return total;
}

export async function getSignupSeries(): Promise<Array<{ day: string; count: number }>> {
	const rows = await db.execute<{ day: string; count: number }>(sql`
    SELECT to_char(d::date, 'Dy') as day, COALESCE(c.count, 0)::int as count
    FROM generate_series(current_date - interval '6 days', current_date, interval '1 day') d
    LEFT JOIN (
      SELECT date_trunc('day', member_since)::date as day, count(*)
      FROM user_profile
      WHERE member_since >= current_date - interval '6 days'
      GROUP BY 1
    ) c ON c.day = d::date
    ORDER BY d
  `);
	return (rows as unknown as Array<{ day: string; count: number }>).map((r) => ({
		day: String(r.day).trim(),
		count: Number(r.count)
	}));
}

// ============ Admin User Read (paginated) ============

export interface AdminUserFilters {
	searchText?: string | null;
	status?: string | null;
	kycTier?: number | null;
}

const ADMIN_USER_SORT_COLUMNS: Record<string, AnyColumn> = {
	name: user.name,
	status: userProfile.status,
	joined: userProfile.memberSince
};

function buildAdminUserFilterConditions(filters: AdminUserFilters): (SQL | undefined)[] {
	const conditions: (SQL | undefined)[] = [];
	if (filters.status && filters.status !== 'all') {
		conditions.push(eq(userProfile.status, filters.status as UserStatus));
	}
	if (filters.searchText) {
		const like = `%${filters.searchText}%`;
		const orClause = or(ilike(user.name, like), ilike(user.email, like));
		if (orClause) conditions.push(orClause);
	}
	return conditions;
}

export async function getAdminUsersFiltered(filters: AdminUserFilters, opts: TableFetchOpts) {
	const conditions = buildAdminUserFilterConditions(filters);
	const col = ADMIN_USER_SORT_COLUMNS[opts.sortBy] ?? ADMIN_USER_SORT_COLUMNS.name;
	const orderFn = opts.sortDir === 'asc' ? asc : desc;
	return db
		.select({
			id: user.id,
			name: user.name,
			email: user.email,
			avatar: userProfile.avatar,
			country: userProfile.country,
			role: userProfile.role,
			status: userProfile.status,
			memberSince: userProfile.memberSince,
			lastLogin: userProfile.lastLogin,
			buyCryptoEnabled: userProfile.buyCryptoEnabled
		})
		.from(user)
		.leftJoin(userProfile, eq(userProfile.userId, user.id))
		.where(conditions.length > 0 ? and(...conditions) : undefined)
		.orderBy(orderFn(col))
		.limit(opts.limit)
		.offset(opts.offset);
}

export async function countAdminUsersFiltered(filters: AdminUserFilters): Promise<number> {
	const conditions = buildAdminUserFilterConditions(filters);
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(user)
		.leftJoin(userProfile, eq(userProfile.userId, user.id))
		.where(conditions.length > 0 ? and(...conditions) : undefined);
	return total;
}

export async function getAdminUserSummary() {
	const [summary] = await db
		.select({
			total: sql<number>`count(*)::int`,
			active: sql<number>`count(*) filter (where ${userProfile.status} = 'active')::int`,
			pending: sql<number>`count(*) filter (where ${userProfile.status} = 'pending')::int`,
			suspended: sql<number>`count(*) filter (where ${userProfile.status} in ('suspended', 'banned'))::int`
		})
		.from(userProfile);
	return summary;
}

// ============ Write ============

export async function createUserProfile(data: {
	userId: string;
	role?: UserRole;
	status?: UserStatus;
	avatar: string;
}) {
	await db.insert(userProfile).values({
		userId: data.userId,
		role: data.role ?? 'user',
		status: data.status ?? 'active',
		avatar: data.avatar
	});
}

export async function updateUserName(userId: string, name: string) {
	await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId));
}

export async function updateUserProfile(
	userId: string,
	data: { avatar?: string; country?: string | null }
) {
	await db
		.update(userProfile)
		.set({ ...data, updatedAt: new Date() })
		.where(eq(userProfile.userId, userId));
}

export async function updateUserTwoFactor(userId: string, enabled: boolean) {
	await db
		.update(userProfile)
		.set({ twoFactorEnabled: enabled, updatedAt: new Date() })
		.where(eq(userProfile.userId, userId));
}

export async function updateUserStatus(userId: string, status: UserStatus) {
	await db
		.update(userProfile)
		.set({ status, updatedAt: new Date() })
		.where(eq(userProfile.userId, userId));
}

export async function incrementUserWithdrawalUsage(userId: string, amountUSD: number) {
	await db
		.update(userProfile)
		.set({
			dailyWithdrawalUsed: sql`${userProfile.dailyWithdrawalUsed} + ${amountUSD}`,
			monthlyWithdrawalUsed: sql`${userProfile.monthlyWithdrawalUsed} + ${amountUSD}`,
			updatedAt: new Date()
		})
		.where(eq(userProfile.userId, userId));
}
