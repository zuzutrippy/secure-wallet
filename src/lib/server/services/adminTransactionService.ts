// src/lib/server/services/adminTransactionService.ts
import '$lib/server/handlers';
import {
	getFullTransactionById,
	getTransactionCoreById,
	updateTransactionFields,
	updateTransactionStatus,
	type UpdateTransactionFieldsData
} from '$lib/server/queries/transactionQueries';
import { getLedgerEntriesByTransactionId } from '$lib/server/queries/ledgerQueries';
import { credit, debit } from '$lib/server/core/ledgerEngine';
import { logAuditEvent } from '$lib/server/services/auditService';
import { emit } from '$lib/server/core/domainEvents';
import { devLog, devWarn } from '$lib/server/utils/logger';
import { getStatusLabel } from '$lib/utils/status';
import type { AdminTxResult } from '$lib/types/admin';
import type { TransactionStatus, TransactionType } from '$lib/types/transaction';

const EDITABLE_STATUSES: TransactionStatus[] = ['pending-review', 'pending'];
const FINALIZED_STATUSES: TransactionStatus[] = ['approved', 'confirmed'];
const APPROVAL_GRACE_MINUTES = 5;

// ============ Internal — Status Change + Emit ============

/**
 * Core admin status change. Validates, updates status, emits event.
 * Handlers do the rest (balance, domain, audit, email).
 *
 * If the balance handler throws (debit failed), the status reverts
 * to pending-review and the error is returned to the admin.
 */
