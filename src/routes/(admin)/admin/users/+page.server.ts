// src/routes/(admin)/admin/users/+page.server.ts
import { loadTable } from '$lib/tables/loadTable.server';
import {
	getAdminUsersFiltered,
	countAdminUsersFiltered,
	getAdminUserSummary,
	type AdminUserFilters
} from '$lib/server/queries/userQueries';
import { getBalanceTotalsByUserIds } from '$lib/server/queries/walletQueries';
import { getTransactionCountsByUserIds } from '$lib/server/queries/transactionQueries';
import { getKycSummaryByUserIds } from '$lib/server/queries/kycQueries';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const search = url.searchParams.get('q')?.trim() || null;
	const statusFilter = url.searchParams.get('status') || null;

	const filters: AdminUserFilters = {
		searchText: search,
		status: statusFilter && statusFilter !== 'all' ? statusFilter : null
	};

	const [tableData, summary] = await Promise.all([
		loadTable(url, {
			defaultSort: 'name',
			defaultDir: 'asc',
			perPage: 25,
			fetch: async (opts) => {
				const users = await getAdminUsersFiltered(filters, opts);
				const userIds = users.map((u) => u.id);
				if (userIds.length === 0) return [];

				const [balances, txCounts, kycRows] = await Promise.all([
					getBalanceTotalsByUserIds(userIds),
					getTransactionCountsByUserIds(userIds),
					getKycSummaryByUserIds(userIds)
				]);

				const balanceMap = new Map(balances.map((b) => [b.userId, Number(b.total)]));
				const txCountMap = new Map(txCounts.map((t) => [t.userId, t.count]));
				const kycMap = new Map(kycRows.map((k) => [k.userId, k]));

				return users.map((u) => {
					const kyc = kycMap.get(u.id);
					return {
						...u,
						balanceUSD: balanceMap.get(u.id) ?? 0,
						transactionCount: txCountMap.get(u.id) ?? 0,
						kycTier: (kyc?.currentTier ?? 0) as 0 | 1 | 2 | 3,
						kycStatus: kyc?.status ?? 'not-started'
					};
				});
			},
			count: () => countAdminUsersFiltered(filters),
			serialize: (enriched) => ({
				id: enriched.id,
				name: enriched.name,
				email: enriched.email,
				avatar: enriched.avatar ?? '',
				kycTier: enriched.kycTier,
				kycStatus: enriched.kycStatus,
				status: enriched.status ?? 'active',
				balanceUSD: enriched.balanceUSD,
				joinDate: (enriched.memberSince ?? new Date()).toISOString().slice(0, 10),
				lastActive: (enriched.lastLogin ?? enriched.memberSince ?? new Date())
					.toISOString()
					.slice(0, 10),
				country: enriched.country ?? '—',
				transactionCount: enriched.transactionCount,
				buyCryptoEnabled: enriched.buyCryptoEnabled ?? false
			})
		}),
		getAdminUserSummary()
	]);

	return {
		...tableData,
		summary,
		filters: {
			q: search ?? '',
			status: statusFilter ?? 'all'
		}
	};
};
