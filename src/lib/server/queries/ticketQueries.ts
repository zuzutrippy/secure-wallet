// src/lib/server/queries/ticketQueries.ts
import { db } from '$lib/server/db';
import { supportTicket, ticketMessage, user, userProfile } from '$lib/server/db/schema';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { AnyColumn, SQL } from 'drizzle-orm';
import type { TicketPriority, TicketStatus } from '$lib/types/ticket';
import type { UserRole } from '$lib/types/user';
import type { TableFetchOpts } from '$lib/tables/types';

// ============ Read ============

export async function getTicketsByUserId(userId: string) {
	return db
		.select()
		.from(supportTicket)
		.where(eq(supportTicket.userId, userId))
		.orderBy(desc(supportTicket.createdAt));
}

export async function getTicketById(ticketId: string) {
	const [ticket] = await db
		.select()
		.from(supportTicket)
		.where(eq(supportTicket.id, ticketId))
		.limit(1);
	return ticket ?? null;
}

export async function getTicketCoreById(ticketId: string) {
	const [t] = await db
		.select({
			id: supportTicket.id,
			displayId: supportTicket.displayId,
			userId: supportTicket.userId,
			responseCount: supportTicket.responseCount
		})
		.from(supportTicket)
		.where(eq(supportTicket.id, ticketId))
		.limit(1);
	return t ?? null;
}

export async function getTicketByDisplayId(displayId: string) {
	const rows = await db
		.select()
		.from(supportTicket)
		.where(eq(supportTicket.displayId, displayId))
		.limit(1);
	return rows[0] ?? null;
}

export async function getTicketResponseStateByUserAndId(ticketId: string, userId: string) {
	const [ticket] = await db
		.select({
			id: supportTicket.id,
			responseCount: supportTicket.responseCount,
			status: supportTicket.status
		})
		.from(supportTicket)
		.where(and(eq(supportTicket.id, ticketId), eq(supportTicket.userId, userId)))
		.limit(1);
	return ticket ?? null;
}

export async function getTicketMessages(ticketId: string) {
	return db
		.select()
		.from(ticketMessage)
		.where(eq(ticketMessage.ticketId, ticketId))
		.orderBy(asc(ticketMessage.createdAt));
}

export async function getAllTicketsWithUser() {
	return db
		.select({
			id: supportTicket.id,
			displayId: supportTicket.displayId,
			userId: supportTicket.userId,
			userName: user.name,
			avatar: userProfile.avatar,
			subject: supportTicket.subject,
			message: supportTicket.message,
			priority: supportTicket.priority,
			status: supportTicket.status,
			assignedTo: supportTicket.assignedTo,
			lastResponse: supportTicket.lastResponse,
			responseCount: supportTicket.responseCount,
			createdAt: supportTicket.createdAt
		})
		.from(supportTicket)
		.leftJoin(user, eq(user.id, supportTicket.userId))
		.leftJoin(userProfile, eq(userProfile.userId, supportTicket.userId))
		.orderBy(desc(supportTicket.createdAt));
}

export async function countAllTickets(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(supportTicket);
	return total;
}

export async function getOpenTicketCount(): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(supportTicket)
		.where(inArray(supportTicket.status, ['open', 'in-progress']));
	return total;
}

export async function getOpenTickets(limit = 50) {
	return db
		.select({
			id: supportTicket.id,
			displayId: supportTicket.displayId,
			subject: supportTicket.subject,
			status: supportTicket.status,
			priority: supportTicket.priority,
			messageCount: supportTicket.responseCount,
			createdAt: supportTicket.createdAt,
			userId: supportTicket.userId,
			userName: user.name
		})
		.from(supportTicket)
		.innerJoin(user, eq(supportTicket.userId, user.id))
		.where(inArray(supportTicket.status, ['open', 'in-progress']))
		.orderBy(desc(supportTicket.createdAt))
		.limit(limit);
}

// ============ User Ticket Read (paginated) ============

const USER_TICKET_SORT_COLUMNS: Record<string, AnyColumn> = {
	date: supportTicket.createdAt,
	status: supportTicket.status,
	priority: supportTicket.priority,
	subject: supportTicket.subject
};

