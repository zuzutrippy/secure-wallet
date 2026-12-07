// src/lib/server/queries/pendingHoldQueries.ts
import { db } from '$lib/server/db';
import type { Transaction } from '$lib/server/db';
import { pendingHold } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';

// ============ Read ============

/**
 * Total held amount for a user + token. Used by the balance engine to
 * compute available balance.
 */
export async function sumPendingHolds(userId: string, token: string): Promise<number> {
	const [{ total }] = await db
		.select({
			total: sql<string>`coalesce(sum(${pendingHold.amount}), 0)::text`
		})
		.from(pendingHold)
		.where(and(eq(pendingHold.userId, userId), eq(pendingHold.token, token)));
	return parseFloat(total);
}

/**
 * All pending holds for a user, grouped by token. Used by wallet/dashboard
 * UI to surface per-token pending amounts.
 */
export async function getPendingHoldsByUserId(userId: string) {
	return db
		.select({
			token: pendingHold.token,
			totalAmount: sql<string>`coalesce(sum(${pendingHold.amount}), 0)::text`
		})
		.from(pendingHold)
		.where(eq(pendingHold.userId, userId))
		.groupBy(pendingHold.token);
}

// ============ Write ============

/**
 * Reserves funds for a pending-review transaction.
 * Called by ledgerEngine.createHold — services don't call this directly.
 */
export async function insertPendingHold(data: {
	transactionId: string;
	userId: string;
	token: string;
	amount: string;
}) {
	await db.insert(pendingHold).values({
		transactionId: data.transactionId,
		userId: data.userId,
		token: data.token,
		amount: data.amount
	});
}

/**
 * Releases the reservation when admin approves or rejects.
 * Called by ledgerEngine.releaseHold — services don't call this directly.
 * Idempotent: deleting zero rows is fine.
 */
export async function deletePendingHoldByTransactionId(transactionId: string) {
	await db.delete(pendingHold).where(eq(pendingHold.transactionId, transactionId));
}

// ============ Transaction-Scoped (used inside db.transaction) ============

/**
 * Total held amount inside an existing transaction.
 * Used by ledgerEngine.createHold to check available balance
 * atomically — the wallet row is locked in the same transaction.
 */
export async function sumPendingHoldsInTx(
	tx: Transaction,
	userId: string,
	token: string
): Promise<number> {
	const [{ total }] = await tx
		.select({
			total: sql<string>`coalesce(sum(${pendingHold.amount}), 0)::text`
		})
		.from(pendingHold)
		.where(and(eq(pendingHold.userId, userId), eq(pendingHold.token, token)));
	return parseFloat(total);
}

/**
 * Insert a pending hold inside an existing transaction.
 * Used by ledgerEngine.createHold — the lock + check + insert
 * all happen in one atomic transaction.
 */
export async function insertPendingHoldInTx(
	tx: Transaction,
	data: {
		transactionId: string;
		userId: string;
		token: string;
		amount: string;
	}
) {
	await tx.insert(pendingHold).values({
		transactionId: data.transactionId,
		userId: data.userId,
		token: data.token,
		amount: data.amount
	});
}
