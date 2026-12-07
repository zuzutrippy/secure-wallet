// src/lib/server/db/seed.ts
//
// LEDGER ENGINE TEST SEED
// -----------------------
// Every financial number in this file is chosen for easy mental math.
// Wallet balances are provably correct: SUM(ledger_entry.amount) === wallet.amount.
//
// Verification table (printed at end):
//
//   Token  | Deposits  | Debits    | Wallet    | Ledger SUM | Match?
//   -------|-----------|-----------|-----------|------------|-------
//   BTC    | +1.00     |           | 1.00      | 1.00       | ✓
//   ETH    | +15.00    | -2 -3     | 10.00     | 10.00      | ✓
//   SOL    | +60.00    | -10       | 50.00     | 50.00      | ✓
//   USDT   | +5000.00  |           | 5000.00   | 5000.00    | ✓
//
// Plus: 1 pending-review ETH send (1.00) with hold — no ledger entry.
//       Available ETH = 10.00 - 1.00 = 9.00
//
// Test flows ready out of the box:
//   1. Send ETH/BTC       → debit + ledger entry
//   2. Swap ETH→BTC       → debit FROM + credit TO + 2 entries
//   3. Stake SOL           → debit + stake_position
//   4. Claim rewards       → credit + ledger entry (instant, no gate)
//   5. Unstake SOL         → pending-review → admin approve → credit + entry
//   6. Withdraw USDT       → debit + withdrawal_request
//   7. Admin approve hold  → debit + releaseHold + ledger entry
//   8. Admin reject hold   → releaseHold only, no entry
//   9. SQL: SELECT SUM(amount) vs wallet.amount → should match

import 'dotenv/config';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import {
	account,
	adminApprovalRule,
	appSetting,
	bankAccount as bankAccountTable,
	domainEvent,
	feeSchedule,
	kycRecord,
	kycTier as kycTierTable,
	ledgerEntry,
	notification,
	pendingHold,
	session,
	stakeOption,
	stakePosition,
	supportedToken,
	supportTicket,
	transaction,
	user,
	userProfile,
	userSettings,
	userWallet,
	verification,
	withdrawalRequest
} from './schema';
import feeDefaults from '../core/feeDefaults.json';
import {
	tokens,
	stakeOptions,
	supportTickets,
	kycTiers,
	kycData,
	appNotification
} from '../../data/referenceData';
import { adminUsers } from '../../data/adminMockData';

const client = postgres(process.env.DATABASE_URL!);
const db = drizzle(client, {
	schema: {
		account,
		adminApprovalRule,
		bankAccount: bankAccountTable,
		domainEvent,
		kycRecord,
		kycTier: kycTierTable,
		ledgerEntry,
		notification,
		pendingHold,
		session,
		stakeOption,
		stakePosition,
		supportedToken,
		supportTicket,
		transaction,
		user,
		userProfile,
		userSettings,
		userWallet,
		verification,
		withdrawalRequest
	}
});

const auth = betterAuth({
	database: drizzleAdapter(db, {
		provider: 'pg',
		schema: { user, session, account, verification }
	}),
	baseURL: process.env.BETTER_AUTH_URL,
	secret: process.env.BETTER_AUTH_SECRET,
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: false,
		minPasswordLength: 6
	},
	session: {
		expiresIn: 60 * 60 * 24 * 7,
		updateAge: 60 * 60 * 24,
		cookieCache: { enabled: true, maxAge: 60 * 5 }
	},
	advanced: {
		database: { generateId: () => crypto.randomUUID() }
	}
});

// ============ Tables to truncate (FK-safe order) ============

const APP_TABLES = [
	'app_setting',
	'domain_event',
	'ledger_entry',
	'notification',
	'ticket_message',
	'support_ticket',
	'pending_hold',
	'withdrawal_request',
	'bank_account',
	'stake_position',
	'stake_option',
	'transaction',
	'user_wallet',
	'user_settings',
	'kyc_record',
	'kyc_tier',
	'supported_token',
	'admin_approval_rule',
	'audit_log',
	'fee_schedule',
	'user_profile',
	'verification',
	'session',
	'account',
	'user'
];

