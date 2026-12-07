// src/lib/server/queries/withdrawalQueries.ts
import { db } from '$lib/server/db';
import { withdrawalRequest, transaction } from '$lib/server/db/schema';
import { desc, eq, inArray, sql } from 'drizzle-orm';

type BankStatus = 'pending' | 'approved' | 'rejected';

// ============ Read ============

export async function getWithdrawalsByUserId(userId: string) {
	return db
		.select()
		.from(withdrawalRequest)
		.where(eq(withdrawalRequest.userId, userId))
		.orderBy(desc(withdrawalRequest.createdAt));
}

export async function getPendingWithdrawalCount(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(withdrawalRequest)
		.where(inArray(withdrawalRequest.status, ['pending']));
	return total;
}

// ============ Write ============

export async function createWithdrawalRequest(data: {
	userId: string;
	transactionId: string;
	bankName: string;
	accountName: string;
	iban: string;
	accountNumber: string;
	amount: string;
	currency: string;
}) {
	const [row] = await db
		.insert(withdrawalRequest)
		.values({
			userId: data.userId,
			transactionId: data.transactionId,
			bankName: data.bankName,
			accountName: data.accountName,
			iban: data.iban,
			accountNumber: data.accountNumber,
			amount: data.amount,
			currency: data.currency,
			status: 'pending'
		})
		.returning();
	return row;
}

// ============ FK-Based Status Helpers ============

/**
 * Gate helper — returns the status of the withdrawal's parent transaction.
 */
export async function getWithdrawalTransactionStatus(
	withdrawalId: string
): Promise<string | null> {
	const [row] = await db
		.select({ txStatus: transaction.status })
		.from(withdrawalRequest)
		.innerJoin(transaction, eq(transaction.id, withdrawalRequest.transactionId))
		.where(eq(withdrawalRequest.id, withdrawalId))
		.limit(1);
	return row?.txStatus ?? null;
}

export async function isWithdrawalTransactionPending(withdrawalId: string): Promise<boolean> {
	const status = await getWithdrawalTransactionStatus(withdrawalId);
	return status === 'pending-review' || status === 'pending';
}

/**
 * Updates a withdrawal request by its parent transaction ID.
 * Called when admin approves/rejects the parent withdrawal transaction.
 */
export async function updateWithdrawalByTransactionId(
	transactionId: string,
	status: BankStatus
) {
	await db
		.update(withdrawalRequest)
		.set({ status })
		.where(eq(withdrawalRequest.transactionId, transactionId));
}
