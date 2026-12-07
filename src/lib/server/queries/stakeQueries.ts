// src/lib/server/queries/stakeQueries.ts
import { db } from '$lib/server/db';
import { stakePosition, stakeOption, supportedToken, transaction } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import type { StakeStatus } from '$lib/types/stake';

// ============ Read ============

export async function getStakePositionsByUserIdWithToken(userId: string) {
	return db
		.select({
			id: stakePosition.id,
			transactionId: stakePosition.transactionId,
			token: stakePosition.token,
			amount: stakePosition.amount,
			amountUSD: stakePosition.amountUSD,
			apy: stakePosition.apy,
			rewardsEarned: stakePosition.rewardsEarned,
			rewardsUSD: stakePosition.rewardsUSD,
			stakedSince: stakePosition.stakedSince,
			lockPeriod: stakePosition.lockPeriod,
			status: stakePosition.status,
			color: supportedToken.color,
			icon: supportedToken.icon,
			name: supportedToken.name
		})
		.from(stakePosition)
		.leftJoin(supportedToken, eq(supportedToken.symbol, stakePosition.token))
		.where(eq(stakePosition.userId, userId));
}

export async function getAllStakeOptionsWithToken() {
	return db
		.select({
			id: stakeOption.id,
			token: stakeOption.token,
			apy: stakeOption.apy,
			grossAPY: stakeOption.grossAPY,
			commission: stakeOption.commission,
			minStake: stakeOption.minStake,
			lockPeriod: stakeOption.lockPeriod,
			available: stakeOption.available,
			color: supportedToken.color,
			icon: supportedToken.icon,
			name: supportedToken.name
		})
		.from(stakeOption)
		.leftJoin(supportedToken, eq(supportedToken.symbol, stakeOption.token));
}

export async function getStakeOptionByToken(token: string) {
	const [opt] = await db
		.select()
		.from(stakeOption)
		.where(eq(stakeOption.token, token))
		.limit(1);
	return opt ?? null;
}

export async function getStakePositionById(positionId: string, userId: string) {
	const [pos] = await db
		.select()
		.from(stakePosition)
		.where(and(eq(stakePosition.id, positionId), eq(stakePosition.userId, userId)))
		.limit(1);
	return pos ?? null;
}

export async function getTotalStakedUSDByUserId(userId: string): Promise<number> {
	const [{ staked }] = await db
		.select({ staked: sql<string>`COALESCE(SUM(amount_usd)::text, '0')` })
		.from(stakePosition)
		.where(and(eq(stakePosition.userId, userId), eq(stakePosition.status, 'active')));
	return Number(staked ?? 0);
}

export async function getTotalStakedAmountUSD(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<string>`coalesce(sum(${stakePosition.amountUSD}), 0)::text` })
		.from(stakePosition)
		.where(eq(stakePosition.status, 'active'));
	return Number(total);
}

// ============ Admin Stake Options ============

export async function getAllStakeOptions() {
	return db.select().from(stakeOption).orderBy(stakeOption.token);
}

export async function getStakeOptionById(id: string) {
	const [opt] = await db
		.select()
		.from(stakeOption)
		.where(eq(stakeOption.id, id))
		.limit(1);
	return opt ?? null;
}

export async function createStakeOption(data: {
	token: string;
	apy: string;
	grossAPY?: string | null;
	commission: string;
	minStake: string;
	lockPeriod: string;
	available: boolean;
}) {
	const [row] = await db
		.insert(stakeOption)
		.values(data)
		.returning({ id: stakeOption.id });
	return row;
}

export async function updateStakeOption(
	id: string,
	data: {
		apy?: string;
		grossAPY?: string | null;
		commission?: string;
		minStake?: string;
		lockPeriod?: string;
		available?: boolean;
	}
) {
	await db
		.update(stakeOption)
		.set({ ...data, updatedAt: new Date() })
		.where(eq(stakeOption.id, id));
}

export async function deleteStakeOption(id: string) {
	await db.delete(stakeOption).where(eq(stakeOption.id, id));
}

export async function getTotalStakedByToken() {
	return db
		.select({
			token: stakePosition.token,
			totalAmount: sql<string>`coalesce(sum(${stakePosition.amount}), 0)::text`,
			totalUSD: sql<string>`coalesce(sum(${stakePosition.amountUSD}), 0)::text`,
			positionCount: sql<number>`count(*)::int`
		})
		.from(stakePosition)
		.where(eq(stakePosition.status, 'active'))
		.groupBy(stakePosition.token);
}

// ============ Write ============

export async function createStakePosition(data: {
	userId: string;
	transactionId: string;
	token: string;
	amount: string;
	amountUSD: string;
	apy: string;
	lockPeriod: string;
	status?: StakeStatus;
}) {
	const [row] = await db
		.insert(stakePosition)
		.values({
			userId: data.userId,
			transactionId: data.transactionId,
			token: data.token,
			amount: data.amount,
			amountUSD: data.amountUSD,
			apy: data.apy,
			lockPeriod: data.lockPeriod,
			status: data.status ?? 'active'
		})
		.returning({ id: stakePosition.id });
	return row;
}

// ============ FK-Based Status Helpers ============

/**
 * Activates a stake position by its parent transaction ID.
 * Called when admin approves a stake transaction — direct FK lookup,
 * no ambiguity from matching by userId+token+amount.
 */
export async function activateStakeByTransactionId(transactionId: string) {
	await db
		.update(stakePosition)
		.set({ status: 'active', stakedSince: new Date(), updatedAt: new Date() })
		.where(
			and(
				eq(stakePosition.transactionId, transactionId),
				eq(stakePosition.status, 'pending')
			)
		);
}

/**
 * Removes a stake position by its parent transaction ID.
 * Called when admin rejects a stake transaction.
 * No refund needed under the deferred debit model — nothing was debited.
 */
export async function removeStakeByTransactionId(transactionId: string) {
	await db.delete(stakePosition).where(eq(stakePosition.transactionId, transactionId));
}

/**
 * Gate helper — returns the status of the position's parent transaction.
 * Use this before allowing claim/unstake actions to verify approval.
 */
export async function getStakeTransactionStatus(positionId: string): Promise<string | null> {
	const [row] = await db
		.select({ txStatus: transaction.status })
		.from(stakePosition)
		.innerJoin(transaction, eq(transaction.id, stakePosition.transactionId))
		.where(eq(stakePosition.id, positionId))
		.limit(1);
	return row?.txStatus ?? null;
}

export async function isStakeTransactionPending(positionId: string): Promise<boolean> {
	const status = await getStakeTransactionStatus(positionId);
	return status === 'pending-review' || status === 'pending';
}

export async function markStakePositionUnstaking(positionId: string, userId: string) {
	const rows = await db
		.update(stakePosition)
		.set({ status: 'unstaking', updatedAt: new Date() })
		.where(and(eq(stakePosition.id, positionId), eq(stakePosition.userId, userId)))
		.returning({
			id: stakePosition.id,
			token: stakePosition.token,
			amount: stakePosition.amount,
			amountUSD: stakePosition.amountUSD
		});
	return rows[0] ?? null;
}

export async function updateStakePositionStatus(positionId: string, status: StakeStatus) {
	await db
		.update(stakePosition)
		.set({ status, updatedAt: new Date() })
		.where(eq(stakePosition.id, positionId));
}

export async function updateStakePositionRewards(
	positionId: string,
	rewardsEarned: string,
	rewardsUSD: string
) {
	await db
		.update(stakePosition)
		.set({ rewardsEarned, rewardsUSD, updatedAt: new Date() })
		.where(eq(stakePosition.id, positionId));
}
