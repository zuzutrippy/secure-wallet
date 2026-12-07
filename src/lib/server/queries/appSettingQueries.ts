// src/lib/server/queries/appSettingQueries.ts
import { db } from '$lib/server/db';
import { appSetting } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

/**
 * Get a global app setting by key.
 * Returns the value string, or null if the key doesn't exist.
 */
export async function getAppSetting(key: string): Promise<string | null> {
	const [row] = await db
		.select({ value: appSetting.value })
		.from(appSetting)
		.where(eq(appSetting.key, key))
		.limit(1);
	return row?.value ?? null;
}

/**
 * Set a global app setting. Upserts — creates if missing, updates if exists.
 */
export async function setAppSetting(
	key: string,
	value: string,
	description?: string
): Promise<void> {
	const existing = await getAppSetting(key);
	if (existing !== null) {
		await db
			.update(appSetting)
			.set({ value, updatedAt: new Date() })
			.where(eq(appSetting.key, key));
	} else {
		await db.insert(appSetting).values({ key, value, description });
	}
}

/**
 * Get all app settings as a key-value map.
 * Used by admin settings page.
 */
export async function getAllAppSettings(): Promise<Record<string, string>> {
	const rows = await db.select().from(appSetting);
	const map: Record<string, string> = {};
	for (const row of rows) {
		map[row.key] = row.value;
	}
	return map;
}