export interface UserTicketFilters {
	searchText?: string | null;
}

function buildUserTicketFilterConditions(
	userId: string,
	filters: UserTicketFilters
): (SQL | undefined)[] {
	const conditions: (SQL | undefined)[] = [eq(supportTicket.userId, userId)];
	if (filters.searchText) {
		const like = `%${filters.searchText}%`;
		const orClause = or(
			ilike(supportTicket.subject, like),
			ilike(supportTicket.displayId, like)
		);
		if (orClause) conditions.push(orClause);
	}
	return conditions;
}

export async function getTicketsByUserIdFiltered(
	userId: string,
	filters: UserTicketFilters,
	opts: TableFetchOpts
) {
	const conditions = buildUserTicketFilterConditions(userId, filters);
	const col = USER_TICKET_SORT_COLUMNS[opts.sortBy] ?? USER_TICKET_SORT_COLUMNS.date;
	const orderFn = opts.sortDir === 'asc' ? asc : desc;
	return db
		.select()
		.from(supportTicket)
		.where(and(...conditions))
		.orderBy(orderFn(col))
		.limit(opts.limit)
		.offset(opts.offset);
}

export async function countTicketsByUserIdFiltered(
	userId: string,
	filters: UserTicketFilters
): Promise<number> {
	const conditions = buildUserTicketFilterConditions(userId, filters);
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(supportTicket)
		.where(and(...conditions));
	return total;
}

export async function getTicketSummaryByUserId(userId: string) {
	const [summary] = await db
		.select({
			total: sql<number>`count(*)::int`,
			open: sql<number>`count(*) filter (where ${supportTicket.status} = 'open')::int`,
			inProgress: sql<number>`count(*) filter (where ${supportTicket.status} = 'in-progress')::int`,
			resolved: sql<number>`count(*) filter (where ${supportTicket.status} = 'resolved')::int`
		})
		.from(supportTicket)
		.where(eq(supportTicket.userId, userId));
	return summary;
}

// ============ Admin Ticket Read (paginated) ============

export interface AdminTicketFilters {
	searchText?: string | null;
	status?: string | null;
	priority?: string | null;
	assignedTo?: string | null;
}

const ADMIN_TICKET_SORT_COLUMNS: Record<string, AnyColumn> = {
	date: supportTicket.createdAt,
	status: supportTicket.status,
	priority: supportTicket.priority,
	subject: supportTicket.subject,
	user: user.name
};

function buildAdminTicketFilterConditions(filters: AdminTicketFilters): (SQL | undefined)[] {
	const conditions: (SQL | undefined)[] = [];
	if (filters.status && filters.status !== 'all') {
		conditions.push(eq(supportTicket.status, filters.status as TicketStatus));
	}
	if (filters.priority && filters.priority !== 'all') {
		conditions.push(eq(supportTicket.priority, filters.priority as TicketPriority));
	}
	if (filters.assignedTo === 'unassigned') {
		conditions.push(sql`${supportTicket.assignedTo} IS NULL`);
	} else if (filters.assignedTo && filters.assignedTo !== 'all') {
		conditions.push(eq(supportTicket.assignedTo, filters.assignedTo));
	}
	if (filters.searchText) {
		const like = `%${filters.searchText}%`;
		const orClause = or(
			ilike(supportTicket.subject, like),
			ilike(supportTicket.displayId, like),
			ilike(user.name, like)
		);
		if (orClause) conditions.push(orClause);
	}
	return conditions;
}

export async function getAdminTicketsFiltered(
	filters: AdminTicketFilters,
	opts: TableFetchOpts
) {
	const conditions = buildAdminTicketFilterConditions(filters);
	const col = ADMIN_TICKET_SORT_COLUMNS[opts.sortBy] ?? ADMIN_TICKET_SORT_COLUMNS.date;
	const orderFn = opts.sortDir === 'asc' ? asc : desc;
	return db
		.select({
			id: supportTicket.id,
			displayId: supportTicket.displayId,
			userId: supportTicket.userId,
			userName: user.name,
			userAvatar: userProfile.avatar,
			subject: supportTicket.subject,
			message: supportTicket.message,
			priority: supportTicket.priority,
			status: supportTicket.status,
			assignedTo: supportTicket.assignedTo,
			lastResponse: supportTicket.lastResponse,
			responseCount: supportTicket.responseCount,
			createdAt: supportTicket.createdAt
		})
		.from(supportTicket)
		.leftJoin(user, eq(user.id, supportTicket.userId))
		.leftJoin(userProfile, eq(userProfile.userId, supportTicket.userId))
		.where(conditions.length > 0 ? and(...conditions) : undefined)
		.orderBy(orderFn(col))
		.limit(opts.limit)
		.offset(opts.offset);
}

