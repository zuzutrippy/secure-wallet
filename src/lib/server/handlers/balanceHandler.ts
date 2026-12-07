// src/lib/server/handlers/balanceHandler.ts
import { on } from '$lib/server/core/domainEvents';
import { debit, credit, releaseHold } from '$lib/server/core/ledgerEngine';
import type { TransactionType } from '$lib/types/transaction';
import type { TransactionApprovedEvent, TransactionRejectedEvent } from '$lib/types/events';
import { devLog } from '$lib/server/utils/logger';

const DEBIT_ON_APPROVE: TransactionType[] = ['send', 'swap', 'stake', 'withdrawal'];
const CREDIT_ON_APPROVE: TransactionType[] = ['deposit', 'receive', 'unstake'];

// ============ Approve ============

/**
 * CRITICAL handler — can throw to abort the approval.
 *
 * Executes balance operations for held transactions:
 *   Debit types: debit + releaseHold
 *   Credit types: credit
 *   Swap: debit FROM + credit TO (with rollback on failure)
 *
 * Auto-approved transactions (wasHeld: false) are skipped —
 * their balance ops already ran at creation time.
 */
on<TransactionApprovedEvent>('transaction.approved', async (event) => {
	const { txId, userId, txType, token, amount, fee, wasHeld, tokenTo, amountTo } = event.payload;

	if (!wasHeld) {
		devLog('handler:balance', `skip — auto-approved at creation`);
		return;
	}

	devLog('handler:balance', `${txType} — debit ${token} ${amount}`);

	if (DEBIT_ON_APPROVE.includes(txType)) {
		const feeNative = parseFloat(fee ?? '0');
		const totalDebit = (parseFloat(amount) + feeNative).toFixed(8);
		const result = await debit(userId, token, totalDebit, txId);
		if (!result.success) {
			throw new Error(`Insufficient ${token} balance`);
		}
		await releaseHold(txId);
	}

	if (CREDIT_ON_APPROVE.includes(txType)) {
		await credit(userId, token, amount, txId);
	}

	if (txType === 'swap' && tokenTo && amountTo) {
		const swapCredit = await credit(userId, tokenTo, amountTo, txId);
		if (!swapCredit.success) {
			const feeNative = parseFloat(fee ?? '0');
			const totalDebit = (parseFloat(amount) + feeNative).toFixed(8);
			await credit(userId, token, totalDebit, txId);
			throw new Error(`${tokenTo} wallet not found`);
		}
	}
});

// ============ Reject ============

on<TransactionRejectedEvent>('transaction.rejected', async (event) => {
	if (!event.payload.wasHeld) return;
	await releaseHold(event.payload.txId);
});
