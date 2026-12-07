// src/routes/(admin)/admin/+page.server.ts
import {
	countActiveUserProfilesSince,
	countNewUserProfilesSince,
	countUserProfiles,
	getAllUsersForSelect,
	getPendingUsers
} from '$lib/server/queries/userQueries';
import {
	getTransactionVolumeStatsSince,
	getTransactionsByStatuses,
	countTransactionsByStatuses
} from '$lib/server/queries/transactionQueries';
import { getPendingWithdrawalCount } from '$lib/server/queries/withdrawalQueries';
import {
	getPendingKycCount,
	getPendingKycSubmissions
} from '$lib/server/queries/kycQueries';
import {
	getOpenTicketCount,
	getOpenTickets
} from '$lib/server/queries/ticketQueries';
import { getTotalStakedAmountUSD } from '$lib/server/queries/stakeQueries';
import { getAllPendingBankAccounts } from '$lib/server/queries/bankAccountQueries';
import { getRecentAuditEntries } from '$lib/server/queries/auditQueries';
import {
	buildActionQueue,
	formatResolvedSummary,
	RESOLVED_ACTIONS,
	type ResolvedItem
} from '$lib/server/utils/buildActionQueue';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 15;

export const load: PageServerLoad = async () => {
	const now = Date.now();
	const day = new Date(now - 86_400_000);
	const week = new Date(now - 7 * 86_400_000);

	const [
		totalUsers,
		newUsersThisWeek,
		activeUsersToday,
		volumeRow,
		totalStaked,
		pendingTransactionCount,
		pendingKYC,
		openTickets,
		pendingWithdrawals,
		actionableTransactions,
		kycSubmissions,
		tickets,
		pendingBankAccounts,
		pendingUsers,
		recentAudits,
		allUsers
	] = await Promise.all([
		countUserProfiles(),
		countNewUserProfilesSince(week),
		countActiveUserProfilesSince(day),
		getTransactionVolumeStatsSince(day),
		getTotalStakedAmountUSD(),
		countTransactionsByStatuses(['pending-review', 'flagged']),
		getPendingKycCount(),
		getOpenTicketCount(),
		getPendingWithdrawalCount(),
		getTransactionsByStatuses(['pending-review', 'flagged'], PAGE_SIZE),
		getPendingKycSubmissions(PAGE_SIZE),
		getOpenTickets(PAGE_SIZE),
		getAllPendingBankAccounts(),
		getPendingUsers(),
		getRecentAuditEntries(20),
		getAllUsersForSelect()
	]);

	const fullQueue = buildActionQueue({
		transactions: actionableTransactions,
		kycSubmissions,
		tickets,
		bankAccounts: pendingBankAccounts,
		users: pendingUsers
	});

	const actionQueue = fullQueue.slice(0, PAGE_SIZE);
	const hasMore = fullQueue.length > PAGE_SIZE;

	const recentlyResolved: ResolvedItem[] = recentAudits
		.filter((a) => RESOLVED_ACTIONS.has(a.action))
		.slice(0, 5)
		.map((a) => ({
			id: a.id,
			action: a.action,
			summary: formatResolvedSummary(a),
			time: a.createdAt.toISOString()
		}));

	return {
		counts: {
			transactions: pendingTransactionCount,
			kyc: pendingKYC,
			tickets: openTickets,
			users: pendingUsers.length,
			bankAccounts: pendingBankAccounts.length
		},
		stats: {
			totalUsers,
			activeUsersToday,
			newUsersThisWeek,
			volume24h: Number(volumeRow?.totalVolume24h ?? 0),
			revenue24h: Number(volumeRow?.fees24h ?? 0),
			totalStaked,
			pendingWithdrawals
		},
		actionQueue,
		hasMore,
		pageSize: PAGE_SIZE,
		recentlyResolved,
		allUsers
	};
};
