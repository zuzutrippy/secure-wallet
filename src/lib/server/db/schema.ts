// src/lib/server/db/schema.ts
import {
	pgTable,
	pgEnum,
	text,
	integer,
	boolean,
	timestamp,
	decimal,
	json,
	jsonb,
	uniqueIndex
} from 'drizzle-orm/pg-core';

const uuid = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());

// ============ Enums ============

export const userRoleEnum = pgEnum('user_role', ['user', 'admin', 'super_admin']);
export const userStatusEnum = pgEnum('user_status', ['pending', 'active', 'suspended', 'banned']);
export const kycStatusEnum = pgEnum('kyc_status', ['not-started', 'pending', 'verified', 'rejected']);
export const txStatusEnum = pgEnum('tx_status', [
	'pending',
	'confirmed',
	'failed',
	'completed',
	'pending-review',
	'approved',
	'rejected',
	'flagged'
]);
export const txTypeEnum = pgEnum('tx_type', [
	'send',
	'receive',
	'swap',
	'stake',
	'unstake',
	'withdrawal',
	'deposit'
]);
export const ticketStatusEnum = pgEnum('ticket_status', ['open', 'in-progress', 'resolved', 'closed']);
export const ticketPriorityEnum = pgEnum('ticket_priority', ['low', 'medium', 'high']);
export const stakeStatusEnum = pgEnum('stake_status', ['pending', 'active', 'unstaking', 'completed']);
export const notifTypeEnum = pgEnum('notif_type', ['transaction', 'security', 'system']);
export const docStatusEnum = pgEnum('doc_status', ['not-uploaded', 'uploaded', 'verified', 'rejected']);
export const bankStatusEnum = pgEnum('bank_status', ['pending', 'approved', 'rejected']);
export const ledgerTypeEnum = pgEnum('ledger_type', ['debit', 'credit', 'hold', 'release', 'refund']);
export const eventStatusEnum = pgEnum('event_status', ['processing', 'completed', 'failed']);

// ============ Better Auth tables ============

