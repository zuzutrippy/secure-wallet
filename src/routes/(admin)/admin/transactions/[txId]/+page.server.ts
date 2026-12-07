// src/routes/(admin)/admin/transactions/[txId]/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import {
	getFullTransactionById,
	type UpdateTransactionFieldsData
} from '$lib/server/queries/transactionQueries';
import { getUserNameById } from '$lib/server/queries/userQueries';
import { updateTransactionAsAdmin, undoTransactionApproval } from '$lib/server/services/adminTransactionService';
import { readFormString, readOptionalString } from '$lib/server/utils/formHelpers';
import { serializeTransaction } from '$lib/server/utils/serializers';
import type { TransactionStatus } from '$lib/types/transaction';
import type { Actions, PageServerLoad } from './$types';

const TX_STATUSES: TransactionStatus[] = [
	'pending',
	'confirmed',
	'failed',
	'completed',
	'pending-review',
	'approved',
	'rejected',
	'flagged'
];
const EDITABLE_STATUSES: TransactionStatus[] = ['pending', 'pending-review'];
const GRACE_MINUTES = 5;

export const load: PageServerLoad = async ({ params }) => {
	const tx = await getFullTransactionById(params.txId);
	if (!tx) redirect(303, '/admin/transactions');

	const userName = await getUserNameById(tx.userId);

	// Approved transactions within the grace period stay "editable" (undo button)
	const withinGrace =
		tx.status === 'approved' &&
		!!tx.approvedAt &&
		Date.now() - new Date(tx.approvedAt).getTime() < GRACE_MINUTES * 60_000;
	const isEditable = EDITABLE_STATUSES.includes(tx.status) || withinGrace;

	return {
		tx: serializeTransaction(tx),
		userName: userName ?? '—',
		isEditable,
		approvedAt: tx.approvedAt?.toISOString() ?? null,
		graceMinutes: GRACE_MINUTES
	};
};

function isTxStatus(value: string): value is TransactionStatus {
	return (TX_STATUSES as string[]).includes(value);
}

export const actions: Actions = {
	updateStatus: async ({ request, params, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const form = await request.formData();
		const status = readFormString(form, 'status');
		if (!isTxStatus(status)) return fail(400, { error: 'Invalid transaction status' });

		// Status and decision reasons ONLY.
		//
		// Record fields (type, token, tokenTo, amount, amountUSD, amountTo,
		// fromAddress, toAddress, txHash, fee, feeUSD, block, confirmations)
		// are deliberately NOT read from the form. Transactions are authored by
		// users; an admin decides the outcome and never rewrites the record.
		// Anything else posted here is ignored.
		const data: UpdateTransactionFieldsData = {
			status,
			flagReason: readOptionalString(form, 'flagReason'),
			rejectedReason: readOptionalString(form, 'rejectedReason')
		};

		const result = await updateTransactionAsAdmin({
			txId: params.txId,
			adminId: locals.user.id,
			ipAddress: getClientAddress(),
			data
		});
		if (result.error) return fail(400, result);

		redirect(303, '/admin/transactions');
	},

	undoApproval: async ({ params, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });

		const result = await undoTransactionApproval(
			params.txId,
			locals.user.id,
			getClientAddress()
		);

		if (result.error) return fail(400, { error: result.error });
		return { success: true, message: 'Approval undone' };
	}
};
