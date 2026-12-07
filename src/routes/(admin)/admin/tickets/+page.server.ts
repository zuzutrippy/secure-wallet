// src/routes/(admin)/admin/tickets/+page.server.ts
import { fail } from '@sveltejs/kit';
import '$lib/server/handlers';
import { emit } from '$lib/server/core/domainEvents';
import { loadTable } from '$lib/tables/loadTable.server';
import {
	addTicketMessage,
	assignTicket,
	countAdminTicketsFiltered,
	getAdminTicketById,
	getAdminTicketsFiltered,
	getAdminTicketSummary,
	getTicketCoreById,
	getTicketMessages,
	updateTicketAfterReply,
	updateTicketPriority,
	updateTicketStatus,
	type AdminTicketFilters
} from '$lib/server/queries/ticketQueries';
import { logAuditEvent } from '$lib/server/services/auditService';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { TicketPriority, TicketStatus } from '$lib/types/ticket';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const search = url.searchParams.get('q')?.trim() || null;
	const statusFilter = url.searchParams.get('status') || null;
	const priorityFilter = url.searchParams.get('priority') || null;
	const assignedFilter = url.searchParams.get('assigned') || null;
	const selectedId = url.searchParams.get('id');

	const filters: AdminTicketFilters = {
		searchText: search,
		status: statusFilter && statusFilter !== 'all' ? statusFilter : null,
		priority: priorityFilter && priorityFilter !== 'all' ? priorityFilter : null,
		assignedTo: assignedFilter && assignedFilter !== 'all' ? assignedFilter : null
	};

	let activeTicket: {
		id: string;
		displayId: string;
		userId: string;
		userName: string;
		userAvatar: string;
		subject: string;
		message: string;
		priority: string;
		status: string;
		assignedTo: string | null;
		lastResponse: string | null;
		responseCount: number;
		createdAt: string;
	} | null = null;
	let messages: Array<{
		id: string;
		authorId: string;
		authorRole: 'user' | 'admin' | 'super_admin';
		message: string;
		createdAt: string;
	}> = [];

	if (selectedId) {
		const found = await getAdminTicketById(selectedId);
		if (found) {
			activeTicket = {
				id: found.id,
				displayId: found.displayId,
				userId: found.userId,
				userName: found.userName ?? '—',
				userAvatar: found.userAvatar ?? '',
				subject: found.subject,
				message: found.message,
				priority: found.priority,
				status: found.status,
				assignedTo: found.assignedTo,
				lastResponse: found.lastResponse,
				responseCount: found.responseCount,
				createdAt: found.createdAt.toISOString()
			};

			const msgRows = await getTicketMessages(selectedId);
			messages = msgRows.map((r) => ({
				id: r.id,
				authorId: r.authorId,
				authorRole: r.authorRole,
				message: r.message,
				createdAt: r.createdAt.toISOString()
			}));
		}
	}

	const [tableData, summary] = await Promise.all([
		loadTable(url, {
			defaultSort: 'date',
			defaultDir: 'desc',
			perPage: 20,
			fetch: (opts) => getAdminTicketsFiltered(filters, opts),
			count: () => countAdminTicketsFiltered(filters),
			serialize: (r) => ({
				id: r.id,
				displayId: r.displayId,
				userId: r.userId,
				userName: r.userName ?? '—',
				userAvatar: r.userAvatar ?? '',
				subject: r.subject,
				message: r.message,
				priority: r.priority,
				status: r.status,
				assignedTo: r.assignedTo,
				lastResponse: r.lastResponse,
				responseCount: r.responseCount,
				createdAt: r.createdAt.toISOString()
			})
		}),
		getAdminTicketSummary()
	]);

	return {
		...tableData,
		summary,
		activeTicket,
		messages,
		filters: {
			q: search ?? '',
			status: statusFilter ?? 'all',
			priority: priorityFilter ?? 'all',
			assigned: assignedFilter ?? 'all'
		}
	};
};

export const actions: Actions = {
	assignTicket: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const assignedTo = readFormString(form, 'assignedTo') || null;
		if (!id) return fail(400, { error: 'Ticket id required' });

		const ticket = await getTicketCoreById(id);
		if (!ticket) return fail(404, { error: 'Ticket not found' });

		await assignTicket(id, assignedTo);
		await emit({
			type: 'ticket.statusChanged' as const,
			payload: {
				ticketId: id,
				displayId: ticket.displayId,
				userId: ticket.userId,
				adminId: locals.user.id,
				status: `assigned to ${assignedTo ?? 'unassigned'}`,
				ipAddress: getClientAddress()
			}
		});
		return { success: true };
	},

	changeStatus: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const status = readFormString(form, 'status');
		const valid: TicketStatus[] = ['open', 'in-progress', 'resolved', 'closed'];
		if (!id || !valid.includes(status as TicketStatus)) return fail(400, { error: 'Invalid status' });

		const ticket = await getTicketCoreById(id);
		if (!ticket) return fail(404, { error: 'Ticket not found' });

		await updateTicketStatus(id, status as TicketStatus);
		await emit({
			type: 'ticket.statusChanged' as const,
			payload: {
				ticketId: id,
				displayId: ticket.displayId,
				userId: ticket.userId,
				adminId: locals.user.id,
				status,
				ipAddress: getClientAddress()
			}
		});
		return { success: true };
	},

	changePriority: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const priority = readFormString(form, 'priority');
		const valid: TicketPriority[] = ['low', 'medium', 'high'];
		if (!id || !valid.includes(priority as TicketPriority)) return fail(400, { error: 'Invalid priority' });

		await updateTicketPriority(id, priority as TicketPriority);
		await logAuditEvent(locals.user.id, 'ticket.priority', 'ticket', id, { priority }, getClientAddress());
		return { success: true };
	},

	adminReply: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const message = readFormString(form, 'message');
		const close = form.get('close') === 'true';
		if (!id || !message) return fail(400, { error: 'Ticket id and message are required' });

		const ticket = await getTicketCoreById(id);
		if (!ticket) return fail(404, { error: 'Ticket not found' });

		await addTicketMessage({
			ticketId: id,
			authorId: locals.user.id,
			authorRole: 'admin',
			message
		});

		await updateTicketAfterReply({
			ticketId: id,
			responseCount: ticket.responseCount + 1,
			lastResponse: message,
			status: close ? 'resolved' : 'in-progress'
		});

		await emit({
			type: 'ticket.replied' as const,
			payload: {
				ticketId: id,
				displayId: ticket.displayId,
				userId: ticket.userId,
				adminId: locals.user.id,
				message,
				closed: close,
				ipAddress: getClientAddress()
			}
		});
		return { success: true };
	}
};
