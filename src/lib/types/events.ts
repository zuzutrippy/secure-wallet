// src/lib/types/events.ts
import type { TransactionType } from '$lib/types/transaction';

// ============ Event Payloads ============

export interface TransactionApprovedPayload {
	txId: string;
	userId: string;
	txType: TransactionType;
	token: string;
	amount: string;
	fee: string;
	tokenTo: string | null;
	amountTo: string | null;
	wasHeld: boolean;
	adminId: string;
	reason: string | null;
	ipAddress: string | null;
}

export interface TransactionRejectedPayload {
	txId: string;
	userId: string;
	txType: TransactionType;
	token: string;
	amount: string;
	wasHeld: boolean;
	adminId: string;
	reason: string | null;
	ipAddress: string | null;
}

export interface TransactionFlaggedPayload {
	txId: string;
	userId: string;
	txType: TransactionType;
	adminId: string;
	reason: string | null;
	ipAddress: string | null;
}

// ============ Creation Payloads ============

export interface TransactionCreatedPayload {
	txId: string;
	userId: string;
	txType: TransactionType;
	token: string;
	amount: string;
	amountUSD: string;
	status: string;
	approved: boolean;
	matchedRules: string[];
	ipAddress: string | null;
}

export interface RewardsClaimedPayload {
	txId: string;
	userId: string;
	token: string;
	amount: string;
	amountUSD: string;
	positionId: string;
	ipAddress: string | null;
}

export interface UnstakeRequestedPayload {
	txId: string;
	userId: string;
	token: string;
	amount: string;
	amountUSD: string;
	positionId: string;
	unclaimedRewards: string;
	ipAddress: string | null;
}

// ============ Ticket Payloads ============

export interface TicketRepliedPayload {
	ticketId: string;
	displayId: string;
	userId: string;
	adminId: string;
	message: string;
	closed: boolean;
	ipAddress: string | null;
}

export interface TicketStatusChangedPayload {
	ticketId: string;
	displayId: string;
	userId: string;
	adminId: string;
	status: string;
	ipAddress: string | null;
}

// ============ Wallet Payloads ============

export interface WalletConfiguredPayload {
	userId: string;
	adminId: string;
	tokens: string[];
	count: number;
	ipAddress: string | null;
}

// ============ Event Definitions ============

export interface TransactionApprovedEvent {
	type: 'transaction.approved';
	payload: TransactionApprovedPayload;
}

export interface TransactionRejectedEvent {
	type: 'transaction.rejected';
	payload: TransactionRejectedPayload;
}

export interface TransactionFlaggedEvent {
	type: 'transaction.flagged';
	payload: TransactionFlaggedPayload;
}

export interface TransactionCreatedEvent {
	type: 'transaction.created';
	payload: TransactionCreatedPayload;
}

export interface RewardsClaimedEvent {
	type: 'rewards.claimed';
	payload: RewardsClaimedPayload;
}

export interface UnstakeRequestedEvent {
	type: 'unstake.requested';
	payload: UnstakeRequestedPayload;
}

export interface TicketRepliedEvent {
	type: 'ticket.replied';
	payload: TicketRepliedPayload;
}

export interface TicketStatusChangedEvent {
	type: 'ticket.statusChanged';
	payload: TicketStatusChangedPayload;
}

export interface WalletConfiguredEvent {
	type: 'wallet.configured';
	payload: WalletConfiguredPayload;
}

export type DomainEvent =
	| TransactionApprovedEvent
	| TransactionRejectedEvent
	| TransactionFlaggedEvent
	| TransactionCreatedEvent
	| RewardsClaimedEvent
	| UnstakeRequestedEvent
	| TicketRepliedEvent
	| TicketStatusChangedEvent
	| WalletConfiguredEvent;

/** Status of a persisted event in the domain_event table */
export type EventStatus = 'processing' | 'completed' | 'failed';