export async function countAdminTicketsFiltered(
	filters: AdminTicketFilters
): Promise<number> {
	const conditions = buildAdminTicketFilterConditions(filters);
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(supportTicket)
		.leftJoin(user, eq(user.id, supportTicket.userId))
		.where(conditions.length > 0 ? and(...conditions) : undefined);
	return total;
}

export async function getAdminTicketById(ticketId: string) {
	const [row] = await db
		.select({
			id: supportTicket.id,
			displayId: supportTicket.displayId,
			userId: supportTicket.userId,
			userName: user.name,
			userAvatar: userProfile.avatar,
			subject: supportTicket.subject,
			message: supportTicket.message,
			priority: supportTicket.priority,
			status: supportTicket.status,
			assignedTo: supportTicket.assignedTo,
			lastResponse: supportTicket.lastResponse,
			responseCount: supportTicket.responseCount,
			createdAt: supportTicket.createdAt
		})
		.from(supportTicket)
		.leftJoin(user, eq(user.id, supportTicket.userId))
		.leftJoin(userProfile, eq(userProfile.userId, supportTicket.userId))
		.where(eq(supportTicket.id, ticketId))
		.limit(1);
	return row ?? null;
}

export async function getAdminTicketSummary() {
	const [summary] = await db
		.select({
			total: sql<number>`count(*)::int`,
			open: sql<number>`count(*) filter (where ${supportTicket.status} = 'open')::int`,
			inProgress: sql<number>`count(*) filter (where ${supportTicket.status} = 'in-progress')::int`,
			highPriorityActive: sql<number>`count(*) filter (where ${supportTicket.priority} = 'high' and ${supportTicket.status} in ('open', 'in-progress'))::int`,
			resolved: sql<number>`count(*) filter (where ${supportTicket.status} = 'resolved')::int`
		})
		.from(supportTicket);
	return summary;
}

// ============ Write ============

export async function createTicket(data: {
	displayId: string;
	userId: string;
	subject: string;
	message: string;
	priority: TicketPriority;
}): Promise<string> {
	const [row] = await db
		.insert(supportTicket)
		.values({
			displayId: data.displayId,
			userId: data.userId,
			subject: data.subject,
			message: data.message,
			priority: data.priority,
			status: 'open',
			responseCount: 1
		})
		.returning({ id: supportTicket.id });
	return row.id;
}

export async function addTicketMessage(data: {
	ticketId: string;
	authorId: string;
	authorRole: UserRole;
	message: string;
}) {
	await db.insert(ticketMessage).values({
		ticketId: data.ticketId,
		authorId: data.authorId,
		authorRole: data.authorRole,
		message: data.message
	});
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus) {
	await db
		.update(supportTicket)
		.set({ status, updatedAt: new Date() })
		.where(eq(supportTicket.id, ticketId));
}

export async function updateTicketPriority(ticketId: string, priority: TicketPriority) {
	await db
		.update(supportTicket)
		.set({ priority, updatedAt: new Date() })
		.where(eq(supportTicket.id, ticketId));
}

export async function assignTicket(ticketId: string, assignedTo: string | null) {
	await db
		.update(supportTicket)
		.set({ assignedTo, updatedAt: new Date() })
		.where(eq(supportTicket.id, ticketId));
}

export async function updateTicketAfterReply(data: {
	ticketId: string;
	responseCount: number;
	lastResponse: string;
	status: TicketStatus;
}) {
	await db
		.update(supportTicket)
		.set({
			responseCount: data.responseCount,
			lastResponse: data.lastResponse,
			status: data.status,
			updatedAt: new Date()
		})
		.where(eq(supportTicket.id, data.ticketId));
}
