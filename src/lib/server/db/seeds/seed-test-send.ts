// src/lib/server/db/seeds/seed-test-send.ts
//
// TEST: Send flows — auto-approve (small), held (large), admin approve, admin reject
//
// Starting state:
//   ETH: 10.00 (one deposit, one ledger entry)
//   No holds, no transactions, no history
//
// Approval rules:
//   High Value > $10,000 — sends under ~4 ETH auto-approve, over ~4 ETH get held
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
	console.log('\n═══ SEED: Send Tests ═══\n');
	await truncateAll();
	await seedTokens();
	await seedAdmin();
	const userId = await seedDemoUser();
	await seedFeeSchedule();
	await seedApprovalRules();

	await seedWallets(userId, {
		ETH: { amount: '10.00000000', usd: '23550.00' }
	});

	await verifyLedger(userId);
	console.log('Ready for tests:');
	console.log('  1. Send 0.50 ETH (auto-approved — under $10K)');
	console.log('  2. Send 5.00 ETH (held — over $10K)');
	console.log('  3. Admin approve the held send');
	console.log('  4. Admin reject a held send');
	console.log('');
	exit();
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});
