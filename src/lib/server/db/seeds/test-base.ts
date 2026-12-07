// src/lib/server/db/seeds/test-base.ts
import 'dotenv/config';
import { sql } from 'drizzle-orm';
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
} from '../schema';
import feeDefaults from '../../core/feeDefaults.json';
import { tokens, stakeOptions } from '../../../data/referenceData';

const client = postgres(process.env.DATABASE_URL!);
export const db = drizzle(client, {
	schema: {
		account,
		adminApprovalRule,
		appSetting,
		bankAccount: bankAccountTable,
		domainEvent,
		feeSchedule,
		kycRecord,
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

// Re-export schema tables that seeds need
export {
	adminApprovalRule,
	appSetting,
	bankAccountTable,
	feeSchedule,
	ledgerEntry,
	notification,
	stakeOption,
	stakePosition,
	supportedToken,
	transaction,
	userProfile,
	userSettings,
	userWallet,
	withdrawalRequest
};
export { tokens, stakeOptions, feeDefaults };
export { sql };

// ============ Shared Functions ============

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

export async function truncateAll() {
	const list = APP_TABLES.map((t) => `"${t}"`).join(', ');
	await db.execute(sql.raw(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`));
	console.log('✓ Truncated all tables');
}

export async function createAccount(email: string, password: string, name: string): Promise<string> {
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

export async function seedAdmin(): Promise<string> {
	const id = await createAccount('vlad@surewindows.com', 'admin123', 'Admin User');
	await db.insert(userProfile).values({
		userId: id,
		role: 'super_admin',
		status: 'active',
		avatar: 'AU',
		country: 'United States',
		memberSince: new Date(Date.now() - 90 * 86_400_000)
	});
	await db.insert(userSettings).values({ userId: id });
	console.log(`✓ Admin: vlad@surewindows.com / admin123 (${id.slice(0, 8)})`);
	return id;
}

export async function seedDemoUser(): Promise<string> {
	const id = await createAccount('superseosam88@zoho.com', 'demo123', 'Hanz Golden');
	await db.insert(userProfile).values({
		userId: id,
		role: 'user',
		status: 'active',
		avatar: 'HG',
		country: 'United States',
		twoFactorEnabled: false,
		recoveryConfigured: false,
		dailyWithdrawalLimit: '50000',
		monthlyWithdrawalLimit: '200000',
		dailyWithdrawalUsed: '0',
		monthlyWithdrawalUsed: '0',
		// 30 days old — past the New Account Guard threshold
		memberSince: new Date(Date.now() - 30 * 86_400_000)
	});
	await db.insert(userSettings).values({ userId: id });
	console.log(`✓ Demo: superseosam88@zoho.com / demo123 (${id.slice(0, 8)})`);
	return id;
}

export async function seedTokens() {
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
	console.log(`✓ Tokens (${tokens.length})`);
}

export async function seedFeeSchedule() {
	for (const entry of feeDefaults) {
		await db.insert(feeSchedule).values(entry);
	}
	console.log(`✓ Fee schedule (${feeDefaults.length})`);
}

export async function seedApprovalRules() {
	await db.insert(adminApprovalRule).values([
		{
			name: 'High Value Transaction',
			description: 'Any transaction over $10,000 USD',
			minAmountUSD: '10000',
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
	console.log('✓ Approval rules (High Value $10K, Large Withdrawal $25K)');
}

/**
 * Create wallets for a user with matching ledger entries.
 * Only creates wallets for tokens with non-zero amounts.
 * All tokens get a wallet row (zero-balance ones too).
 */
export async function seedWallets(
	userId: string,
	balances: Record<string, { amount: string; usd: string }>
) {
	// All token wallets (most at zero)
	await db.insert(userWallet).values(
		tokens.map((t) => {
			const override = balances[t.symbol];
			return {
				userId,
				tokenSymbol: t.symbol,
				amount: override?.amount ?? '0.00000000',
				amountUSD: override?.usd ?? '0.00',
				address: t.address
			};
		})
	);

	// Deposit transactions + ledger entries for non-zero wallets
	const nonZero = Object.entries(balances).filter(([, v]) => parseFloat(v.amount) > 0);
	if (nonZero.length > 0) {
		const txs = await db
			.insert(transaction)
			.values(
				nonZero.map(([symbol, v]) => ({
					userId,
					type: 'deposit' as const,
					status: 'confirmed' as const,
					token: symbol,
					amount: v.amount,
					amountUSD: v.usd,
					fromAddress: 'seed-deposit',
					toAddress: '',
					fee: '0',
					feeUSD: '0',
					date: new Date('2026-01-01T00:00:00Z')
				}))
			)
			.returning({ id: transaction.id });

		await db.insert(ledgerEntry).values(
			nonZero.map(([symbol, v], i) => ({
				userId,
				token: symbol,
				amount: v.amount,
				balanceAfter: v.amount,
				transactionId: txs[i].id,
				entryType: 'credit' as const,
				createdAt: new Date('2026-01-01T00:00:00Z')
			}))
		);
	}

	const labels = Object.entries(balances).map(([s, v]) => `${s}: ${v.amount}`).join(', ');
	console.log(`✓ Wallets + ledger: ${labels}`);
}

export async function verifyLedger(userId: string) {
	const results = await db.execute(sql.raw(`
		SELECT uw.token_symbol AS token, uw.amount AS wallet,
			COALESCE(SUM(le.amount), 0) AS ledger,
			uw.amount - COALESCE(SUM(le.amount), 0) AS drift
		FROM user_wallet uw
		LEFT JOIN ledger_entry le ON le.user_id = uw.user_id AND le.token = uw.token_symbol
		WHERE uw.user_id = '${userId}' AND CAST(uw.amount AS numeric) > 0
		GROUP BY uw.token_symbol, uw.amount
		ORDER BY uw.token_symbol
	`));
	console.log('\n── Ledger Verification ──');
	for (const row of results as unknown as Array<{ token: string; wallet: string; ledger: string; drift: string }>) {
		const d = parseFloat(row.drift);
		console.log(`  ${row.token}: wallet=${parseFloat(row.wallet).toFixed(2)}, ledger=${parseFloat(row.ledger).toFixed(2)}, drift=${d.toFixed(2)} ${d === 0 ? '✓' : '✗ MISMATCH'}`);
	}
	console.log('');
}

export function exit() {
	process.exit(0);
}
