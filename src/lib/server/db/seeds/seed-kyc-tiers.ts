// src/lib/server/db/seeds/seed-kyc-tiers.ts
//
// PRODUCTION SEED: KYC tier definitions + backfill records for existing users
//
// Safe to run multiple times (upserts tiers, skips existing user records).
// Run AFTER drizzle-kit push when deploying the KYC payment method feature.
//
// Usage: npx tsx src/lib/server/db/seeds/seed-kyc-tiers.ts
//
import { eq, sql } from 'drizzle-orm';
import { db } from '../index';
import { kycTier, kycRecord, user } from '../schema';

const KYC_TIERS = [
	{
		tier: 0,
		name: 'Unverified',
		requirements: ['Create account', 'Verify email address'],
		limits: { dailyWithdrawal: '$0', monthlyWithdrawal: '$0', fiatOnRamp: false, staking: false, sendReceive: true }
	},
	{
		tier: 1,
		name: 'Basic',
		requirements: ['Personal information', 'Date of birth', 'Country of residence'],
		limits: { dailyWithdrawal: '$1,000', monthlyWithdrawal: '$10,000', fiatOnRamp: false, staking: true, sendReceive: true }
	},
	{
		tier: 2,
		name: 'Verified',
		requirements: ['Government-issued photo ID', 'Selfie verification', 'Proof of address'],
		limits: { dailyWithdrawal: '$25,000', monthlyWithdrawal: '$100,000', fiatOnRamp: true, staking: true, sendReceive: true }
	},
	{
		tier: 3,
		name: 'Enhanced',
		requirements: ['Payment method verification', 'Bank statement (within 90 days)'],
		limits: { dailyWithdrawal: '$100,000', monthlyWithdrawal: 'Unlimited', fiatOnRamp: true, staking: true, sendReceive: true }
	}
];

async function main() {
	console.log('\n═══ SEED: KYC Tiers + Backfill ═══\n');

	// 1. Upsert KYC tier definitions
	for (const t of KYC_TIERS) {
		await db
			.insert(kycTier)
			.values({
				tier: t.tier,
				name: t.name,
				requirements: t.requirements,
				limits: t.limits
			})
			.onConflictDoUpdate({
				target: kycTier.tier,
				set: {
					name: t.name,
					requirements: t.requirements,
					limits: t.limits
				}
			});
		console.log(`  ✓ Tier ${t.tier} — ${t.name}`);
	}

	// 2. Backfill kyc_record for existing users who don't have one
	const allUsers = await db.select({ id: user.id }).from(user);
	let backfilled = 0;

	for (const u of allUsers) {
		const [existing] = await db
			.select({ id: kycRecord.id })
			.from(kycRecord)
			.where(eq(kycRecord.userId, u.id))
			.limit(1);

		if (!existing) {
			await db.insert(kycRecord).values({
				id: crypto.randomUUID(),
				userId: u.id,
				currentTier: 0,
				status: 'not-started'
			});
			backfilled++;
			console.log(`  ✓ Created kyc_record for user ${u.id}`);
		}
	}

	// 3. Summary
	const [{ tierCount }] = await db
		.select({ tierCount: sql<number>`count(*)::int` })
		.from(kycTier);
	const [{ recordCount }] = await db
		.select({ recordCount: sql<number>`count(*)::int` })
		.from(kycRecord);

	console.log('\n── Summary ──');
	console.log(`  KYC tiers:   ${tierCount}`);
	console.log(`  KYC records: ${recordCount} total (${backfilled} backfilled)`);
	console.log('');

	process.exit(0);
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});
