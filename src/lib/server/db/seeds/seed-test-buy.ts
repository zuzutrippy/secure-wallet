// src/lib/server/db/seeds/seed-test-buy.ts
//
// TEST: Buy crypto flow — admin approves incoming deposit → wallet credited
//
// Starting state:
//   ETH: 0.00 (empty wallet — clean slate for credit verification)
//   No holds, no transactions, no history
//
// Buy crypto is credit-only — no debit at creation. Admin approval credits the wallet.
//
import { eq } from 'drizzle-orm';
import {
	truncateAll,
	seedAdmin,
	seedDemoUser,
	seedTokens,
	seedFeeSchedule,
	seedApprovalRules,
	seedWallets,
	db,
	appSetting,
	userProfile,
	exit
} from './test-base';

async function main() {
	console.log('\n═══ SEED: Buy Crypto Tests ═══\n');
	await truncateAll();
	await seedTokens();
	await seedAdmin();
	const userId = await seedDemoUser();
	await seedFeeSchedule();
	await seedApprovalRules();

	// All wallets at zero — buy crypto adds funds
	await seedWallets(userId, {});

	// Enable buy crypto for testing
	await db.insert(appSetting).values([
		{ key: 'buyCryptoEnabled', value: 'true', description: 'Global toggle for Buy Crypto feature' }
	]);

	// Enable buy crypto for demo user
	await db.update(userProfile)
		.set({ buyCryptoEnabled: true })
		.where(eq(userProfile.userId, userId));

	console.log('✓ Buy Crypto enabled (global + user)');

	console.log('\n── Starting State ──');
	console.log('  All wallets: 0.00 (clean slate)\n');
	console.log('Ready for tests:');
	console.log('  1. Buy 1.00 ETH (~$2,355 — auto-approved if under $10K)');
	console.log('  2. Admin approves → wallet credited with ETH');
	console.log('  3. Verify ledger entry shows credit');
	console.log('');
	exit();
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});
