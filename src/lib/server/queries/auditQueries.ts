// src/lib/server/queries/auditQueries.ts
import { db } from '$lib/server/db';
import { auditLog, user } from '$lib/server/db/schema';
import { desc, eq } from 'drizzle-orm';

// ============ Read ============

export async function getRecentAuditEntries(limit: number) {
	return db
		.select({
			id: auditLog.id,
			action: auditLog.action,
			targetType: auditLog.targetType,
			targetId: auditLog.targetId,
			details: auditLog.details,
			createdAt: auditLog.createdAt,
			actorName: user.name
		})
		.from(auditLog)
		.leftJoin(user, eq(user.id, auditLog.userId))
		.orderBy(desc(auditLog.createdAt))
		.limit(limit);
}

// ============ Write ============

export async function createAuditLogEntry(data: {
	userId: string | null;
	action: string;
	targetType: string;
	targetId: string | null;
	details?: Record<string, unknown> | null;
	ipAddress?: string | null;
}) {
	await db.insert(auditLog).values({
		userId: data.userId,
		action: data.action,
		targetType: data.targetType,
		targetId: data.targetId,
		details: data.details ?? null,
		ipAddress: data.ipAddress ?? null
	});
}
