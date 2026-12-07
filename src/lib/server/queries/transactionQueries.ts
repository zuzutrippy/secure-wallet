// src/lib/server/queries/transactionQueries.ts
import { db } from '$lib/server/db';
import { transaction, user } from '$lib/server/db/schema';
import { and, asc, desc, eq, gte, ilike, inArray, or, sql } from 'drizzle-orm';
import type { AnyColumn, SQL } from 'drizzle-orm';
import type { TransactionStatus, TransactionType } from '$lib/types/transaction';
import type { TableFetchOpts } from '$lib/tables/types';

export interface TransactionFilters {
	type?: TransactionType | null;
	token?: string | null;
	searchText?: string | null;
	sinceDays?: number | null;
}

/** Sortable column map for user transaction table */
const TX_SORT_COLUMNS: Record<string, AnyColumn> = {
	date: transaction.date,
	amount: transaction.amountUSD,
	type: transaction.type,
	status: transaction.status
};

// ============ Read ============

export async function getFullTransactionById(txId: string) {
	const [tx] = await db.select().from(transaction).where(eq(transaction.id, txId)).limit(1);
	return tx ?? null;
}

export async function getTransactionCoreById(txId: string) {
	const [tx] = await db
		.select({
			userId: transaction.userId,
			amountUSD: transaction.amountUSD,
			type: transaction.type,
			token: transaction.token,
			amount: transaction.amount,
			fee: transaction.fee,
			status: transaction.status,
			tokenTo: transaction.tokenTo,
            amountTo: transaction.amountTo
		})
		.from(transaction)
		.where(eq(transaction.id, txId))
		.limit(1);
	return tx ?? null;
}

export async function getRecentTransactionsByUserId(userId: string, limit: number) {
	return db
		.select()
		.from(transaction)
		.where(eq(transaction.userId, userId))
		.orderBy(desc(transaction.date))
		.limit(limit);
}

export async function getRecentSwapsByUserId(userId: string, limit: number) {
	return db
		.select()
		.from(transaction)
		.where(and(eq(transaction.userId, userId), eq(transaction.type, 'swap')))
		.orderBy(desc(transaction.date))
		.limit(limit);
}

function buildTxFilterConditions(userId: string, filters: TransactionFilters): SQL[] {
	const conditions: SQL[] = [eq(transaction.userId, userId)];
	if (filters.type) conditions.push(eq(transaction.type, filters.type));
	if (filters.token) {
		const orClause = or(
			eq(transaction.token, filters.token),
			eq(transaction.tokenTo, filters.token)
		);
		if (orClause) conditions.push(orClause);
	}
	if (filters.searchText) {
		const like = `%${filters.searchText}%`;
		const orClause = or(ilike(transaction.txHash, like), ilike(transaction.toAddress, like));
		if (orClause) conditions.push(orClause);
	}
	if (filters.sinceDays && filters.sinceDays > 0) {
		conditions.push(
			gte(transaction.date, new Date(Date.now() - filters.sinceDays * 86_400_000))
		);
	}
	return conditions;
}

export async function getTransactionsByUserIdWithFilters(
	userId: string,
	filters: TransactionFilters,
	opts: TableFetchOpts
) {
	const where = and(...buildTxFilterConditions(userId, filters));
	const col = TX_SORT_COLUMNS[opts.sortBy] ?? TX_SORT_COLUMNS.date;
	const orderFn = opts.sortDir === 'asc' ? asc : desc;
	return db
		.select()
		.from(transaction)
		.where(where)
		.orderBy(orderFn(col))
		.limit(opts.limit)
		.offset(opts.offset);
}

export async function countTransactionsByUserIdWithFilters(
	userId: string,
	filters: TransactionFilters
): Promise<number> {
	const where = and(...buildTxFilterConditions(userId, filters));
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(transaction)
		.where(where);
	return total;
}

