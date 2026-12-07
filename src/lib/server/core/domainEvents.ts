// src/lib/server/core/domainEvents.ts

/**
 * Domain Event Bus — synchronous event dispatch with persistence.
 *
 * Services emit events after core actions. Handlers react independently.
 * Every event is persisted in the domain_event table with status tracking:
 *   processing → completed | failed
 *
 * Handlers run in registration order within the same request.
 * Synchronous by design — financial operations require ordered completion.
 *
 * If a handler throws, the error propagates to the calling service.
 * The service catches it and can revert (e.g., undo a status change).
 * The event is marked 'failed' with the error message.
 */

import type { DomainEvent } from '$lib/types/events';
import { devLog, devError } from '$lib/server/utils/logger';
import {
	insertDomainEvent,
	markDomainEventCompleted,
	markDomainEventFailed
} from '$lib/server/queries/domainEventQueries';

type Handler<T extends DomainEvent> = (event: T) => Promise<void>;

const handlers: Map<string, Handler<DomainEvent>[]> = new Map();

/**
 * Register a handler for a specific event type.
 * Handlers run in the order they are registered.
 * Called at module load time by handler files.
 */
export function on<T extends DomainEvent>(
	eventType: T['type'],
	handler: Handler<T>
): void {
	const existing = handlers.get(eventType) ?? [];
	existing.push(handler as Handler<DomainEvent>);
	handlers.set(eventType, existing);
}

/**
 * Emit an event. Persists to domain_event table, runs all handlers,
 * then marks the event completed or failed.
 *
 * If any handler throws, the error is recorded and re-thrown
 * so the calling service can catch and revert.
 */
export async function emit<T extends DomainEvent>(event: T): Promise<void> {
	const eventId = await insertDomainEvent(event.type, event.payload);

	const registered = handlers.get(event.type) ?? [];
	devLog('event', `emit ${event.type}`, { eventId, handlerCount: registered.length, payload: event.payload });

	try {
		for (const handler of registered) {
			await handler(event);
		}
		devLog('event', `emit ${event.type} COMPLETED`, { eventId });
		await markDomainEventCompleted(eventId);
	} catch (err) {
		devError('event', `emit ${event.type} FAILED`, { eventId, error: err instanceof Error ? err.message : err });
		const message = err instanceof Error ? err.message : 'Unknown error';
		await markDomainEventFailed(eventId, message);
		throw err;
	}
}
