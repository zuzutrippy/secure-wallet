// src/routes/(admin)/admin/api/queue/+server.ts
import { json } from '@sveltejs/kit';
import { getTransactionsByStatuses } from '$lib/server/queries/transactionQueries';
import { getPendingKycSubmissions } from '$lib/server/queries/kycQueries';
import { getOpenTickets } from '$lib/server/queries/ticketQueries';
import { getAllPendingBankAccounts } from '$lib/server/queries/bankAccountQueries';
import { getPendingUsers, getUserRoleByUserId } from '$lib/server/queries/userQueries';
import {
	buildActionQueue,
	type ActionQueueItem,
	type ItemType
} from '$lib/server/utils/buildActionQueue';
import type { RequestHandler } from './$types';

const VALID_FILTERS: ReadonlySet<string> = new Set(['all', 'transaction', 'kyc', 'ticket', 'bank', 'user']);

export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });

	const role = await getUserRoleByUserId(locals.user.id);
	if (role !== 'admin') return json({ error: 'Forbidden' }, { status: 403 });

	const offset = Math.max(0, parseInt(url.searchParams.get('offset') ?? '0', 10) || 0);
	const limit = Math.max(1, Math.min(100, parseInt(url.searchParams.get('limit') ?? '15', 10) || 15));
	const filterRaw = url.searchParams.get('filter') ?? 'all';
	const filter = VALID_FILTERS.has(filterRaw) ? (filterRaw as 'all' | ItemType) : 'all';

	// Fetch up to (offset + limit) items per category — we then sort across all
	// and slice the requested page. This keeps the unified time order correct.
	const cap = offset + limit;

	const [transactions, kycSubmissions, tickets, bankAccounts, users] = await Promise.all([
		filter === 'all' || filter === 'transaction'
			? getTransactionsByStatuses(['pending-review', 'flagged'], cap)
			: Promise.resolve([] as Awaited<ReturnType<typeof getTransactionsByStatuses>>),
		filter === 'all' || filter === 'kyc'
			? getPendingKycSubmissions(cap)
			: Promise.resolve([] as Awaited<ReturnType<typeof getPendingKycSubmissions>>),
		filter === 'all' || filter === 'ticket'
			? getOpenTickets(cap)
			: Promise.resolve([] as Awaited<ReturnType<typeof getOpenTickets>>),
		filter === 'all' || filter === 'bank'
			? getAllPendingBankAccounts()
			: Promise.resolve([] as Awaited<ReturnType<typeof getAllPendingBankAccounts>>),
		filter === 'all' || filter === 'user'
			? getPendingUsers()
			: Promise.resolve([] as Awaited<ReturnType<typeof getPendingUsers>>)
	]);

	const allItems = buildActionQueue({ transactions, kycSubmissions, tickets, bankAccounts, users });
	const items: ActionQueueItem[] = allItems.slice(offset, offset + limit);
	const hasMore = allItems.length > offset + limit;

	return json({ items, hasMore });
};
