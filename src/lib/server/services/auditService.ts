// src/lib/server/services/auditService.ts
import { createAuditLogEntry } from '$lib/server/queries/auditQueries';
import { createNotification } from '$lib/server/queries/notificationQueries';
import type { NotificationType } from '$lib/types/notification';

export async function logAuditEvent(
	userId: string | null,
	action: string,
	targetType: string,
	targetId: string | null,
	details?: Record<string, unknown> | null,
	ipAddress?: string | null
) {
	await createAuditLogEntry({
		userId,
		action,
		targetType,
		targetId,
		details: details ?? null,
		ipAddress: ipAddress ?? null
	});
}

export async function createUserNotification(
	userId: string,
	type: NotificationType,
	title: string,
	message: string
) {
	await createNotification(userId, type, title, message);
}
