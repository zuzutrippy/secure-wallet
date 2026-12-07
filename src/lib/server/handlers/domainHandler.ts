// src/lib/server/handlers/domainHandler.ts
import { on } from '$lib/server/core/domainEvents';
import {
	activateStakeByTransactionId,
	removeStakeByTransactionId,
	getStakePositionsByUserIdWithToken,
	updateStakePositionStatus
} from '$lib/server/queries/stakeQueries';
import { processUnstakeApproval } from '$lib/server/services/stakeService';
import { updateWithdrawalByTransactionId } from '$lib/server/queries/withdrawalQueries';
import type { TransactionApprovedEvent, TransactionRejectedEvent } from '$lib/types/events';
import { devLog } from '$lib/server/utils/logger';

// ============ Approve — child record updates ============

on<TransactionApprovedEvent>('transaction.approved', async (event) => {
	const { txId, txType, adminId, wasHeld } = event.payload;

	try {
		if (txType === 'stake') {
			devLog('handler:domain', `activate stake position`);
			await activateStakeByTransactionId(txId);
		}

		if (txType === 'withdrawal') {
			devLog('handler:domain', `update withdrawal → approved`, { adminId });
			await updateWithdrawalByTransactionId(txId, 'approved');
		}

		if (txType === 'unstake' && wasHeld) {
			devLog('handler:domain', `process unstake approval`);
			await processUnstakeApproval(txId);
		}
	} catch (err) {
		console.error('[domainHandler] approve side effect failed:', err);
	}
});

// ============ Reject — child record cleanup ============

on<TransactionRejectedEvent>('transaction.rejected', async (event) => {
	const { txId, txType, userId, token, reason } = event.payload;

	try {
		devLog('handler:domain', `reject ${txType}`);
		if (txType === 'stake') {
			await removeStakeByTransactionId(txId);
		}

		if (txType === 'withdrawal') {
			devLog('handler:domain', `reject withdrawal`, { reason });
			await updateWithdrawalByTransactionId(txId, 'rejected');
		}

		if (txType === 'unstake') {
			const positions = await getStakePositionsByUserIdWithToken(userId);
			const unstakingPos = positions.find(
				(p) => p.token === token && p.status === 'unstaking'
			);
			if (unstakingPos) {
				await updateStakePositionStatus(unstakingPos.id, 'active');
			}
		}
	} catch (err) {
		console.error('[domainHandler] reject side effect failed:', err);
	}
});
