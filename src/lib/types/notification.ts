// src/lib/types/notification.ts
import type { notification, notifTypeEnum } from '$lib/server/db/schema';

export type NotificationType = (typeof notifTypeEnum.enumValues)[number];

export type AppNotification = typeof notification.$inferSelect;