export const user = pgTable('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: boolean('email_verified').notNull().default(false),
	image: text('image'),
	twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const twoFactor = pgTable('two_factor', {
	id: text('id').primaryKey(),
	secret: text('secret').notNull(),
	backupCodes: text('backup_codes').notNull(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	verified: boolean('verified').notNull().default(true)
});

export const walletAddress = pgTable('wallet_address', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	address: text('address').notNull(),
	chainId: integer('chain_id').notNull(),
	isPrimary: boolean('is_primary').notNull().default(false),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const session = pgTable('session', {
	id: text('id').primaryKey(),
	expiresAt: timestamp('expires_at').notNull(),
	token: text('token').notNull().unique(),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow(),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' })
});

export const account = pgTable('account', {
	id: text('id').primaryKey(),
	accountId: text('account_id').notNull(),
	providerId: text('provider_id').notNull(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	accessToken: text('access_token'),
	refreshToken: text('refresh_token'),
	idToken: text('id_token'),
	accessTokenExpiresAt: timestamp('access_token_expires_at'),
	refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
	scope: text('scope'),
	password: text('password'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const verification = pgTable('verification', {
	id: text('id').primaryKey(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull(),
	expiresAt: timestamp('expires_at').notNull(),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

// ============ App tables ============

export const userProfile = pgTable('user_profile', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: 'cascade' }),
	role: userRoleEnum('role').notNull().default('user'),
	status: userStatusEnum('status').notNull().default('active'),
	avatar: text('avatar').notNull().default(''),
	country: text('country'),
	memberSince: timestamp('member_since').notNull().defaultNow(),
	twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
	recoveryConfigured: boolean('recovery_configured').notNull().default(false),
	buyCryptoEnabled: boolean('buy_crypto_enabled').notNull().default(false),
	lastLogin: timestamp('last_login'),
	dailyWithdrawalLimit: decimal('daily_withdrawal_limit', { precision: 20, scale: 2 }).notNull().default('0'),
	monthlyWithdrawalLimit: decimal('monthly_withdrawal_limit', { precision: 20, scale: 2 }).notNull().default('0'),
	dailyWithdrawalUsed: decimal('daily_withdrawal_used', { precision: 20, scale: 2 }).notNull().default('0'),
	monthlyWithdrawalUsed: decimal('monthly_withdrawal_used', { precision: 20, scale: 2 }).notNull().default('0'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const kycTier = pgTable('kyc_tier', {
	tier: integer('tier').primaryKey(),
	name: text('name').notNull(),
	requirements: json('requirements').$type<string[]>().notNull(),
	limits: json('limits').$type<Record<string, unknown>>().notNull()
});

export const kycRecord = pgTable('kyc_record', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: 'cascade' }),
	currentTier: integer('current_tier').notNull().default(0),
	status: kycStatusEnum('status').notNull().default('not-started'),
	submittedAt: timestamp('submitted_at'),
	verifiedAt: timestamp('verified_at'),
	docIdFront: docStatusEnum('doc_id_front').notNull().default('not-uploaded'),
	docIdFrontKey: text('doc_id_front_key'),
	docIdBack: docStatusEnum('doc_id_back').notNull().default('not-uploaded'),
	docIdBackKey: text('doc_id_back_key'),
	docProofOfAddress: docStatusEnum('doc_proof_of_address').notNull().default('not-uploaded'),
	docProofOfAddressKey: text('doc_proof_of_address_key'),
	docSelfie: docStatusEnum('doc_selfie').notNull().default('not-uploaded'),
	docSelfieKey: text('doc_selfie_key'),
	docBankStatement: docStatusEnum('doc_bank_statement').notNull().default('not-uploaded'),
	docBankStatementKey: text('doc_bank_statement_key'),
	fullName: text('full_name'),
	dateOfBirth: text('date_of_birth'),
	nationality: text('nationality'),
	address: text('address'),
	personalInfoCompleted: boolean('personal_info_completed').notNull().default(false),
	paymentBankName: text('payment_bank_name'),
	paymentCardHolder: text('payment_card_holder'),
	paymentCardNumber: text('payment_card_number'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const supportedToken = pgTable('supported_token', {
	symbol: text('symbol').primaryKey(),
	name: text('name').notNull(),
	price: decimal('price', { precision: 20, scale: 8 }).notNull().default('0'),
	change24h: decimal('change_24h', { precision: 10, scale: 4 }).notNull().default('0'),
	change7d: decimal('change_7d', { precision: 10, scale: 4 }).notNull().default('0'),
	color: text('color').notNull().default(''),
	icon: text('icon').notNull().default(''),
	marketCap: text('market_cap').notNull().default('—'),
	volume24h: text('volume_24h').notNull().default('—'),
	circulatingSupply: text('circulating_supply').notNull().default('—'),
	maxSupply: text('max_supply').notNull().default('—'),
	ath: text('ath').notNull().default('—'),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const userWallet = pgTable(
	'user_wallet',
	{
		id: uuid(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		tokenSymbol: text('token_symbol')
			.notNull()
			.references(() => supportedToken.symbol),
		amount: decimal('amount', { precision: 30, scale: 8 }).notNull().default('0'),
		amountUSD: decimal('amount_usd', { precision: 20, scale: 2 }).notNull().default('0'),
		address: text('address').notNull().default(''),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow()
	},
	(t) => ({
		userTokenUnique: uniqueIndex('user_wallet_user_token_idx').on(t.userId, t.tokenSymbol)
	})
);

export const transaction = pgTable('transaction', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	type: txTypeEnum('type').notNull(),
	status: txStatusEnum('status').notNull(),
	token: text('token').notNull(),
	tokenTo: text('token_to'),
	amount: decimal('amount', { precision: 30, scale: 8 }).notNull(),
	amountUSD: decimal('amount_usd', { precision: 20, scale: 2 }).notNull(),
	amountTo: decimal('amount_to', { precision: 30, scale: 8 }),
	fromAddress: text('from_address').notNull().default(''),
	toAddress: text('to_address').notNull().default(''),
	txHash: text('tx_hash'),
	fee: decimal('fee', { precision: 30, scale: 8 }).notNull().default('0'),
	feeUSD: decimal('fee_usd', { precision: 20, scale: 2 }).notNull().default('0'),
	block: integer('block'),
	confirmations: integer('confirmations').notNull().default(0),
	flagReason: text('flag_reason'),
	approvedBy: text('approved_by').references(() => user.id),
	approvedAt: timestamp('approved_at'),
	rejectedReason: text('rejected_reason'),
	date: timestamp('date').notNull().defaultNow(),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const pendingHold = pgTable('pending_hold', {
	id: uuid(),
	transactionId: text('transaction_id')
		.notNull()
		.references(() => transaction.id, { onDelete: 'cascade' }),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	token: text('token').notNull(),
	amount: decimal('amount', { precision: 30, scale: 8 }).notNull(),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const ledgerEntry = pgTable('ledger_entry', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	token: text('token').notNull(),
	amount: decimal('amount', { precision: 30, scale: 8 }).notNull(),
	balanceAfter: decimal('balance_after', { precision: 30, scale: 8 }).notNull(),
	transactionId: text('transaction_id')
		.notNull()
		.references(() => transaction.id),
	entryType: ledgerTypeEnum('entry_type').notNull(),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const stakeOption = pgTable('stake_option', {
	id: uuid(),
	token: text('token').notNull(),
	apy: decimal('apy', { precision: 10, scale: 4 }).notNull(),
	grossAPY: decimal('gross_apy', { precision: 10, scale: 4 }),
	commission: decimal('commission', { precision: 5, scale: 2 }).notNull().default('10'),
	minStake: text('min_stake').notNull(),
	lockPeriod: text('lock_period').notNull(),
	available: boolean('available').notNull().default(true),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const stakePosition = pgTable('stake_position', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	transactionId: text('transaction_id')
		.notNull()
		.references(() => transaction.id),
	token: text('token').notNull(),
	amount: decimal('amount', { precision: 30, scale: 8 }).notNull(),
	amountUSD: decimal('amount_usd', { precision: 20, scale: 2 }).notNull(),
	apy: decimal('apy', { precision: 10, scale: 4 }).notNull(),
	rewardsEarned: decimal('rewards_earned', { precision: 30, scale: 8 }).notNull().default('0'),
	rewardsUSD: decimal('rewards_usd', { precision: 20, scale: 2 }).notNull().default('0'),
	stakedSince: timestamp('staked_since').notNull().defaultNow(),
	lockPeriod: text('lock_period').notNull(),
	status: stakeStatusEnum('status').notNull().default('active'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const bankAccount = pgTable('bank_account', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	bankName: text('bank_name').notNull(),
	last4: text('last4').notNull(),
	type: text('type').notNull(),
	iban: text('iban'),
	cardHolder: text('card_holder'),
	isDefault: boolean('is_default').notNull().default(false),
	status: bankStatusEnum('status').notNull().default('pending'),
	rejectedReason: text('rejected_reason'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const withdrawalRequest = pgTable('withdrawal_request', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	transactionId: text('transaction_id')
		.notNull()
		.references(() => transaction.id, { onDelete: 'cascade' }),
	bankName: text('bank_name').notNull().default(''),
	accountName: text('account_name').notNull().default(''),
	iban: text('iban').notNull().default(''),
	accountNumber: text('account_number').notNull().default(''),
	amount: decimal('amount', { precision: 20, scale: 8 }).notNull(),
	currency: text('currency').notNull().default('USD'),
	status: bankStatusEnum('status').notNull().default('pending'),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const supportTicket = pgTable('support_ticket', {
	id: uuid(),
	displayId: text('display_id').notNull().unique(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	subject: text('subject').notNull(),
	message: text('message').notNull(),
	priority: ticketPriorityEnum('priority').notNull().default('medium'),
	status: ticketStatusEnum('status').notNull().default('open'),
	assignedTo: text('assigned_to'),
	lastResponse: text('last_response'),
	responseCount: integer('response_count').notNull().default(0),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const ticketMessage = pgTable('ticket_message', {
	id: uuid(),
	ticketId: text('ticket_id')
		.notNull()
		.references(() => supportTicket.id, { onDelete: 'cascade' }),
	authorId: text('author_id')
		.notNull()
		.references(() => user.id),
	authorRole: userRoleEnum('author_role').notNull(),
	message: text('message').notNull(),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const notification = pgTable('notification', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	type: notifTypeEnum('type').notNull(),
	title: text('title').notNull(),
	message: text('message').notNull(),
	read: boolean('read').notNull().default(false),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const adminApprovalRule = pgTable('admin_approval_rule', {
	id: uuid(),
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	txType: txTypeEnum('tx_type'),
	minAmountUSD: decimal('min_amount_usd', { precision: 20, scale: 2 }),
	kycTierBelow: integer('kyc_tier_below'),
	newUserDays: integer('new_user_days'),
	enabled: boolean('enabled').notNull().default(true),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const auditLog = pgTable('audit_log', {
	id: uuid(),
	userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
	action: text('action').notNull(),
	targetType: text('target_type').notNull(),
	targetId: text('target_id'),
	details: json('details').$type<Record<string, unknown>>(),
	ipAddress: text('ip_address'),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const userSettings = pgTable('user_settings', {
	id: uuid(),
	userId: text('user_id')
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: 'cascade' }),
	emailNotifications: boolean('email_notifications').notNull().default(true),
	displayCurrency: text('display_currency').notNull().default('USD'),
	language: text('language').notNull().default('en'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const feeSchedule = pgTable('fee_schedule', {
	id: uuid(),
	type: text('type').notNull().unique(),
	percent: decimal('percent', { precision: 5, scale: 2 }).notNull().default('0.50'),
	minUSD: decimal('min_usd', { precision: 10, scale: 2 }).notNull().default('0.50'),
	maxUSD: decimal('max_usd', { precision: 10, scale: 2 }).notNull().default('50.00'),
	enabled: boolean('enabled').notNull().default(true),
	updatedAt: timestamp('updated_at').defaultNow()
});

export const domainEvent = pgTable('domain_event', {
	id: uuid(),
	type: text('type').notNull(),
	payload: jsonb('payload').notNull(),
	status: eventStatusEnum('status').notNull().default('processing'),
	error: text('error'),
	emittedAt: timestamp('emitted_at').notNull().defaultNow(),
	completedAt: timestamp('completed_at')
});

export const appSetting = pgTable('app_setting', {
	id: uuid(),
	key: text('key').notNull().unique(),
	value: text('value').notNull().default(''),
	description: text('description'),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});
