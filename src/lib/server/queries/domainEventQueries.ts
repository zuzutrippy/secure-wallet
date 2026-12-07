// src/lib/server/queries/domainEventQueries.ts
import { db } from '$lib/server/db';
import { domainEvent } from '$lib/server/db/schema';
import { eq, desc, sql } from 'drizzle-orm';

// ============ Write ============

/**
 * Insert a domain event with status 'processing' before handlers run.
 * Returns the event ID for status updates after handlers complete.
 */
export async function insertDomainEvent(
	type: string,
	payload: unknown
): Promise<string> {
	const [row] = await db
		.insert(domainEvent)
		.values({
			type,
			payload,
			status: 'processing',
			emittedAt: new Date()
		})
		.returning({ id: domainEvent.id });
	return row.id;
}

/**
 * Mark a domain event as completed after all handlers succeed.
 */
export async function markDomainEventCompleted(eventId: string): Promise<void> {
	await db
		.update(domainEvent)
		.set({
			status: 'completed',
			completedAt: new Date()
		})
		.where(eq(domainEvent.id, eventId));
}

/**
 * Mark a domain event as failed when a handler throws.
 * Stores the error message for diagnostics.
 */
export async function markDomainEventFailed(eventId: string, error: string): Promise<void> {
	await db
		.update(domainEvent)
		.set({
			status: 'failed',
			error,
			completedAt: new Date()
		})
		.where(eq(domainEvent.id, eventId));
}

// ============ Read ============

/**
 * Recent domain events for diagnostics/admin view.
 * Returns newest first with full payload.
 */
export async function getRecentDomainEvents(limit = 50) {
	return db
		.select({
			id: domainEvent.id,
			type: domainEvent.type,
			payload: domainEvent.payload,
			status: domainEvent.status,
			error: domainEvent.error,
			emittedAt: domainEvent.emittedAt,
			completedAt: domainEvent.completedAt
		})
		.from(domainEvent)
		.orderBy(desc(domainEvent.emittedAt))
		.limit(limit);
}

/**
 * Get domain events by transaction ID.
 * Searches the JSONB payload for matching txId.
 * Used for tracing all events related to a specific transaction.
 */
export async function getDomainEventsByTransactionId(txId: string) {
	return db
		.select({
			id: domainEvent.id,
			type: domainEvent.type,
			payload: domainEvent.payload,
			status: domainEvent.status,
			error: domainEvent.error,
			emittedAt: domainEvent.emittedAt,
			completedAt: domainEvent.completedAt
		})
		.from(domainEvent)
		.where(sql`${domainEvent.payload}->>'txId' = ${txId}`)
		.orderBy(desc(domainEvent.emittedAt));
}
