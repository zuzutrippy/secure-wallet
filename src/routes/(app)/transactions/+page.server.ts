// src/routes/(app)/transactions/+page.server.ts
import { loadTable } from '$lib/tables/loadTable.server';
import {
	getTransactionsByUserIdWithFilters,
	countTransactionsByUserIdWithFilters,
	getTransactionSummaryByUserId,
	type TransactionFilters
} from '$lib/server/queries/transactionQueries';
import { getAllSupportedTokenSymbols } from '$lib/server/queries/tokenQueries';
import { serializeUserTransaction } from '$lib/server/utils/serializers';
import type { TransactionType } from '$lib/types/transaction';
import type { PageServerLoad } from './$types';

const TYPES: readonly TransactionType[] = [
	'send',
	'receive',
	'swap',
	'stake',
	'unstake',
	'withdrawal',
	'deposit'
] as const;

function parseFilter<T extends string>(value: string | null, allowed: readonly T[]): T | null {
	if (!value || value === 'all') return null;
	return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const userId = locals.user!.id;

	const typeFilter = parseFilter<TransactionType>(url.searchParams.get('type'), TYPES);
	const tokenFilter = url.searchParams.get('token');
	const dateFilter = url.searchParams.get('date');
	const search = url.searchParams.get('q')?.trim() ?? '';

	const sinceDays =
		dateFilter === 'today'
			? 1
			: dateFilter === '7d'
				? 7
				: dateFilter === '30d'
					? 30
					: dateFilter === '90d'
						? 90
						: 0;

	const filters: TransactionFilters = {
		type: typeFilter,
		token: tokenFilter && tokenFilter !== 'all' ? tokenFilter : null,
		searchText: search || null,
		sinceDays: sinceDays > 0 ? sinceDays : null
	};

	const [tableData, summary, tokens] = await Promise.all([
		loadTable(url, {
			defaultSort: 'date',
			defaultDir: 'desc',
			perPage: 10,
			fetch: (opts) => getTransactionsByUserIdWithFilters(userId, filters, opts),
			count: () => countTransactionsByUserIdWithFilters(userId, filters),
			serialize: serializeUserTransaction
		}),
		getTransactionSummaryByUserId(userId),
		getAllSupportedTokenSymbols()
	]);

	return {
		...tableData,
		availableTokens: tokens.map((t) => t.symbol),
		summary: {
			total: summary.total,
			sent: summary.sent,
			received: summary.received,
			pending: summary.pending,
			sentUSD: Number(summary.sentUSD),
			receivedUSD: Number(summary.receivedUSD),
			pendingUSD: Number(summary.pendingUSD)
		},
		filters: {
			type: typeFilter ?? 'all',
			token: tokenFilter ?? 'all',
			date: dateFilter ?? 'all',
			q: search
		}
	};
};