export async function getTransactionSummaryByUserId(userId: string) {
	const [summary] = await db
		.select({
			total: sql<number>`count(*)::int`,
			sent: sql<number>`count(*) filter (where ${transaction.type} = 'send')::int`,
			received: sql<number>`count(*) filter (where ${transaction.type} = 'receive')::int`,
			pending: sql<number>`count(*) filter (where ${transaction.status} in ('pending','pending-review'))::int`,
			sentUSD: sql<string>`coalesce(sum(${transaction.amountUSD}) filter (where ${transaction.type} = 'send'), 0)::text`,
			receivedUSD: sql<string>`coalesce(sum(${transaction.amountUSD}) filter (where ${transaction.type} = 'receive'), 0)::text`,
			pendingUSD: sql<string>`coalesce(sum(${transaction.amountUSD}) filter (where ${transaction.status} in ('pending','pending-review')), 0)::text`
		})
		.from(transaction)
		.where(eq(transaction.userId, userId));
	return summary;
}

export async function getAllTransactionsWithUser(limit: number) {
	return db
		.select({
			tx: transaction,
			userName: user.name
		})
		.from(transaction)
		.leftJoin(user, eq(user.id, transaction.userId))
		.orderBy(desc(transaction.createdAt))
		.limit(limit);
}

export async function getTransactionsByStatuses(statuses: TransactionStatus[], limit = 50) {
	return db
		.select({
			id: transaction.id,
			type: transaction.type,
			status: transaction.status,
			token: transaction.token,
			tokenTo: transaction.tokenTo,
			amount: transaction.amount,
			amountUSD: transaction.amountUSD,
			flagReason: transaction.flagReason,
			createdAt: transaction.createdAt,
			userId: transaction.userId,
			userName: user.name
		})
		.from(transaction)
		.innerJoin(user, eq(transaction.userId, user.id))
		.where(inArray(transaction.status, statuses))
		.orderBy(desc(transaction.createdAt))
		.limit(limit);
}

export async function countTransactionsByStatuses(statuses: TransactionStatus[]): Promise<number> {
	const result = await db
		.select({ count: sql<number>`cast(count(*) as int)` })
		.from(transaction)
		.where(inArray(transaction.status, statuses));
	return result[0]?.count ?? 0;
}

export async function getTransactionVolumeStatsSince(date: Date) {
	const [stats] = await db
		.select({
			totalVolume24h: sql<string>`coalesce(sum(${transaction.amountUSD}), 0)::text`,
			totalDeposits24h: sql<string>`coalesce(sum(${transaction.amountUSD}) filter (where ${transaction.type} in ('deposit','receive')), 0)::text`,
			totalWithdrawals24h: sql<string>`coalesce(sum(${transaction.amountUSD}) filter (where ${transaction.type} in ('withdrawal','send')), 0)::text`,
			fees24h: sql<string>`coalesce(sum(${transaction.feeUSD}), 0)::text`
		})
		.from(transaction)
		.where(gte(transaction.createdAt, date));
	return stats;
}

export async function getTransactionCountsByUser() {
	return db
		.select({
			userId: transaction.userId,
			count: sql<number>`count(*)::int`
		})
		.from(transaction)
		.groupBy(transaction.userId);
}

export async function getTransactionCountsByUserIds(userIds: string[]) {
	if (userIds.length === 0) return [];
	return db
		.select({
			userId: transaction.userId,
			count: sql<number>`count(*)::int`
		})
		.from(transaction)
		.where(inArray(transaction.userId, userIds))
		.groupBy(transaction.userId);
}

// ============ Admin Read (paginated) ============

export interface AdminTransactionFilters {
	type?: string | null;
	status?: string | null;
	userId?: string | null;
	searchText?: string | null;
	flaggedOnly?: boolean;
}

const ADMIN_TX_SORT_COLUMNS: Record<string, AnyColumn> = {
	date: transaction.date,
	amount: transaction.amountUSD,
	type: transaction.type,
	status: transaction.status,
	user: user.name
};

function buildAdminTxFilterConditions(filters: AdminTransactionFilters): (SQL | undefined)[] {
	const conditions: (SQL | undefined)[] = [];
	if (filters.type) conditions.push(eq(transaction.type, filters.type as TransactionType));
	if (filters.status) conditions.push(eq(transaction.status, filters.status as TransactionStatus));
	if (filters.userId) conditions.push(eq(transaction.userId, filters.userId));
	if (filters.flaggedOnly) {
		conditions.push(inArray(transaction.status, ['flagged', 'pending-review']));
	}
	if (filters.searchText) {
		const like = `%${filters.searchText}%`;
		const orClause = or(
			ilike(user.name, like),
			ilike(transaction.id, like),
			ilike(transaction.userId, like),
			ilike(transaction.amount, like)
		);
		if (orClause) conditions.push(orClause);
	}
	return conditions;
}

