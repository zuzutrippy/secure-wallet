// src/lib/types/ticket.ts
import type {
	supportTicket,
	ticketMessage,
	ticketPriorityEnum,
	ticketStatusEnum
} from '$lib/server/db/schema';

export type TicketPriority = (typeof ticketPriorityEnum.enumValues)[number];
export type TicketStatus = (typeof ticketStatusEnum.enumValues)[number];

export type SupportTicket = typeof supportTicket.$inferSelect;
export type TicketMessage = typeof ticketMessage.$inferSelect;
