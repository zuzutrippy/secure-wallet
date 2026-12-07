// src/lib/server/services/transactionService.ts
import '$lib/server/handlers';
import { createTransaction, updateTransactionStatus } from '$lib/server/queries/transactionQueries';
import { shouldRequireApproval } from '$lib/server/services/approvalService';
import { emit } from '$lib/server/core/domainEvents';
import { canAfford, credit, debitOrHold } from '$lib/server/core/ledgerEngine';
import { devLog } from '$lib/server/utils/logger';
import { resolveTransactionAmounts, resolveUSDToToken } from '$lib/server/core/priceResolver';
import type {
	CreateTransactionWithApprovalInput,
	TransactionStatus,
	TransactionType
} from '$lib/types/transaction';

import {
	calculatePlatformFeeUSD,
	type TransactionFeeType
} from '$lib/server/core/feeSchedule';

// ============ The Gate ============

export interface TransactionGateInput {
	userId: string;
	type: TransactionType;
	token: string;
	tokenTo?: string | null;
	amount: string;
	amountTo?: string | null;
	amountUSD: string;
	fromAddress?: string;
	toAddress?: string;
	fee?: string;
	feeUSD?: string;
	ipAddress?: string | null;
}

export type HoldReason = 'processing' | 'compliance';

export interface TransactionGateResult {
	id: string;
	status: TransactionStatus;
	amountUSD: string;
	/** true if status is `pending` or `approved` — side effects can proceed immediately */
	approved: boolean;
	/**
	 * When held, why: `'compliance'` if a real admin rule matched,
	 * `'processing'` if just a forced-review type. `null` when approved.
	 */
	holdReason: HoldReason | null;
	/** Real admin-defined rules that matched (empty for forced-review-only holds) */
	matchedRules: string[];
}

/**
 * The universal transaction gate.
 *
 * Every user-initiated money movement passes through this function. It does
 * exactly two things: check the admin's approval rules, and create the
 * transaction record.
 *
 * It does NOT resolve prices, debit/credit balances, or create child records.
 * Those are the caller's responsibility — gated on `result.approved`.
 */
// All outgoing transaction types process through admin review.
// This is normal processing, not compliance flagging.
const ALWAYS_REVIEW_TYPES: TransactionType[] = ['send', 'stake', 'withdrawal', 'deposit'];

export async function executeTransactionGate(
	input: TransactionGateInput
): Promise<TransactionGateResult> {
	const { required: ruleRequired, matchedRules } = await shouldRequireApproval({
		userId: input.userId,
		txType: input.type,
		amountUSD: Number(input.amountUSD)
	});

	const forcedReview = ALWAYS_REVIEW_TYPES.includes(input.type) && !ruleRequired;
	const required = ruleRequired || forcedReview;

	const status: TransactionStatus = required ? 'pending-review' : 'pending';
	const approved = !required;
	const holdReason: HoldReason | null = approved
		? null
		: ruleRequired
			? 'compliance'
			: 'processing';

	devLog('gate', `approval check`, {
		type: input.type,
		amountUSD: input.amountUSD,
		ruleRequired,
		forcedReview,
		matchedRules,
		holdReason,
		status
	});

	const tx = await createTransaction({
		userId: input.userId,
		type: input.type,
		status,
		token: input.token,
		tokenTo: input.tokenTo ?? null,
		amount: input.amount,
		amountTo: input.amountTo ?? null,
		amountUSD: input.amountUSD,
		fromAddress: input.fromAddress ?? '',
		toAddress: input.toAddress ?? '',
		fee: input.fee ?? '0',
		feeUSD: input.feeUSD ?? '0',
		flagReason: ruleRequired ? matchedRules.join('; ') : null
	});

	await emit({
		type: 'transaction.created',
		payload: {
			txId: tx.id,
			userId: input.userId,
			txType: input.type,
			token: input.token,
			amount: input.amount,
			amountUSD: input.amountUSD,
			status,
			approved,
			matchedRules: ruleRequired ? matchedRules : [],
			ipAddress: input.ipAddress ?? null
		}
	});

	const result: TransactionGateResult = {
		id: tx.id,
		status: tx.status,
		amountUSD: tx.amountUSD,
		approved,
		holdReason,
		matchedRules: ruleRequired ? matchedRules : []
	};
	devLog('gate', `result`, {
		txId: result.id,
		status: result.status,
		approved: result.approved,
		holdReason: result.holdReason
	});
	return result;
}

// ============ Standard Transaction Pipeline (send, swap, stake) ============

const DEBIT_ON_CREATE: TransactionType[] = ['send', 'swap', 'stake'];

/**
 * Standard transaction pipeline for send, swap, stake, and buy-crypto.
 *
 * Resolves prices via the resolver, then passes through the gate. If the gate
 * approves immediately, executes debit/credit. If held for review, no balance
 * changes — admin decides later.
 *
 * Returns the gate result on success, or `{ id, status: 'rejected', error,
 * approved: false }` on failure.
 */
