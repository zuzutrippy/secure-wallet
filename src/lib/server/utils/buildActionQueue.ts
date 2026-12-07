// src/lib/server/utils/buildActionQueue.ts
import type { getTransactionsByStatuses } from '$lib/server/queries/transactionQueries';
import type { getPendingKycSubmissions } from '$lib/server/queries/kycQueries';
import type { getOpenTickets } from '$lib/server/queries/ticketQueries';
import type { getAllPendingBankAccounts } from '$lib/server/queries/bankAccountQueries';
import type { getPendingUsers } from '$lib/server/queries/userQueries';

export type Priority = 'urgent' | 'attention' | 'info';
export type ItemType = 'transaction' | 'kyc' | 'ticket' | 'bank' | 'user';
export type TagColor = 'pending' | 'flagged' | 'open' | 'new';

export interface ActionQueueItem {
	id: string;
	type: ItemType;
	priority: Priority;
	headline: string;
	userName: string;
	meta: string;
	tag: string;
	tagColor: TagColor;
	amount: string | null;
	time: string;
	href: string;
}

export interface ResolvedItem {
	id: string;
	action: string;
	summary: string;
	time: string;
}

export const RESOLVED_ACTIONS: ReadonlySet<string> = new Set([
	'transaction.approve',
	'transaction.reject',
	'kyc.approve',
	'kyc.reject',
	'user.approve',
	'withdrawal.approve',
	'withdrawal.reject',
	'ticket.status',
	'ticket.resolve',
	'bank.approve',
	'stake.unstake.approve'
]);

export interface BuildActionQueueInput {
	transactions: Awaited<ReturnType<typeof getTransactionsByStatuses>>;
	kycSubmissions: Awaited<ReturnType<typeof getPendingKycSubmissions>>;
	tickets: Awaited<ReturnType<typeof getOpenTickets>>;
	bankAccounts: Awaited<ReturnType<typeof getAllPendingBankAccounts>>;
	users: Awaited<ReturnType<typeof getPendingUsers>>;
}

export function buildActionQueue(data: BuildActionQueueInput): ActionQueueItem[] {
	const items: ActionQueueItem[] = [];

	for (const tx of data.transactions) {
		const isFlagged = tx.status === 'flagged';
		const typeLabel = tx.type.charAt(0).toUpperCase() + tx.type.slice(1);
		items.push({
			id: tx.id,
			type: 'transaction',
			priority: isFlagged ? 'urgent' : 'attention',
			headline: `${typeLabel} ${isFlagged ? 'flagged' : 'pending'}`,
			userName: tx.userName ?? 'Unknown',
			meta: `${tx.amount} ${tx.token}${tx.tokenTo ? ` → ${tx.tokenTo}` : ''}`,
			tag: isFlagged ? 'Flagged' : 'Pending',
			tagColor: isFlagged ? 'flagged' : 'pending',
			amount: tx.amountUSD
				? `$${Number(tx.amountUSD).toLocaleString('en-US', {
						minimumFractionDigits: 0,
						maximumFractionDigits: 0
					})}`
				: null,
			time: tx.createdAt.toISOString(),
			href: `/admin/transactions/${tx.id}`
		});
	}

	for (const kyc of data.kycSubmissions) {
		const time = (kyc.submittedAt ?? new Date()).toISOString();
		items.push({
			id: kyc.userId,
			type: 'kyc',
			priority: 'attention',
			headline: 'KYC submitted',
			userName: kyc.userName ?? 'Unknown',
			meta: `Tier ${kyc.currentTier ?? 1} · ${kyc.documentCount} document${kyc.documentCount === 1 ? '' : 's'}`,
			tag: 'Review',
			tagColor: 'pending',
			amount: null,
			time,
			href: `/admin/users/${kyc.userId}/kyc`
		});
	}

	for (const ticket of data.tickets) {
		const count = ticket.messageCount ?? 0;
		items.push({
			id: ticket.id,
			type: 'ticket',
			priority: ticket.priority === 'high' ? 'urgent' : 'info',
			headline: ticket.subject ?? 'Support ticket',
			userName: ticket.userName ?? 'Unknown',
			meta: `${count} message${count === 1 ? '' : 's'}`,
			tag: 'Open',
			tagColor: 'open',
			amount: null,
			time: ticket.createdAt.toISOString(),
			href: `/admin/tickets?id=${ticket.id}`
		});
	}

	for (const bank of data.bankAccounts) {
		items.push({
			id: bank.id,
			type: 'bank',
			priority: 'attention',
			headline: 'Bank account added',
			userName: bank.userName ?? 'Unknown',
			meta: `${bank.bankName ?? 'Bank'} · ****${bank.last4 ?? '----'}`,
			tag: 'Pending',
			tagColor: 'pending',
			amount: null,
			time: bank.createdAt.toISOString(),
			href: `/admin/settings#bank-accounts`
		});
	}

	for (const u of data.users) {
		items.push({
			id: u.id,
			type: 'user',
			priority: 'info',
			headline: 'New registration',
			userName: u.name ?? 'Unknown',
			meta: u.email ?? '',
			tag: 'New',
			tagColor: 'new',
			amount: null,
			time: u.createdAt.toISOString(),
			href: `/admin/users?selected=${u.id}`
		});
	}

	items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
	return items;
}

export function formatResolvedSummary(audit: {
	action: string;
	details: Record<string, unknown> | null;
	actorName: string | null;
}): string {
	const details = (audit.details ?? {}) as Record<string, unknown>;
	const actor = audit.actorName ?? 'admin';

	switch (audit.action) {
		case 'transaction.approve': {
			const type = (details.type as string) ?? 'transaction';
			const amountUSD = Number(details.amountUSD ?? 0);
			return `Approved ${type} — $${amountUSD.toLocaleString()}`;
		}
		case 'transaction.reject': {
			const type = (details.type as string) ?? 'transaction';
			return `Rejected ${type}`;
		}
		case 'kyc.approve':
			return `KYC verified — ${actor}`;
		case 'kyc.reject':
			return `KYC rejected — ${actor}`;
		case 'ticket.status':
			return `Ticket status changed`;
		case 'ticket.resolve':
			return `Ticket resolved`;
		case 'user.approve':
			return `User approved`;
		case 'withdrawal.approve':
			return `Withdrawal approved`;
		case 'withdrawal.reject':
			return `Withdrawal rejected`;
		case 'bank.approve':
			return `Bank account approved`;
		case 'stake.unstake.approve':
			return `Approved unstake — ${details.amount ?? ''} ${details.token ?? ''}`;
		default:
			return audit.action.replace(/\./g, ' ');
	}
}