export async function getAdminTransactionsFiltered(
	filters: AdminTransactionFilters,
	opts: TableFetchOpts
) {
	const conditions = buildAdminTxFilterConditions(filters);
	const col = ADMIN_TX_SORT_COLUMNS[opts.sortBy] ?? ADMIN_TX_SORT_COLUMNS.date;
	const orderFn = opts.sortDir === 'asc' ? asc : desc;
	return db
		.select({
			tx: transaction,
			userName: user.name
		})
		.from(transaction)
		.leftJoin(user, eq(user.id, transaction.userId))
		.where(conditions.length > 0 ? and(...conditions) : undefined)
		.orderBy(orderFn(col))
		.limit(opts.limit)
		.offset(opts.offset);
}

export async function countAdminTransactionsFiltered(
	filters: AdminTransactionFilters
): Promise<number> {
	const conditions = buildAdminTxFilterConditions(filters);
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(transaction)
		.leftJoin(user, eq(user.id, transaction.userId))
		.where(conditions.length > 0 ? and(...conditions) : undefined);
	return total;
}

export async function countFlaggedTransactions(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(transaction)
		.where(inArray(transaction.status, ['flagged', 'pending-review']));
	return total;
}

// ============ Write ============

export interface CreateTransactionInput {
	userId: string;
	type: TransactionType;
	status: TransactionStatus;
	token: string;
	tokenTo?: string | null;
	amount: string;
	amountTo?: string | null;
	amountUSD: string;
	fromAddress?: string;
	toAddress?: string;
	txHash?: string | null;
	fee?: string;
	feeUSD?: string;
	flagReason?: string | null;
	date?: Date;
}

export async function createTransaction(input: CreateTransactionInput) {
	const [row] = await db
		.insert(transaction)
		.values({
			userId: input.userId,
			type: input.type,
			status: input.status,
			token: input.token,
			tokenTo: input.tokenTo ?? null,
			amount: input.amount,
			amountTo: input.amountTo ?? null,
			amountUSD: input.amountUSD,
			fromAddress: input.fromAddress ?? '',
			toAddress: input.toAddress ?? '',
			txHash: input.txHash ?? null,
			fee: input.fee ?? '0',
			feeUSD: input.feeUSD ?? '0',
			flagReason: input.flagReason ?? null,
			...(input.date ? { date: input.date } : {})
		})
		.returning({
			id: transaction.id,
			status: transaction.status,
			amountUSD: transaction.amountUSD
		});
	return row;
}

export async function updateTransactionStatus(
	txId: string,
	status: TransactionStatus,
	extra?: {
		approvedBy?: string;
		approvedAt?: Date;
		rejectedReason?: string | null;
		flagReason?: string | null;
	}
) {
	const update: Record<string, unknown> = { status, updatedAt: new Date() };
	if (extra?.approvedBy) update.approvedBy = extra.approvedBy;
	if (extra?.approvedAt) update.approvedAt = extra.approvedAt;
	if (extra?.rejectedReason !== undefined) update.rejectedReason = extra.rejectedReason;
	if (extra?.flagReason !== undefined) update.flagReason = extra.flagReason;
	await db.update(transaction).set(update).where(eq(transaction.id, txId));
}

export type UpdateTransactionFieldsData = Partial<{
	type: TransactionType;
	status: TransactionStatus;
	token: string;
	tokenTo: string | null;
	amount: string;
	amountUSD: string;
	amountTo: string | null;
	fromAddress: string;
	toAddress: string;
	txHash: string | null;
	fee: string;
	feeUSD: string;
	block: number | null;
	confirmations: number;
	flagReason: string | null;
	rejectedReason: string | null;
	approvedBy: string | null;
	approvedAt: Date | null;
}>;

export async function updateTransactionFields(txId: string, data: UpdateTransactionFieldsData) {
	await db
		.update(transaction)
		.set({ ...data, updatedAt: new Date() })
		.where(eq(transaction.id, txId));
}