async function applyAdminStatus(
	txId: string,
	status: 'approved' | 'rejected' | 'flagged',
	adminId: string,
	reason: string | null,
	ipAddress: string | null
): Promise<AdminTxResult> {
	const tx = await getTransactionCoreById(txId);
	if (!tx) return { error: 'Transaction not found' };
	devLog('admin', `applyAdminStatus`, { txId, status, currentStatus: tx.status, type: tx.type, token: tx.token, amount: tx.amount });

	if (['approved', 'confirmed', 'rejected'].includes(tx.status)) {
		return { error: 'Transaction has already been finalized' };
	}

	const extra: Record<string, unknown> = {};
	if (status === 'approved') {
		extra.approvedBy = adminId;
		extra.approvedAt = new Date();
	}
	if (status === 'rejected') extra.rejectedReason = reason;
	if (status === 'flagged' && reason) extra.flagReason = reason;

	await updateTransactionStatus(txId, status, extra);

	let tokenTo: string | null = null;
	let amountTo: string | null = null;
	if (status === 'approved' && tx.type === 'swap') {
		const fullTx = await getFullTransactionById(txId);
		tokenTo = fullTx?.tokenTo ?? null;
		amountTo = fullTx?.amountTo ?? null;
	}

	try {
		if (status === 'approved') {
			await emit({
				type: 'transaction.approved',
				payload: {
					txId,
					userId: tx.userId,
					txType: tx.type,
					token: tx.token,
					amount: tx.amount,
					fee: tx.fee ?? '0',
					tokenTo,
					amountTo,
					wasHeld: tx.status === 'pending-review',
					adminId,
					reason,
					ipAddress
				}
			});
		} else if (status === 'rejected') {
			await emit({
				type: 'transaction.rejected',
				payload: {
					txId,
					userId: tx.userId,
					txType: tx.type,
					token: tx.token,
					amount: tx.amount,
					wasHeld: tx.status === 'pending-review',
					adminId,
					reason,
					ipAddress
				}
			});
		} else if (status === 'flagged') {
			await emit({
				type: 'transaction.flagged',
				payload: {
					txId,
					userId: tx.userId,
					txType: tx.type,
					adminId,
					reason,
					ipAddress
				}
			});
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Balance operation failed';
		devWarn('admin', `applyAdminStatus REVERTED — handler threw`, { txId, status, error: message });
		await updateTransactionStatus(txId, 'pending-review', {});
		return { error: `Cannot ${status}: ${message}` };
	}

	return {};
}

// ============ Public API ============

export async function approveTransaction(
	txId: string,
	adminId: string,
	ipAddress: string | null
): Promise<AdminTxResult> {
	return applyAdminStatus(txId, 'approved', adminId, null, ipAddress);
}

export async function rejectTransaction(
	txId: string,
	reason: string,
	adminId: string,
	ipAddress: string | null
): Promise<AdminTxResult> {
	return applyAdminStatus(txId, 'rejected', adminId, reason, ipAddress);
}

export async function flagTransaction(
	txId: string,
	reason: string,
	adminId: string,
	ipAddress: string | null
): Promise<AdminTxResult> {
	return applyAdminStatus(txId, 'flagged', adminId, reason, ipAddress);
}

/**
 * Undo a recent approval within the grace period.
 * Creates reversing ledger entries and sets status back to pending-review.
 * Does NOT use the event bus — this is an admin correction, not a domain flow.
 */
export async function undoTransactionApproval(
	txId: string,
	adminId: string,
	ipAddress: string | null
): Promise<AdminTxResult> {
	const tx = await getFullTransactionById(txId);
	if (!tx) return { error: 'Transaction not found' };

	if (tx.status !== 'approved') {
		return { error: 'Only approved transactions can be undone' };
	}

	if (!tx.approvedAt) {
		return { error: 'Transaction has no approval timestamp' };
	}

	const elapsed = Date.now() - new Date(tx.approvedAt).getTime();
	if (elapsed > APPROVAL_GRACE_MINUTES * 60_000) {
		return { error: `Grace period expired (${APPROVAL_GRACE_MINUTES} minutes)` };
	}

	// 1. Reverse all ledger entries for this transaction
	const entries = await getLedgerEntriesByTransactionId(txId);

	for (const entry of entries) {
		const amount = Math.abs(parseFloat(entry.amount)).toFixed(8);
		if (parseFloat(entry.amount) < 0) {
			// Was a debit → refund (credit back)
			const result = await credit(entry.userId, entry.token, amount, txId);
			if (!result.success) {
				return { error: `Failed to reverse debit on ${entry.token}: ${result.error}` };
			}
		} else {
			// Was a credit → reverse (debit back)
			const result = await debit(entry.userId, entry.token, amount, txId);
			if (!result.success) {
				return { error: `Failed to reverse credit on ${entry.token}: ${result.error}` };
			}
		}
	}

	// 2. Reset transaction status + clear approval fields
	await updateTransactionFields(txId, {
		status: 'pending-review',
		approvedBy: null,
		approvedAt: null
	});

	// 3. Audit log
	await logAuditEvent(
		adminId,
		'transaction.approval_undone',
		'transaction',
		txId,
		{ originalEntries: entries.length, elapsed: Math.round(elapsed / 1000) },
		ipAddress
	);

	devLog('admin', `undoTransactionApproval — reversed ${entries.length} ledger entries`, { txId });
	return {};
}

// ============ Admin Edit ============

export interface UpdateTransactionAsAdminInput {
	txId: string;
	adminId: string;
	ipAddress: string | null;
	data: UpdateTransactionFieldsData;
}

/**
 * Admin edit of a pending-review/pending/flagged transaction.
 * Blocks edits on finalized transactions. If the status changes,
 * emits the corresponding event — handlers take it from there.
 */
export async function updateTransactionAsAdmin(
	input: UpdateTransactionAsAdminInput
): Promise<AdminTxResult> {
	const tx = await getFullTransactionById(input.txId);
	if (!tx) return { error: 'Transaction not found' };
	devLog('admin', `updateTransactionAsAdmin`, { txId: input.txId, currentStatus: tx.status, newStatus: input.data.status ?? 'unchanged' });
	if (!EDITABLE_STATUSES.includes(tx.status)) {
		return { error: 'This transaction has been finalized and cannot be edited' };
	}

	const nextStatus: TransactionStatus = input.data.status ?? tx.status;
	const statusChanged = nextStatus !== tx.status;

	const patch: UpdateTransactionFieldsData = { ...input.data };
	if (statusChanged && FINALIZED_STATUSES.includes(nextStatus)) {
		patch.approvedBy = input.adminId;
		patch.approvedAt = new Date();
	}

	await updateTransactionFields(input.txId, patch);

	if (statusChanged) {
		const reason = input.data.rejectedReason ?? input.data.flagReason ?? null;

		try {
			if (nextStatus === 'approved') {
				await emit({
					type: 'transaction.approved',
					payload: {
						txId: input.txId,
						userId: tx.userId,
						txType: tx.type as TransactionType,
						token: tx.token,
						amount: tx.amount,
						fee: tx.fee ?? '0',
						tokenTo: tx.tokenTo ?? null,
						amountTo: tx.amountTo ?? null,
						wasHeld: tx.status === 'pending-review',
						adminId: input.adminId,
						reason,
						ipAddress: input.ipAddress
					}
				});
			} else if (nextStatus === 'rejected') {
				await emit({
					type: 'transaction.rejected',
					payload: {
						txId: input.txId,
						userId: tx.userId,
						txType: tx.type as TransactionType,
						token: tx.token,
						amount: tx.amount,
						wasHeld: tx.status === 'pending-review',
						adminId: input.adminId,
						reason,
						ipAddress: input.ipAddress
					}
				});
			} else if (nextStatus === 'flagged') {
				await emit({
					type: 'transaction.flagged',
					payload: {
						txId: input.txId,
						userId: tx.userId,
						txType: tx.type as TransactionType,
						adminId: input.adminId,
						reason,
						ipAddress: input.ipAddress
					}
				});
			}
		} catch (err) {
			await updateTransactionStatus(input.txId, 'pending-review', {});
			const message = err instanceof Error ? err.message : 'Balance operation failed';
			return { error: `Cannot ${nextStatus}: ${message}` };
		}
	} else {
		const { logAuditEvent } = await import('$lib/server/services/auditService');
		await logAuditEvent(
			input.adminId,
			'transaction.update',
			'transaction',
			input.txId,
			{ previousStatus: tx.status, changedFields: Object.keys(input.data) },
			input.ipAddress
		);
	}

	return {};
}