// ============ Test Data — Round Numbers for Ledger Verification ============

/**
 * WALLET BALANCES
 *
 * Only 4 tokens have non-zero balances. Every balance is provable
 * from the ledger entries below. All other tokens start at 0.
 */
const WALLET_AMOUNTS: Record<string, { amount: string; usd: string }> = {
	BTC: { amount: '1.00000000', usd: '100000.00' },
	ETH: { amount: '10.00000000', usd: '20000.00' },
	SOL: { amount: '50.00000000', usd: '7500.00' },
	USDT: { amount: '5000.00000000', usd: '5000.00' }
};

/**
 * TRANSACTION + LEDGER HISTORY
 *
 * Each entry creates a transaction record AND a matching ledger entry.
 * The amounts chain: each entry's balanceAfter = previous + this amount.
 *
 * ETH chain:  +15.00 → -2.00 → -3.00 = 10.00  ✓
 * BTC chain:  +1.00 = 1.00  ✓
 * SOL chain:  +60.00 → -10.00 = 50.00  ✓
 * USDT chain: +5000.00 = 5000.00  ✓
 */
interface SeedTransaction {
	id: string;
	type: 'send' | 'receive' | 'swap' | 'stake' | 'unstake' | 'withdrawal' | 'deposit';
	status: 'confirmed' | 'pending' | 'pending-review' | 'approved' | 'rejected';
	token: string;
	amount: string;
	amountUSD: string;
	fee: string;
	feeUSD: string;
	from: string;
	to: string;
	date: string;
	// Ledger entry fields
	ledgerAmount: string;       // signed: negative for debits
	ledgerBalanceAfter: string; // running balance after this entry
	ledgerType: 'debit' | 'credit';
}

const SEED_TRANSACTIONS: SeedTransaction[] = [
	// ---- BTC ----
	{
		id: 'test-btc-deposit',
		type: 'deposit',
		status: 'confirmed',
		token: 'BTC',
		amount: '1.00000000',
		amountUSD: '100000.00',
		fee: '0',
		feeUSD: '0',
		from: 'external',
		to: 'bc1q-test-btc-address',
		date: '2026-01-10T10:00:00Z',
		ledgerAmount: '1.00000000',
		ledgerBalanceAfter: '1.00000000',
		ledgerType: 'credit'
	},

	// ---- ETH ----
	{
		id: 'test-eth-deposit',
		type: 'deposit',
		status: 'confirmed',
		token: 'ETH',
		amount: '15.00000000',
		amountUSD: '30000.00',
		fee: '0',
		feeUSD: '0',
		from: 'external',
		to: '0x742d-test-eth-address',
		date: '2026-01-15T10:00:00Z',
		ledgerAmount: '15.00000000',
		ledgerBalanceAfter: '15.00000000',
		ledgerType: 'credit'
	},
	{
		id: 'test-eth-send-1',
		type: 'send',
		status: 'confirmed',
		token: 'ETH',
		amount: '2.00000000',
		amountUSD: '4000.00',
		fee: '0',
		feeUSD: '0',
		from: '0x742d-test-eth-address',
		to: '0xaaaa-recipient-1',
		date: '2026-02-01T14:00:00Z',
		ledgerAmount: '-2.00000000',
		ledgerBalanceAfter: '13.00000000',
		ledgerType: 'debit'
	},
	{
		id: 'test-eth-send-2',
		type: 'send',
		status: 'confirmed',
		token: 'ETH',
		amount: '3.00000000',
		amountUSD: '6000.00',
		fee: '0',
		feeUSD: '0',
		from: '0x742d-test-eth-address',
		to: '0xbbbb-recipient-2',
		date: '2026-02-15T16:00:00Z',
		ledgerAmount: '-3.00000000',
		ledgerBalanceAfter: '10.00000000',
		ledgerType: 'debit'
	},

	// ---- SOL ----
	{
		id: 'test-sol-deposit',
		type: 'deposit',
		status: 'confirmed',
		token: 'SOL',
		amount: '60.00000000',
		amountUSD: '9000.00',
		fee: '0',
		feeUSD: '0',
		from: 'external',
		to: '7xKX-test-sol-address',
		date: '2026-01-20T10:00:00Z',
		ledgerAmount: '60.00000000',
		ledgerBalanceAfter: '60.00000000',
		ledgerType: 'credit'
	},
	{
		id: 'test-sol-stake',
		type: 'stake',
		status: 'confirmed',
		token: 'SOL',
		amount: '10.00000000',
		amountUSD: '1500.00',
		fee: '0',
		feeUSD: '0',
		from: '7xKX-test-sol-address',
		to: 'staking-pool',
		date: '2026-03-01T09:00:00Z',
		ledgerAmount: '-10.00000000',
		ledgerBalanceAfter: '50.00000000',
		ledgerType: 'debit'
	},

	// ---- USDT ----
	{
		id: 'test-usdt-deposit',
		type: 'deposit',
		status: 'confirmed',
		token: 'USDT',
		amount: '5000.00000000',
		amountUSD: '5000.00',
		fee: '0',
		feeUSD: '0',
		from: 'external',
		to: '0x742d-test-usdt-address',
		date: '2026-01-12T10:00:00Z',
		ledgerAmount: '5000.00000000',
		ledgerBalanceAfter: '5000.00000000',
		ledgerType: 'credit'
	}
];

