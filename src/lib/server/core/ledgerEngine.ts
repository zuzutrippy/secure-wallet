// src/lib/server/core/ledgerEngine.ts
import { db } from '$lib/server/db';
import {
	lockWalletForUpdate,
	appendLedgerEntry,
	updateWalletCache
} from '$lib/server/queries/ledgerQueries';
import {
	deletePendingHoldByTransactionId,
	sumPendingHolds,
	sumPendingHoldsInTx,
	insertPendingHoldInTx
} from '$lib/server/queries/pendingHoldQueries';
import { getWalletByUserIdAndToken } from '$lib/server/queries/walletQueries';
import { getCurrentPriceBySymbol } from '$lib/server/providers/binanceProvider';
import type { BalanceResult } from '$lib/types/balance';
import { devLog, devWarn } from '$lib/server/utils/logger';

// ============ Internal Helpers ============

/**
 * Resolve the USD value for a token amount using live Binance price.
 * Returns '0' if price is unavailable — portfolio degrades gracefully.
 */
async function resolveUSD(token: string, amount: number): Promise<string> {
	const price = await getCurrentPriceBySymbol(token);
	return price ? (amount * price).toFixed(2) : '0';
}

// ============ Core Operations ============

/**
 * DEBIT — remove funds from a wallet via atomic ledger entry.
 *
 * Used by: send, stake, withdraw, swap (outgoing side),
 *          admin approval of held debit-type transactions.
 *
 * Steps (all inside one db.transaction):
 *   1. Lock wallet row (prevents concurrent access)
 *   2. Check: does wallet have enough?
 *   3. Append negative ledger entry (immutable audit trail)
 *   4. Update cached balance on wallet
 *
 * Returns { success: true } or { success: false, error: '...' }
 */
export async function debit(
	userId: string,
	token: string,
	amount: string,
	transactionId: string
): Promise<BalanceResult> {
	return db.transaction(async (tx) => {
		const wallet = await lockWalletForUpdate(tx, userId, token);
		if (!wallet) return { success: false, error: 'wallet_not_found' as const };

		const currentBalance = parseFloat(wallet.amount);
		const debitAmount = parseFloat(amount);

		if (currentBalance < debitAmount) {
			devWarn('ledger', `debit INSUFFICIENT`, { token, currentBalance, debitAmount, transactionId });
			return { success: false, error: 'insufficient_balance' as const };
		}

		const newBalance = currentBalance - debitAmount;

		await appendLedgerEntry(tx, {
			userId,
			token,
			amount: (-debitAmount).toFixed(8),
			balanceAfter: newBalance.toFixed(8),
			transactionId,
			entryType: 'debit'
		});

		const usdStr = await resolveUSD(token, newBalance);
		await updateWalletCache(tx, wallet.id, newBalance.toFixed(8), usdStr);

		devLog('ledger', `debit — ${token} -${debitAmount.toFixed(8)} → balance: ${newBalance.toFixed(8)}`, { transactionId });
		return { success: true } as const;
	});
}

/**
 * CREDIT — add funds to a wallet via atomic ledger entry.
 *
 * Used by: receive, deposit approval, unstake approval,
 *          swap (incoming side), staking reward claims.
 */
export async function credit(
	userId: string,
	token: string,
	amount: string,
	transactionId: string
): Promise<BalanceResult> {
	return db.transaction(async (tx) => {
		const wallet = await lockWalletForUpdate(tx, userId, token);
		if (!wallet) return { success: false, error: 'wallet_not_found' as const };

		const currentBalance = parseFloat(wallet.amount);
		const creditAmount = parseFloat(amount);
		const newBalance = currentBalance + creditAmount;

		await appendLedgerEntry(tx, {
			userId,
			token,
			amount: creditAmount.toFixed(8),
			balanceAfter: newBalance.toFixed(8),
			transactionId,
			entryType: 'credit'
		});

		const usdStr = await resolveUSD(token, newBalance);
		await updateWalletCache(tx, wallet.id, newBalance.toFixed(8), usdStr);

		devLog('ledger', `credit — ${token} +${creditAmount.toFixed(8)} → balance: ${newBalance.toFixed(8)}`, { transactionId });
		return { success: true } as const;
	});
}

/**
 * TRANSFER — atomic debit from one wallet + credit to another.
 *
 * Used by: send (user to user), internal platform moves.
 *
 * Both wallets are locked in the same transaction — no partial state
 * is possible. If either side fails, the entire transaction rolls back.
 * No manual reversal needed.
 */
