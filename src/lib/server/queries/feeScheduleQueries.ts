// src/lib/server/queries/feeScheduleQueries.ts
import { db } from '$lib/server/db';
import { feeSchedule } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

// ============ Read ============

export async function getFeeScheduleByType(type: string) {
	const [row] = await db
		.select({
			type: feeSchedule.type,
			percent: feeSchedule.percent,
			minUSD: feeSchedule.minUSD,
			maxUSD: feeSchedule.maxUSD,
			enabled: feeSchedule.enabled
		})
		.from(feeSchedule)
		.where(eq(feeSchedule.type, type))
		.limit(1);
	return row ?? null;
}

export async function getAllFeeScheduleEntries() {
	return db
		.select({
			type: feeSchedule.type,
			percent: feeSchedule.percent,
			minUSD: feeSchedule.minUSD,
			maxUSD: feeSchedule.maxUSD,
			enabled: feeSchedule.enabled
		})
		.from(feeSchedule)
		.orderBy(feeSchedule.type);
}

// ============ Write ============

export async function updateFeeScheduleEntry(
	type: string,
	data: { percent?: string; minUSD?: string; maxUSD?: string; enabled?: boolean }
) {
	await db
		.update(feeSchedule)
		.set({ ...data, updatedAt: new Date() })
		.where(eq(feeSchedule.type, type));
}