/**
 * PENDING-REVIEW TRANSACTION
 *
 * This send has no ledger entry — funds are held, not moved.
 * Admin can approve (creates ledger debit + releases hold)
 * or reject (releases hold only, no ledger entry).
 *
 * Available ETH after hold: 10.00 - 1.00 = 9.00
 */
const PENDING_SEND = {
	id: 'test-eth-pending',
	type: 'send' as const,
	status: 'pending-review' as const,
	token: 'ETH',
	amount: '1.00000000',
	amountUSD: '2000.00',
	fee: '0',
	feeUSD: '0',
	from: '0x742d-test-eth-address',
	to: '0xcccc-pending-recipient',
	date: '2026-04-01T12:00:00Z',
	holdAmount: '1.00000000'
};

// ============ Seed Functions ============

async function truncateAll() {
	const list = APP_TABLES.map((t) => `"${t}"`).join(', ');
	await db.execute(sql.raw(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`));
	console.log('✓ Truncated all tables');
}

async function seedReferenceTables() {
	await db.insert(supportedToken).values(
		tokens.map((t, i) => ({
			symbol: t.symbol,
			name: t.name,
			price: String(t.price),
			change24h: String(t.change24h),
			change7d: String(t.change7d),
			color: t.color,
			icon: t.icon,
			marketCap: t.marketCap,
			volume24h: t.volume24h,
			circulatingSupply: t.circulatingSupply,
			maxSupply: t.maxSupply,
			ath: t.ath,
			sortOrder: i
		}))
	);
	console.log(`✓ Seeded supported_token (${tokens.length})`);

	await db.insert(kycTierTable).values(
		kycTiers.map((t) => ({
			tier: t.tier,
			name: t.name,
			requirements: t.requirements,
			limits: t.limits as Record<string, unknown>
		}))
	);
	console.log(`✓ Seeded kyc_tier (${kycTiers.length})`);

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
	console.log(`✓ Seeded stake_option (${stakeOptions.length})`);
}

async function createAuthAccount(email: string, password: string, name: string): Promise<string> {
	const response = await auth.api.signUpEmail({
		body: { email, password, name },
		asResponse: true
	});
	if (!response.ok) {
		const body = await response.text();
		throw new Error(`signUpEmail failed for ${email}: ${response.status} ${body}`);
	}
	const body = (await response.json()) as { user: { id: string } };
	return body.user.id;
}

async function seedAdmin(): Promise<string> {
	const id = await createAuthAccount('admin@cypherwallet.com', 'admin123', 'Admin User');
	await db.insert(userProfile).values({
		userId: id,
		role: 'super_admin',
		status: 'active',
		avatar: 'AU',
		country: 'United States'
	});
	await db.insert(userSettings).values({ userId: id });
	console.log(`✓ Created admin account (${id})`);
	return id;
}

async function seedDemoUser(): Promise<string> {
	const id = await createAuthAccount('a.mitchell@protonmail.com', 'demo123', 'Hanz Golden');

	await db.insert(userProfile).values({
		userId: id,
		role: 'user',
		status: 'active',
		avatar: 'HG',
		country: 'United States',
		twoFactorEnabled: true,
		recoveryConfigured: true,
		dailyWithdrawalLimit: '50000',
		monthlyWithdrawalLimit: '200000',
		dailyWithdrawalUsed: '0',
		monthlyWithdrawalUsed: '0'
	});

	await db.insert(kycRecord).values({
		userId: id,
		currentTier: kycData.currentTier,
		status: kycData.status,
		submittedAt: kycData.submittedAt ? new Date(kycData.submittedAt) : null,
		verifiedAt: kycData.verifiedAt ? new Date(kycData.verifiedAt) : null,
		docIdFront: kycData.documents.idFront,
		docIdBack: kycData.documents.idBack,
		docProofOfAddress: kycData.documents.proofOfAddress,
		docSelfie: kycData.documents.selfie,
		docBankStatement: kycData.documents.bankStatement,
		fullName: kycData.personalInfo.fullName,
		dateOfBirth: kycData.personalInfo.dateOfBirth,
		nationality: kycData.personalInfo.nationality,
		address: kycData.personalInfo.address,
		personalInfoCompleted: kycData.personalInfo.completed
	});

	await db.insert(userSettings).values({ userId: id });

	// ---- Wallets: all tokens, round test amounts ----
	await db.insert(userWallet).values(
		tokens.map((t) => {
			const override = WALLET_AMOUNTS[t.symbol];
			return {
				userId: id,
				tokenSymbol: t.symbol,
				amount: override?.amount ?? '0.00000000',
				amountUSD: override?.usd ?? '0.00',
				address: t.address
			};
		})
	);
	console.log(`✓ Seeded wallets — BTC: 1.00, ETH: 10.00, SOL: 50.00, USDT: 5000.00, rest: 0`);

	// ---- Transactions + Ledger Entries (confirmed history) ----
	const insertedTxs = await db
		.insert(transaction)
		.values(
			SEED_TRANSACTIONS.map((t) => ({
				userId: id,
				type: t.type,
				status: t.status,
				token: t.token,
				amount: t.amount,
				amountUSD: t.amountUSD,
				fromAddress: t.from,
				toAddress: t.to,
				fee: t.fee,
				feeUSD: t.feeUSD,
				date: new Date(t.date)
			}))
		)
		.returning({ id: transaction.id });

	await db.insert(ledgerEntry).values(
		SEED_TRANSACTIONS.map((t, i) => ({
			userId: id,
			token: t.token,
			amount: t.ledgerAmount,
			balanceAfter: t.ledgerBalanceAfter,
			transactionId: insertedTxs[i].id,
			entryType: t.ledgerType,
			createdAt: new Date(t.date)
		}))
	);
	console.log(`✓ Seeded ${SEED_TRANSACTIONS.length} transactions + ${SEED_TRANSACTIONS.length} ledger entries`);

	// ---- Pending-review send + hold (no ledger entry) ----
	const [pendingTx] = await db
		.insert(transaction)
		.values({
			userId: id,
			type: PENDING_SEND.type,
			status: PENDING_SEND.status,
			token: PENDING_SEND.token,
			amount: PENDING_SEND.amount,
			amountUSD: PENDING_SEND.amountUSD,
			fromAddress: PENDING_SEND.from,
			toAddress: PENDING_SEND.to,
			fee: PENDING_SEND.fee,
			feeUSD: PENDING_SEND.feeUSD,
			date: new Date(PENDING_SEND.date)
		})
		.returning({ id: transaction.id });

	await db.insert(pendingHold).values({
		transactionId: pendingTx.id,
		userId: id,
		token: PENDING_SEND.token,
		amount: PENDING_SEND.holdAmount
	});
	console.log(`✓ Seeded pending-review ETH send (1.00) + hold — available ETH: 9.00`);

	// ---- Stake position (linked to SOL stake tx) ----
	const solStakeTxIndex = SEED_TRANSACTIONS.findIndex((t) => t.id === 'test-sol-stake');
	const solStakeTxId = insertedTxs[solStakeTxIndex].id;

	await db.insert(stakePosition).values({
		userId: id,
		transactionId: solStakeTxId,
		token: 'SOL',
		amount: '10.00000000',
		amountUSD: '1500.00',
		apy: '6.2',
		rewardsEarned: '0',
		rewardsUSD: '0',
		stakedSince: new Date('2026-03-01T09:00:00Z'),
		lockPeriod: 'Flexible',
		status: 'active'
	});
	console.log(`✓ Seeded stake_position — 10.00 SOL, active, flexible`);

	// ---- Bank account (approved — ready for withdrawal testing) ----
	await db.insert(bankAccountTable).values({
		userId: id,
		bankName: 'Test National Bank',
		last4: '4242',
		type: 'checking',
		isDefault: true,
		status: 'approved' as const
	});
	console.log(`✓ Seeded bank_account — approved, ready for withdrawals`);

	// ---- Support tickets (keep for UI completeness) ----
	await db.insert(supportTicket).values(
		supportTickets.map((t) => ({
			displayId: t.id,
			userId: id,
			subject: t.subject,
			message: t.message,
			priority: t.priority,
			status: t.status,
			lastResponse: t.lastResponse ?? null,
			responseCount: t.responseCount,
			createdAt: new Date(t.createdAt)
		}))
	);
	console.log(`✓ Seeded support_ticket (${supportTickets.length})`);

	// ---- Notifications ----
	await db.insert(notification).values(
		appNotification.map((n) => ({
			userId: id,
			type: n.type,
			title: n.title,
			message: n.message,
			read: n.read
		}))
	);
	console.log(`✓ Seeded notification (${appNotification.length})`);

	console.log(`✓ Created demo user account (${id})`);
	return id;
}

async function seedAdminUsers() {
	for (const u of adminUsers) {
		await db.insert(user).values({
			id: u.id,
			name: u.name,
			email: u.email,
			emailVerified: true,
			createdAt: new Date(u.joinDate),
			updatedAt: new Date(u.lastActive)
		});
		await db.insert(userProfile).values({
			userId: u.id,
			role: 'user',
			status: u.status,
			avatar: u.avatar,
			country: u.country,
			memberSince: new Date(u.joinDate),
			lastLogin: new Date(u.lastActive)
		});
		await db.insert(kycRecord).values({
			userId: u.id,
			currentTier: u.kycTier,
			status: u.kycStatus,
			fullName: u.name,
			personalInfoCompleted: u.kycStatus === 'verified'
		});
	}
	console.log(`✓ Seeded ${adminUsers.length} additional admin users`);
}

async function seedFeeSchedule() {
	for (const entry of feeDefaults) {
		const [existing] = await db
			.select({ id: feeSchedule.id })
			.from(feeSchedule)
			.where(eq(feeSchedule.type, entry.type))
			.limit(1);

		if (!existing) {
			await db.insert(feeSchedule).values(entry);
		}
	}
	console.log(`✓ Seeded fee_schedule (${feeDefaults.length})`);
}

async function seedAppSettings() {
	await db.insert(appSetting).values([
		{ key: 'buyCryptoEnabled', value: 'false', description: 'Global toggle for Buy Crypto feature' }
	]).onConflictDoNothing();
	console.log('✓ App settings seeded');
}

async function seedApprovalRules() {
	await db.insert(adminApprovalRule).values([
		{
			name: 'High Value Transaction',
			description: 'Any transaction over $10,000 USD',
			minAmountUSD: '10000',
			enabled: true
		},
		{
			name: 'New Account Guard',
			description: 'Any transaction from accounts less than 7 days old',
			newUserDays: 7,
			enabled: true
		},
		{
			name: 'Unverified User',
			description: 'Withdrawals from users with KYC tier below 2',
			txType: 'withdrawal',
			kycTierBelow: 2,
			enabled: true
		},
		{
			name: 'Large Withdrawal',
			description: 'Any withdrawal over $25,000 USD',
			txType: 'withdrawal',
			minAmountUSD: '25000',
			enabled: true
		}
	]);
	console.log('✓ Seeded admin_approval_rule (4)');
}

// ============ Verification ============

async function verifyLedger() {
	console.log('\n── Ledger Verification ──');

	const results = await db.execute(sql.raw(`
		SELECT 
			uw.token_symbol AS token,
			uw.amount AS wallet,
			COALESCE(SUM(le.amount), 0) AS ledger_sum,
			COALESCE(SUM(ph.amount), 0) AS holds,
			uw.amount - COALESCE(SUM(le.amount), 0) AS drift
		FROM user_wallet uw
		LEFT JOIN ledger_entry le ON le.user_id = uw.user_id AND le.token = uw.token_symbol
		LEFT JOIN (
			SELECT user_id, token, SUM(amount) AS amount 
			FROM pending_hold GROUP BY user_id, token
		) ph ON ph.user_id = uw.user_id AND ph.token = uw.token_symbol
		WHERE CAST(uw.amount AS numeric) > 0
		GROUP BY uw.token_symbol, uw.amount, ph.amount
		ORDER BY uw.token_symbol
	`));

	console.log('');
	console.log('  Token  | Wallet       | Ledger SUM   | Holds  | Drift  | Status');
	console.log('  -------|--------------|--------------|--------|--------|-------');

	for (const row of results as any[]) {
		const token = String(row.token).padEnd(6);
		const wallet = parseFloat(row.wallet).toFixed(2).padStart(12);
		const ledger = parseFloat(row.ledger_sum).toFixed(2).padStart(12);
		const holds = parseFloat(row.holds).toFixed(2).padStart(6);
		const drift = parseFloat(row.drift).toFixed(2).padStart(6);
		const status = parseFloat(row.drift) === 0 ? '  ✓' : '  ✗ MISMATCH';
		console.log(`  ${token} | ${wallet} | ${ledger} | ${holds} | ${drift} | ${status}`);
	}

	console.log('');

	const ledgerCount = await db.execute(sql.raw(`SELECT COUNT(*) AS count FROM ledger_entry`));
	const holdCount = await db.execute(sql.raw(`SELECT COUNT(*) AS count FROM pending_hold`));
	const txCount = await db.execute(sql.raw(`SELECT COUNT(*) AS count FROM transaction`));
	console.log(`  Ledger entries: ${(ledgerCount as any[])[0].count}`);
	console.log(`  Pending holds:  ${(holdCount as any[])[0].count}`);
	console.log(`  Transactions:   ${(txCount as any[])[0].count}`);
	console.log('');
}

// ============ Main ============

async function main() {
	console.log('Seeding database (ledger test data)...\n');
	await truncateAll();
	await seedReferenceTables();
	await seedAdmin();
	await seedDemoUser();
	await seedAdminUsers();
	await seedApprovalRules();
	await seedFeeSchedule();
	await seedAppSettings();
	await verifyLedger();
	console.log('✓ Seed complete\n');
	process.exit(0);
}

main().catch((err) => {
	console.error('Seed failed:', err);
	process.exit(1);
});