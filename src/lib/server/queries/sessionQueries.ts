// src/lib/server/queries/sessionQueries.ts
import { db } from '$lib/server/db';
import { session } from '$lib/server/db/schema';
import { lt, and, eq } from 'drizzle-orm';

/** Delete all expired sessions globally. Called by throttled cleanup. */
export async function deleteExpiredSessions(): Promise<number> {
	const result = await db.delete(session).where(lt(session.expiresAt, new Date())).returning();
	return result.length;
}

/** Delete expired sessions for a specific user. Called after login. */
export async function deleteExpiredSessionsByUser(userId: string): Promise<void> {
	await db.delete(session).where(
		and(eq(session.userId, userId), lt(session.expiresAt, new Date()))
	);
}