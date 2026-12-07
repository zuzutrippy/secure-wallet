// src/lib/server/db/seeds/seed-test-swap.ts
//
// TEST: Swap flows — auto-approve (small), held (large), admin approve
//
// Starting state:
//   ETH: 5.00 (one deposit, one ledger entry)
//   BTC: 1.00 (one deposit, one ledger entry)
//   No holds, no transactions, no history
//
// Swap logic: debit FROM token + credit TO token
// Rollback guard: if credit fails, reverse the debit
//
import {
	truncateAll,
	seedAdmin,
	seedDemoUser,
	seedTokens,
	seedFeeSchedule,
	seedApprovalRules,
	seedWallets,
	verifyLedger,
	exit
} from './test-base';

async function main() {
	console.log('\n═══ SEED: Swap Tests ═══\n');
	await truncateAll();
	await seedTokens();
	await seedAdmin();
	const userId = await seedDemoUser();
	await seedFeeSchedule();
	await seedApprovalRules();

	await seedWallets(userId, {
		ETH: { amount: '5.00000000', usd: '11775.00' },
		BTC: { amount: '1.00000000', usd: '100000.00' }
	});

	await verifyLedger(userId);
	console.log('Ready for tests:');
	console.log('  1. Swap 0.50 ETH → BTC (auto-approved — under $10K)');
	console.log('  2. Swap large ETH → BTC (held — over $10K)');
	console.log('  3. Admin approve the held swap');
	console.log('');
	exit();
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});
