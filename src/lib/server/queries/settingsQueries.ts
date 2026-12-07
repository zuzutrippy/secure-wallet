// src/lib/server/queries/settingsQueries.ts
import { db } from '$lib/server/db';
import { userSettings } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

// ============ Read ============

export async function getSettingsByUserId(userId: string) {
	const [settings] = await db
		.select()
		.from(userSettings)
		.where(eq(userSettings.userId, userId))
		.limit(1);
	return settings ?? null;
}

// ============ Write ============

export async function createDefaultSettings(userId: string) {
	await db.insert(userSettings).values({ userId });
}

export async function updateSettings(
	userId: string,
	data: { emailNotifications?: boolean; displayCurrency?: string; language?: string }
) {
	await db
		.update(userSettings)
		.set({ ...data, updatedAt: new Date() })
		.where(eq(userSettings.userId, userId));
}
