// src/routes/(app)/support/+page.server.ts
import { fail } from '@sveltejs/kit';
import { loadTable } from '$lib/tables/loadTable.server';
import {
	addTicketMessage,
	countAllTickets,
	countTicketsByUserIdFiltered,
	createTicket,
	getTicketMessages,
	getTicketResponseStateByUserAndId,
	getTicketsByUserIdFiltered,
	getTicketSummaryByUserId,
	updateTicketAfterReply,
	type UserTicketFilters
} from '$lib/server/queries/ticketQueries';
import { getUserRoleByUserId } from '$lib/server/queries/userQueries';
import { readFormString } from '$lib/server/utils/formHelpers';
import type { TicketPriority } from '$lib/types/ticket';
import type { Actions, PageServerLoad } from './$types';

async function generateDisplayId(): Promise<string> {
	const next = (await countAllTickets()) + 1;
	return `CW-${String(next).padStart(6, '0')}`;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const userId = locals.user!.id;
	const ticketParam = url.searchParams.get('id');
	const search = url.searchParams.get('q')?.trim() || null;

	let activeTicket: {
		id: string;
		displayId: string;
		subject: string;
		message: string;
		priority: string;
		status: string;
		createdAt: string;
	} | null = null;
	let messages: Array<{
		id: string;
		authorRole: 'user' | 'admin' | 'super_admin';
		message: string;
		createdAt: string;
	}> = [];

	if (ticketParam) {
		const allUserTickets = await getTicketsByUserIdFiltered(
			userId,
			{},
			{ sortBy: 'date', sortDir: 'desc', limit: 9999, offset: 0 }
		);
		const found = allUserTickets.find(
			(t) => t.id === ticketParam || t.displayId === ticketParam
		);
		if (found) {
			activeTicket = {
				id: found.id,
				displayId: found.displayId,
				subject: found.subject,
				message: found.message,
				priority: found.priority,
				status: found.status,
				createdAt: found.createdAt.toISOString()
			};
			const rows = await getTicketMessages(found.id);
			messages = rows.map((r) => ({
				id: r.id,
				authorRole: r.authorRole,
				message: r.message,
				createdAt: r.createdAt.toISOString()
			}));
		}
	}

	const filters: UserTicketFilters = { searchText: search };

	const [tableData, summary] = await Promise.all([
		loadTable(url, {
			defaultSort: 'date',
			defaultDir: 'desc',
			perPage: 15,
			fetch: (opts) => getTicketsByUserIdFiltered(userId, filters, opts),
			count: () => countTicketsByUserIdFiltered(userId, filters),
			serialize: (t) => ({
				id: t.id,
				displayId: t.displayId,
				subject: t.subject,
				message: t.message,
				priority: t.priority,
				status: t.status,
				lastResponse: t.lastResponse,
				responseCount: t.responseCount,
				createdAt: t.createdAt.toISOString()
			})
		}),
		getTicketSummaryByUserId(userId)
	]);

	return {
		...tableData,
		summary,
		activeTicket,
		messages,
		filters: { q: search ?? '' }
	};
};

export const actions: Actions = {
	createTicket: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const subject = readFormString(form, 'subject');
		const message = readFormString(form, 'message');
		const priority = readFormString(form, 'priority') || 'medium';

		if (!subject || !message) return fail(400, { error: 'Subject and message are required' });
		if (!['low', 'medium', 'high'].includes(priority)) {
			return fail(400, { error: 'Invalid priority' });
		}

		const displayId = await generateDisplayId();

		const newId = await createTicket({
			displayId,
			userId,
			subject,
			message,
			priority: priority as TicketPriority
		});

		await addTicketMessage({
			ticketId: newId,
			authorId: userId,
			authorRole: 'user',
			message
		});

		return { success: true, id: newId, displayId };
	},

	addMessage: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const ticketId = readFormString(form, 'ticketId');
		const message = readFormString(form, 'message');
		if (!ticketId || !message) return fail(400, { error: 'Ticket id and message are required' });

		const ticket = await getTicketResponseStateByUserAndId(ticketId, userId);
		if (!ticket) return fail(404, { error: 'Ticket not found' });

		const role = (await getUserRoleByUserId(userId)) ?? 'user';

		await addTicketMessage({
			ticketId,
			authorId: userId,
			authorRole: role,
			message
		});

		await updateTicketAfterReply({
			ticketId,
			responseCount: ticket.responseCount + 1,
			lastResponse: message,
			status: ticket.status === 'closed' || ticket.status === 'resolved' ? 'in-progress' : ticket.status
		});

		return { success: true };
	}
};
