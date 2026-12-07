// src/lib/server/queries/ledgerQueries.ts
import { db } from '$lib/server/db';
import type { Transaction } from '$lib/server/db';
import { ledgerEntry, userWallet } from '$lib/server/db/schema';
import { and, eq, desc, sql } from 'drizzle-orm';
import type { LedgerEntryType } from '$lib/types/balance';

// ============ Transaction-Scoped (used inside db.transaction) ============

/**
 * Lock a wallet row for the duration of the calling transaction.
 * PostgreSQL holds the row-level lock until COMMIT or ROLLBACK,
 * blocking any concurrent transaction that tries to lock the same row.
 *
 * Returns the wallet id, current cached balance, and USD value.
 * Returns null if the wallet doesn't exist.
 *
 * Called by: ledgerEngine inside db.transaction()
 */
export async function lockWalletForUpdate(
	tx: Transaction,
	userId: string,
	token: string
) {
	const [wallet] = await tx
		.select({
			id: userWallet.id,
			amount: userWallet.amount,
			amountUSD: userWallet.amountUSD
		})
		.from(userWallet)
		.where(and(eq(userWallet.userId, userId), eq(userWallet.tokenSymbol, token)))
		.for('update');

	return wallet ?? null;
}

/**
 * Append an immutable ledger entry inside an existing transaction.
 * This is the core audit trail — every balance change creates one entry.
 *
 * Amount is signed: negative for debits, positive for credits.
 * balanceAfter enables integrity verification against the previous entry.
 *
 * Called by: ledgerEngine inside db.transaction()
 */
export async function appendLedgerEntry(
	tx: Transaction,
	data: {
		userId: string;
		token: string;
		amount: string;
		balanceAfter: string;
		transactionId: string;
		entryType: LedgerEntryType;
	}
) {
	await tx.insert(ledgerEntry).values({
		userId: data.userId,
		token: data.token,
		amount: data.amount,
		balanceAfter: data.balanceAfter,
		transactionId: data.transactionId,
		entryType: data.entryType
	});
}

/**
 * Update the cached balance on user_wallet inside an existing transaction.
 * This is the ONLY function that writes to user_wallet.amount/amountUSD.
 *
 * The wallet row is already locked by lockWalletForUpdate in the same tx.
 *
 * Called by: ledgerEngine inside db.transaction()
 */
export async function updateWalletCache(
	tx: Transaction,
	walletId: string,
	newAmount: string,
	newAmountUSD: string
) {
	await tx
		.update(userWallet)
		.set({
			amount: newAmount,
			amountUSD: newAmountUSD,
			updatedAt: new Date()
		})
		.where(eq(userWallet.id, walletId));
}

// ============ Read (standalone, used outside transactions) ============

/**
 * Ledger history for a user + token, newest first.
 * Used by: future wallet detail page to show balance changes.
 */
export async function getLedgerHistoryByUserAndToken(
	userId: string,
	token: string,
	limit = 50
) {
	return db
		.select({
			id: ledgerEntry.id,
			amount: ledgerEntry.amount,
			balanceAfter: ledgerEntry.balanceAfter,
			transactionId: ledgerEntry.transactionId,
			entryType: ledgerEntry.entryType,
			createdAt: ledgerEntry.createdAt
		})
		.from(ledgerEntry)
		.where(and(eq(ledgerEntry.userId, userId), eq(ledgerEntry.token, token)))
		.orderBy(desc(ledgerEntry.createdAt))
		.limit(limit);
}

/**
 * Get all ledger entries for a transaction.
 * Used by undo-approval to reverse each entry.
 */
export async function getLedgerEntriesByTransactionId(transactionId: string) {
	return db
		.select()
		.from(ledgerEntry)
		.where(eq(ledgerEntry.transactionId, transactionId))
		.orderBy(ledgerEntry.createdAt);
}

/**
 * Rebuild a wallet's cached balance from ledger entries.
 * Should match user_wallet.amount exactly — if it doesn't,
 * the cached balance has drifted and needs correction.
 *
 * Used by: admin diagnostics, integrity checks, future reconciliation.
 */
export async function sumLedgerBalance(userId: string, token: string): Promise<string> {
	const [{ total }] = await db
		.select({
			total: sql<string>`coalesce(sum(${ledgerEntry.amount}), 0)::text`
		})
		.from(ledgerEntry)
		.where(and(eq(ledgerEntry.userId, userId), eq(ledgerEntry.token, token)));
	return total;
}
