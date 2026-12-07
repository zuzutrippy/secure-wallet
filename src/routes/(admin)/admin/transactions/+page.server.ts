// src/routes/(admin)/admin/transactions/+page.server.ts
import { fail } from '@sveltejs/kit';
import { loadTable } from '$lib/tables/loadTable.server';
import {
	getAdminTransactionsFiltered,
	countAdminTransactionsFiltered,
	countFlaggedTransactions,
	getTransactionVolumeStatsSince,
	type AdminTransactionFilters
} from '$lib/server/queries/transactionQueries';
import { getAllUsersForSelect } from '$lib/server/queries/userQueries';
import {
	approveTransaction,
	flagTransaction,
	rejectTransaction
} from '$lib/server/services/adminTransactionService';
import { readFormString } from '$lib/server/utils/formHelpers';
import { serializeTransaction } from '$lib/server/utils/serializers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const typeFilter = url.searchParams.get('type') || null;
	const statusFilter = url.searchParams.get('status') || null;
	const userIdFilter = url.searchParams.get('userId') || null;
	const search = url.searchParams.get('q')?.trim() || null;
	const flaggedOnly = url.searchParams.get('flagged') === '1';

	const filters: AdminTransactionFilters = {
		type: typeFilter && typeFilter !== 'all' ? typeFilter : null,
		status: statusFilter && statusFilter !== 'all' ? statusFilter : null,
		userId: userIdFilter || null,
		searchText: search,
		flaggedOnly
	};

	const day = new Date(Date.now() - 86_400_000);

	const [tableData, stats, users, flaggedCount] = await Promise.all([
		loadTable(url, {
			defaultSort: 'date',
			defaultDir: 'desc',
			perPage: 25,
			fetch: (opts) => getAdminTransactionsFiltered(filters, opts),
			count: () => countAdminTransactionsFiltered(filters),
			serialize: ({ tx, userName }) => ({
				...serializeTransaction(tx),
				userName: userName ?? '—'
			})
		}),
		getTransactionVolumeStatsSince(day),
		getAllUsersForSelect(),
		countFlaggedTransactions()
	]);

	return {
		...tableData,
		users,
		flaggedCount,
		platformStats: {
			totalVolume24h: Number(stats.totalVolume24h),
			totalVolumeChange: 0,
			totalDeposits24h: Number(stats.totalDeposits24h),
			totalWithdrawals24h: Number(stats.totalWithdrawals24h)
		},
		filters: {
			type: typeFilter ?? 'all',
			status: statusFilter ?? 'all',
			userId: userIdFilter ?? '',
			q: search ?? '',
			flagged: flaggedOnly
		}
	};
};

export const actions: Actions = {
	approveTransaction: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		if (!id) return fail(400, { error: 'Transaction id required' });
		const result = await approveTransaction(id, locals.user.id, getClientAddress());
		if (result.error) return fail(400, result);
		return { success: true };
	},

	rejectTransaction: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const reason = readFormString(form, 'reason') || 'Did not meet compliance requirements';
		if (!id) return fail(400, { error: 'Transaction id required' });
		const result = await rejectTransaction(id, reason, locals.user.id, getClientAddress());
		if (result.error) return fail(400, result);
		return { success: true };
	},

	flagTransaction: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const reason = readFormString(form, 'reason') || 'Manual review requested';
		if (!id) return fail(400, { error: 'Transaction id required' });
		const result = await flagTransaction(id, reason, locals.user.id, getClientAddress());
		if (result.error) return fail(400, result);
		return { success: true };
	}
};
