// src/lib/server/handlers/auditHandler.ts
import { on } from '$lib/server/core/domainEvents';
import { logAuditEvent, createUserNotification } from '$lib/server/services/auditService';
import { getStatusLabel } from '$lib/utils/status';
import { devLog, devError } from '$lib/server/utils/logger';
import type {
	TransactionApprovedEvent,
	TransactionRejectedEvent,
	TransactionFlaggedEvent,
	TransactionCreatedEvent,
	RewardsClaimedEvent,
	UnstakeRequestedEvent,
	TicketRepliedEvent,
	TicketStatusChangedEvent,
	WalletConfiguredEvent
} from '$lib/types/events';

// ============ Internal Helper ============

const STATUS_MESSAGES: Record<string, (txType: string, reason: string | null) => string> = {
	approved: (txType) => `Your ${txType} has been approved and is being processed.`,
	rejected: (txType, reason) => `Your ${txType} was rejected${reason ? ': ' + reason : ''}.`,
	flagged: (txType, reason) => `Your ${txType} has been flagged for review${reason ? ': ' + reason : ''}.`
};

async function handleStatusChange(
	status: string,
	adminId: string,
	userId: string,
	txId: string,
	txType: string,
	reason: string | null,
	ipAddress: string | null
) {
	try {
		devLog('handler:audit', `${status} — logged + notified`);
		await logAuditEvent(
			adminId,
			`transaction.${status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : 'flag'}`,
			'transaction',
			txId,
			{ txType, reason },
			ipAddress
		);

		const buildMessage = STATUS_MESSAGES[status] ?? STATUS_MESSAGES.approved;
		await createUserNotification(
			userId,
			'transaction',
			`Transaction ${getStatusLabel(status)}`,
			buildMessage(txType, reason)
		);
	} catch (err) {
		console.error('[auditHandler] failed:', err);
	}
}

// ============ Event Registrations ============

on<TransactionApprovedEvent>('transaction.approved', async (event) => {
	const p = event.payload;
	await handleStatusChange('approved', p.adminId, p.userId, p.txId, p.txType, p.reason, p.ipAddress);
});

on<TransactionRejectedEvent>('transaction.rejected', async (event) => {
	const p = event.payload;
	await handleStatusChange('rejected', p.adminId, p.userId, p.txId, p.txType, p.reason, p.ipAddress);
});

on<TransactionFlaggedEvent>('transaction.flagged', async (event) => {
	const p = event.payload;
	await handleStatusChange('flagged', p.adminId, p.userId, p.txId, p.txType, p.reason, p.ipAddress);
});

// ============ Creation Events ============

on<TransactionCreatedEvent>('transaction.created', async (event) => {
	const p = event.payload;
	try {
		devLog('handler:audit', `transaction.created`, { txId: p.txId, txType: p.txType, status: p.status });
		await logAuditEvent(
			p.userId,
			'transaction.create',
			'transaction',
			p.txId,
			{ txType: p.txType, amountUSD: p.amountUSD, status: p.status, matchedRules: p.matchedRules },
			p.ipAddress
		);

		const statusMessage = p.approved
			? `Your ${p.txType} for ${p.amount} ${p.token} has been submitted.`
			: `Your ${p.txType} for ${p.amount} ${p.token} is awaiting admin approval.`;

		await createUserNotification(
			p.userId,
			'transaction',
			p.approved ? 'Transaction Submitted' : 'Transaction Pending Review',
			statusMessage
		);
	} catch (err) {
		devError('handler:audit', `transaction.created failed`, { txId: p.txId, error: err instanceof Error ? err.message : err });
	}
});

on<RewardsClaimedEvent>('rewards.claimed', async (event) => {
	const p = event.payload;
	try {
		devLog('handler:audit', `rewards.claimed`, { txId: p.txId, token: p.token, amount: p.amount });
		await logAuditEvent(
			p.userId,
			'stake.claim',
			'stake',
			p.positionId,
			{ transactionId: p.txId, token: p.token, claimed: p.amount, claimedUSD: p.amountUSD },
			p.ipAddress
		);

		await createUserNotification(
			p.userId,
			'transaction',
			'Rewards Claimed',
			`You claimed ${p.amount} ${p.token} in staking rewards.`
		);
	} catch (err) {
		devError('handler:audit', `rewards.claimed failed`, { txId: p.txId, error: err instanceof Error ? err.message : err });
	}
});

on<UnstakeRequestedEvent>('unstake.requested', async (event) => {
	const p = event.payload;
	try {
		devLog('handler:audit', `unstake.requested`, { txId: p.txId, token: p.token, amount: p.amount });
		await logAuditEvent(
			p.userId,
			'stake.unstake',
			'stake',
			p.positionId,
			{ transactionId: p.txId, token: p.token, amount: p.amount, unclaimedRewards: p.unclaimedRewards },
			p.ipAddress
		);

		await createUserNotification(
			p.userId,
			'transaction',
			'Unstake Requested',
			`Your unstake of ${p.amount} ${p.token} is pending admin review.`
		);
	} catch (err) {
		devError('handler:audit', `unstake.requested failed`, { txId: p.txId, error: err instanceof Error ? err.message : err });
	}
});

// ============ Ticket Events ============

on<TicketRepliedEvent>('ticket.replied', async (event) => {
	const p = event.payload;
	try {
		devLog('handler:audit', `ticket.replied`, { ticketId: p.ticketId, displayId: p.displayId });
		await logAuditEvent(
			p.adminId,
			'ticket.reply',
			'ticket',
			p.ticketId,
			{ displayId: p.displayId, closed: p.closed },
			p.ipAddress
		);
		await createUserNotification(
			p.userId,
			'system',
			`New reply on ticket #${p.displayId}`,
			p.message.slice(0, 140)
		);
	} catch (err) {
		devError('handler:audit', `ticket.replied failed`, { ticketId: p.ticketId, error: err instanceof Error ? err.message : err });
	}
});

on<TicketStatusChangedEvent>('ticket.statusChanged', async (event) => {
	const p = event.payload;
	try {
		devLog('handler:audit', `ticket.statusChanged`, { ticketId: p.ticketId, status: p.status });
		await logAuditEvent(
			p.adminId,
			'ticket.status',
			'ticket',
			p.ticketId,
			{ displayId: p.displayId, status: p.status },
			p.ipAddress
		);
		await createUserNotification(
			p.userId,
			'system',
			`Ticket #${p.displayId} status updated`,
			`Your ticket status changed to ${p.status}.`
		);
	} catch (err) {
		devError('handler:audit', `ticket.statusChanged failed`, { ticketId: p.ticketId, error: err instanceof Error ? err.message : err });
	}
});

// ============ Wallet Events ============

on<WalletConfiguredEvent>('wallet.configured', async (event) => {
	const p = event.payload;
	try {
		devLog('handler:audit', `wallet.configured`, { userId: p.userId, tokens: p.tokens });
		await logAuditEvent(
			p.adminId,
			'wallet.generate',
			'user',
			p.userId,
			{ tokens: p.tokens, count: p.count },
			p.ipAddress
		);
		await createUserNotification(
			p.userId,
			'security',
			'Wallet Configured',
			'Wallet addresses have been configured for your account.'
		);
	} catch (err) {
		devError('handler:audit', `wallet.configured failed`, { userId: p.userId, error: err instanceof Error ? err.message : err });
	}
});
