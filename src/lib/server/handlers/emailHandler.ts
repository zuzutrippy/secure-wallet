// src/lib/server/handlers/emailHandler.ts
import { on } from '$lib/server/core/domainEvents';
import { sendTxStatusEmail, sendTxApprovalNotification, sendTicketReplyEmail } from '$lib/server/services/emailService';
import { getUserNameById } from '$lib/server/queries/userQueries';
import type {
	TransactionApprovedEvent,
	TransactionRejectedEvent,
	TransactionFlaggedEvent,
	TransactionCreatedEvent,
	UnstakeRequestedEvent,
	TicketRepliedEvent
} from '$lib/types/events';
import type { TxStatusEmailStatus } from '$lib/server/email/templates/txStatusTemplate';
import { devLog } from '$lib/server/utils/logger';

const EMAIL_STATUSES: TxStatusEmailStatus[] = ['approved', 'rejected', 'confirmed', 'flagged'];

function sendIfEligible(userId: string, txId: string, status: string, reason: string | null) {
	if (!EMAIL_STATUSES.includes(status as TxStatusEmailStatus)) return;
	devLog('handler:email', `${status} email → user`);
	sendTxStatusEmail(userId, txId, status as TxStatusEmailStatus, reason ?? undefined).catch((err) => {
		console.error('[emailHandler] failed:', err);
	});
}

on<TransactionApprovedEvent>('transaction.approved', async (event) => {
	sendIfEligible(event.payload.userId, event.payload.txId, 'approved', event.payload.reason);
});

on<TransactionRejectedEvent>('transaction.rejected', async (event) => {
	sendIfEligible(event.payload.userId, event.payload.txId, 'rejected', event.payload.reason);
});

on<TransactionFlaggedEvent>('transaction.flagged', async (event) => {
	sendIfEligible(event.payload.userId, event.payload.txId, 'flagged', event.payload.reason);
});

// ============ Creation Events — Admin Notification ============

on<TransactionCreatedEvent>('transaction.created', async (event) => {
	const p = event.payload;
	if (p.approved) return; // auto-approved — no admin notification needed
	devLog('handler:email', `sending admin notification — ${p.txType} pending review`, { txId: p.txId });
	const userName = (await getUserNameById(p.userId)) ?? 'Unknown User';
	sendTxApprovalNotification(p.txId, Number(p.amountUSD), userName, p.txType).catch((err) => {
		devLog('handler:email', `admin notification failed (non-critical)`, { txId: p.txId, error: err instanceof Error ? err.message : err });
	});
});

on<UnstakeRequestedEvent>('unstake.requested', async (event) => {
	const p = event.payload;
	devLog('handler:email', `sending admin notification — unstake pending review`, { txId: p.txId });
	const userName = (await getUserNameById(p.userId)) ?? 'Unknown User';
	sendTxApprovalNotification(p.txId, Number(p.amountUSD), userName, 'unstake').catch((err) => {
		devLog('handler:email', `admin notification failed (non-critical)`, { txId: p.txId, error: err instanceof Error ? err.message : err });
	});
});

on<TicketRepliedEvent>('ticket.replied', async (event) => {
	const p = event.payload;
	devLog('handler:email', `ticket.replied — sending reply email`, { ticketId: p.ticketId, displayId: p.displayId });
	sendTicketReplyEmail(p.userId, p.displayId, p.message).catch((err) => {
		console.error('[emailHandler] sendTicketReplyEmail failed:', err);
	});
});
