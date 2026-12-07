// src/lib/server/db/seeds/seed-test-withdrawal.ts
//
// TEST: Withdrawal + rate limiting
//
// Starting state:
//   USDT: 5000.00 (one deposit, one ledger entry)
//   Approved bank account ready
//   No holds, no transactions, no history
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
	exit,
	db,
	bankAccountTable
} from './test-base';

async function main() {
	console.log('\n═══ SEED: Withdrawal + Rate Limit Tests ═══\n');
	await truncateAll();
	await seedTokens();
	await seedAdmin();
	const userId = await seedDemoUser();
	await seedFeeSchedule();
	await seedApprovalRules();

	await seedWallets(userId, {
		USDT: { amount: '5000.00000000', usd: '5000.00' }
	});

	await db.insert(bankAccountTable).values({
		userId,
		bankName: 'Test Bank',
		last4: '4242',
		type: 'checking',
		isDefault: true,
		status: 'approved' as const
	});
	console.log('✓ Bank account: Test Bank ****4242 (approved)');

	await verifyLedger(userId);
	console.log('Ready for tests:');
	console.log('  1. Withdraw 500 USDT (auto-approved — under $10K)');
	console.log('  2. Withdraw 100 USDT × 5 rapidly (test rate limit on 6th)');
	console.log('');
	exit();
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});
