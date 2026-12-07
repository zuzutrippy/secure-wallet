// src/lib/server/db/seeds/seed-test-stake.ts
//
// TEST: Stake flows — create stake, claim rewards, unstake, admin approve unstake
//
// Starting state:
//   SOL: 90.00 (deposit 100, stake debit -10 = 90)
//   Active stake position: 10 SOL, staked 60 days ago (has accrued rewards)
//   No holds, no pending transactions
//
import {
	truncateAll,
	seedAdmin,
	seedDemoUser,
	seedTokens,
	seedFeeSchedule,
	seedApprovalRules,
	verifyLedger,
	exit,
	db,
	stakeOption,
	stakePosition,
	transaction,
	ledgerEntry,
	userWallet,
	stakeOptions
} from './test-base';

async function main() {
	console.log('\n═══ SEED: Stake Tests ═══\n');
	await truncateAll();
	await seedTokens();
	await seedAdmin();
	const userId = await seedDemoUser();
	await seedFeeSchedule();
	await seedApprovalRules();

	// Seed stake options
	await db.insert(stakeOption).values(
		stakeOptions.map((o) => ({
			token: o.token,
			apy: String(o.apy),
			grossAPY: o.grossAPY != null ? String(o.grossAPY) : null,
			commission: String(o.commission ?? 10),
			minStake: o.minStake,
			lockPeriod: o.lockPeriod,
			available: o.available
		}))
	);
	console.log(`✓ Stake options (${stakeOptions.length})`);

	// SOL wallet: deposit 100, then stake debit of 10 = net 90
	await db.insert(userWallet).values({
		userId,
		tokenSymbol: 'SOL',
		amount: '90.00000000',
		amountUSD: '13500.00',
		address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'
	});

	// Deposit transaction + ledger entry
	const [depositTx] = await db
		.insert(transaction)
		.values({
			userId,
			type: 'deposit',
			status: 'confirmed',
			token: 'SOL',
			amount: '100.00000000',
			amountUSD: '15000.00',
			fromAddress: 'seed-deposit',
			toAddress: '',
			fee: '0',
			feeUSD: '0',
			date: new Date('2026-01-01T00:00:00Z')
		})
		.returning({ id: transaction.id });

	await db.insert(ledgerEntry).values({
		userId,
		token: 'SOL',
		amount: '100.00000000',
		balanceAfter: '100.00000000',
		transactionId: depositTx.id,
		entryType: 'credit',
		createdAt: new Date('2026-01-01T00:00:00Z')
	});

	// Stake transaction + ledger debit + position
	const stakedDate = new Date(Date.now() - 60 * 86_400_000); // 60 days ago
	const [stakeTx] = await db
		.insert(transaction)
		.values({
			userId,
			type: 'stake',
			status: 'confirmed',
			token: 'SOL',
			amount: '10.00000000',
			amountUSD: '1500.00',
			fromAddress: '',
			toAddress: 'staking-pool',
			fee: '0',
			feeUSD: '0',
			date: stakedDate
		})
		.returning({ id: transaction.id });

	await db.insert(ledgerEntry).values({
		userId,
		token: 'SOL',
		amount: '-10.00000000',
		balanceAfter: '90.00000000',
		transactionId: stakeTx.id,
		entryType: 'debit',
		createdAt: stakedDate
	});

	await db.insert(stakePosition).values({
		userId,
		transactionId: stakeTx.id,
		token: 'SOL',
		amount: '10.00000000',
		amountUSD: '1500.00',
		apy: '6.2',
		rewardsEarned: '0',
		rewardsUSD: '0',
		stakedSince: stakedDate,
		lockPeriod: 'Flexible',
		status: 'active'
	});
	console.log('✓ Active SOL stake: 10.00, staked 60 days ago, 6.2% APY');

	// Also add zero-balance wallets for all other tokens
	const { tokens } = await import('../../../data/referenceData');
	for (const t of tokens) {
		if (t.symbol === 'SOL') continue;
		await db
			.insert(userWallet)
			.values({
				userId,
				tokenSymbol: t.symbol,
				amount: '0.00000000',
				amountUSD: '0.00',
				address: t.address
			})
			.onConflictDoNothing();
	}

	await verifyLedger(userId);
	console.log('Ready for tests:');
	console.log('  1. Stake 20 SOL (auto-approved — under $10K)');
	console.log('  2. Claim rewards on the 10 SOL position (~60 days accrued)');
	console.log('  3. Unstake the 10 SOL position (always held for admin)');
	console.log('  4. Admin approve the unstake');
	console.log('');
	exit();
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});
