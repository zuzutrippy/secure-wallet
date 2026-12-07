// src/lib/server/queries/notificationQueries.ts
import { db } from '$lib/server/db';
import { notification } from '$lib/server/db/schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { NotificationType } from '$lib/types/notification';

// ============ Read ============

export async function getNotificationsByUserId(userId: string, limit: number) {
	return db
		.select()
		.from(notification)
		.where(eq(notification.userId, userId))
		.orderBy(desc(notification.createdAt))
		.limit(limit);
}

export async function getLatestNotificationByUserId(userId: string) {
	const [latest] = await db
		.select()
		.from(notification)
		.where(eq(notification.userId, userId))
		.orderBy(desc(notification.createdAt))
		.limit(1);
	return latest ?? null;
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
	const [{ total }] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(notification)
		.where(and(eq(notification.userId, userId), eq(notification.read, false)));
	return total;
}

// ============ Write ============

export async function createNotification(
	userId: string,
	type: NotificationType,
	title: string,
	message: string
) {
	await db.insert(notification).values({ userId, type, title, message });
}

export async function markNotificationAsRead(notificationId: string) {
	await db
		.update(notification)
		.set({ read: true })
		.where(eq(notification.id, notificationId));
}

export async function markAllNotificationsAsRead(userId: string) {
	await db
		.update(notification)
		.set({ read: true })
		.where(eq(notification.userId, userId));
}