export async function transfer(
	fromUserId: string,
	toUserId: string,
	token: string,
	amount: string,
	transactionId: string
): Promise<BalanceResult> {
	return db.transaction(async (tx) => {
		// Lock both wallets — order doesn't matter within a single transaction
		const fromWallet = await lockWalletForUpdate(tx, fromUserId, token);
		if (!fromWallet) return { success: false, error: 'wallet_not_found' as const };

		const toWallet = await lockWalletForUpdate(tx, toUserId, token);
		if (!toWallet) return { success: false, error: 'wallet_not_found' as const };

		const transferAmount = parseFloat(amount);
		const fromBalance = parseFloat(fromWallet.amount);

		if (fromBalance < transferAmount) {
			return { success: false, error: 'insufficient_balance' as const };
		}

		const newFromBalance = fromBalance - transferAmount;
		const newToBalance = parseFloat(toWallet.amount) + transferAmount;

		// Append both ledger entries in the same transaction
		await appendLedgerEntry(tx, {
			userId: fromUserId,
			token,
			amount: (-transferAmount).toFixed(8),
			balanceAfter: newFromBalance.toFixed(8),
			transactionId,
			entryType: 'debit'
		});

		await appendLedgerEntry(tx, {
			userId: toUserId,
			token,
			amount: transferAmount.toFixed(8),
			balanceAfter: newToBalance.toFixed(8),
			transactionId,
			entryType: 'credit'
		});

		// Update both cached balances
		const fromUSD = await resolveUSD(token, newFromBalance);
		const toUSD = await resolveUSD(token, newToBalance);

		await updateWalletCache(tx, fromWallet.id, newFromBalance.toFixed(8), fromUSD);
		await updateWalletCache(tx, toWallet.id, newToBalance.toFixed(8), toUSD);

		return { success: true } as const;
	});
}

/**
 * REFUND — return funds from a rejected/cancelled transaction.
 *
 * Semantically a credit — exists as a named function for clarity.
 * Used by: admin rejection of send/stake/withdraw transactions
 *          (if manual correction is ever needed).
 */
export async function refund(
	userId: string,
	token: string,
	amount: string,
	transactionId: string
): Promise<BalanceResult> {
	return credit(userId, token, amount, transactionId);
}

// ============ Hold System — Reserve Funds Without Moving Them ============

/**
 * AVAILABLE BALANCE — settled balance minus all pending holds.
 *
 * Single source of truth for what a user can actually spend.
 * Read-only — no transaction needed.
 *
 * Used by: canAfford, wallet UI, dashboard UI.
 */
export async function getAvailableBalance(
	userId: string,
	token: string
): Promise<{ settled: number; pending: number; available: number } | null> {
	const wallet = await getWalletByUserIdAndToken(userId, token);
	if (!wallet) return null;

	const settled = parseFloat(wallet.amount);
	const pending = await sumPendingHolds(userId, token);

	return {
		settled,
		pending,
		available: settled - pending
	};
}

/**
 * CAN AFFORD — does the user's available balance cover this amount?
 *
 * Available = settled - pending holds. Prevents double-spend across
 * concurrent pending transactions. Read-only — no transaction needed.
 */
export async function canAfford(
	userId: string,
	token: string,
	amount: string
): Promise<BalanceResult> {
	const bal = await getAvailableBalance(userId, token);
	if (!bal) return { success: false, error: 'wallet_not_found' };

	if (bal.available < parseFloat(amount)) {
		return { success: false, error: 'insufficient_balance' };
	}

	return { success: true };
}

/**
 * CREATE HOLD — atomically reserve funds for a pending-review transaction.
 *
 * Locks the wallet row, rechecks available balance inside the lock,
 * then inserts the hold — all in one transaction. No window for a
 * concurrent request to create a conflicting hold.
 *
 * Does NOT move funds — wallet.amount stays the same.
 */
export async function createHold(
	userId: string,
	token: string,
	amount: string,
	transactionId: string
): Promise<BalanceResult> {
	return db.transaction(async (tx) => {
		const wallet = await lockWalletForUpdate(tx, userId, token);
		if (!wallet) return { success: false, error: 'wallet_not_found' as const };

		const settled = parseFloat(wallet.amount);
		const pendingTotal = await sumPendingHoldsInTx(tx, userId, token);
		const available = settled - pendingTotal;

		if (available < parseFloat(amount)) {
			devWarn('ledger', `createHold INSUFFICIENT`, { token, settled, pendingTotal, available, requested: amount, transactionId });
			return { success: false, error: 'insufficient_balance' as const };
		}

		await insertPendingHoldInTx(tx, { transactionId, userId, token, amount });
		devLog('ledger', `createHold — ${token} ${amount} held, available: ${available.toFixed(8)}`, { transactionId });

		return { success: true } as const;
	});
}

/**
 * RELEASE HOLD — remove the reservation when admin approves or rejects.
 *
 * Called on both approve (after debit) and reject (instead of refund).
 * Idempotent — safe to call when no hold exists.
 */
export async function releaseHold(transactionId: string): Promise<void> {
	devLog('ledger', `releaseHold`, { transactionId });
	await deletePendingHoldByTransactionId(transactionId);
}

/**
 * DEBIT OR HOLD — the single reusable step after every gate call.
 *
 * Checks affordability, then either debits immediately (if approved)
 * or creates a hold (if held for review). Services don't have to know
 * which path applies — the engine decides based on `approved`.
 */
export async function debitOrHold(
	userId: string,
	token: string,
	amount: string,
	transactionId: string,
	approved: boolean
): Promise<BalanceResult> {
	const check = await canAfford(userId, token, amount);
	if (!check.success) {
		devWarn('ledger', `debitOrHold CANNOT AFFORD — ${token} ${amount}`, { transactionId });
		return check;
	}
	if (approved) {
		devLog('ledger', `debitOrHold → DEBIT`, { token, amount, transactionId });
		return debit(userId, token, amount, transactionId);
	}
	devLog('ledger', `debitOrHold → HOLD`, { token, amount, transactionId });
	return createHold(userId, token, amount, transactionId);
}