export async function createTransactionWithApproval(input: CreateTransactionWithApprovalInput) {
	// 1. Resolve amounts + fees at live price
	const resolved = await resolveTransactionAmounts({
		type: input.type,
		token: input.token,
		amount: input.amount,
		tokenTo: input.tokenTo,
		networkFee: input.networkFee
	});

	const amountUSD = resolved?.amountUSD ?? input.amountUSD;
	const amountTo = resolved?.amountTo ?? input.amountTo ?? null;
	const totalFee = resolved?.totalFee ?? input.networkFee ?? '0';
	const totalFeeUSD = resolved?.totalFeeUSD ?? '0';
	const debitAmount = resolved?.totalDebit ?? input.amount;
	devLog('pipeline', `resolved`, { type: input.type, token: input.token, amount: input.amount, debitAmount, amountUSD });

	// 2. Pre-gate validation — fail fast, no record created
	if (DEBIT_ON_CREATE.includes(input.type)) {
		const affordCheck = await canAfford(input.userId, input.token, debitAmount);
		devLog('pipeline', `canAfford pre-gate`, { token: input.token, debitAmount, success: affordCheck.success });
		if (!affordCheck.success) {
			const label =
				affordCheck.error === 'insufficient_balance'
					? `Insufficient ${input.token} balance`
					: `${input.token} wallet not found`;
			return { id: '', status: 'rejected' as const, error: label, approved: false };
		}
	}

	// 3. The gate — checks rules, creates transaction record
	const tx = await executeTransactionGate({
		userId: input.userId,
		type: input.type,
		token: input.token,
		tokenTo: input.tokenTo,
		amount: input.amount,
		amountTo,
		amountUSD: String(amountUSD),
		fromAddress: input.fromAddress,
		toAddress: input.toAddress,
		fee: totalFee,
		feeUSD: totalFeeUSD,
		ipAddress: input.ipAddress
	});

	// 4. Balance action — debit or hold (safety net, canAfford runs again inside)
	if (DEBIT_ON_CREATE.includes(input.type)) {
		const result = await debitOrHold(
			input.userId,
			input.token,
			debitAmount,
			tx.id,
			tx.approved
		);
		if (!result.success) {
			const label =
				result.error === 'insufficient_balance'
					? `Insufficient ${input.token} balance`
					: `${input.token} wallet not found`;
			await updateTransactionStatus(tx.id, 'rejected', { rejectedReason: label });
			return { id: tx.id, status: 'rejected' as const, error: label, approved: false };
		}
	}

	// 5. Swap: credit destination token (only if approved)
	if (tx.approved && input.type === 'swap' && input.tokenTo && amountTo) {
		const creditResult = await credit(input.userId, input.tokenTo, amountTo, tx.id);
		if (!creditResult.success) {
			await credit(input.userId, input.token, debitAmount, tx.id);
			return {
				id: tx.id,
				status: 'rejected' as const,
				error: `${input.tokenTo} wallet not found`,
				approved: false
			};
		}
	}

	// 6. Swaps confirm instantly — no admin review needed
	if (tx.approved && input.type === 'swap') {
		await updateTransactionStatus(tx.id, 'confirmed');
		tx.status = 'confirmed';
	}

	return tx;
}

// ============ Buy Crypto Pipeline ============

export interface CreateBuyOrderInput {
	userId: string;
	token: string;
	usdAmount: number;
	paymentMethod: string;
	ipAddress: string | null;
}

/**
 * Buy crypto pipeline: domain-specific USD→token resolution, then the gate.
 *
 * The user specifies a USD amount. The platform fee is deducted from the
 * USD before converting to crypto — the user pays $100, receives $98.50
 * worth of tokens (at 1.5% fee). On admin approval, the net crypto amount
 * is credited to the user's wallet.
 *
 * Flow:
 *   1. Calculate platform fee on the gross USD amount
 *   2. Resolve net USD → token amount at live Binance price
 *   3. Pass through createTransactionWithApproval (resolver + gate)
 *   4. If approved: credit happens via adminTransactionService (deposit type)
 *
 * Returns the gate result on success, or { error } on failure.
 */
export async function createBuyOrderWithApproval(input: CreateBuyOrderInput) {
	const platformFee = await calculatePlatformFeeUSD('buy' as TransactionFeeType, input.usdAmount);
	const netUSD = input.usdAmount - platformFee;

	const resolved = await resolveUSDToToken(input.token, netUSD);
	if (!resolved) {
		return { error: `Price unavailable for ${input.token}` };
	}

	const tx = await createTransactionWithApproval({
		userId: input.userId,
		type: 'deposit',
		token: input.token,
		amount: resolved.amount,
		amountUSD: input.usdAmount,
		fromAddress: input.paymentMethod,
		toAddress: '',
		networkFee: '0',
		ipAddress: input.ipAddress
	});

	return tx;
}