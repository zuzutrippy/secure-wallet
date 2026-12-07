// src/lib/server/services/withdrawalService.ts
import { createWithdrawalRequest } from '$lib/server/queries/withdrawalQueries';
import { updateTransactionStatus } from '$lib/server/queries/transactionQueries';
import { incrementUserWithdrawalUsage } from '$lib/server/queries/userQueries';
import { executeTransactionGate } from '$lib/server/services/transactionService';
import { canAfford, debitOrHold, releaseHold } from '$lib/server/core/ledgerEngine';
import {
	calculatePlatformFeeUSD,
	type TransactionFeeType
} from '$lib/server/core/feeSchedule';
import { devLog } from '$lib/server/utils/logger';

export interface FiatWithdrawalInput {
	userId: string;
	bankName: string;
	accountName: string;
	iban: string;
	accountNumber: string;
	/** 'EUR' or 'USD' — the user's fiat wallet to debit */
	token: string;
	/** Fiat amount the user wants to withdraw */
	amount: string;
	ipAddress: string | null;
}

/**
 * Creates a fiat withdrawal: gate → child record. The wallet currency IS the
 * payout currency (no crypto→fiat conversion). The gate decides if the
 * withdrawal needs admin review; held withdrawals don't move balance until
 * admin approves.
 */
export async function createWithdrawalWithApproval(input: FiatWithdrawalInput) {
	devLog('withdrawal', `createWithdrawalWithApproval START`, {
		token: input.token,
		amount: input.amount
	});

	const amountNum = parseFloat(input.amount);
	if (!Number.isFinite(amountNum) || amountNum <= 0) {
		return { id: '', status: 'rejected' as const, holdReason: null, error: 'Invalid amount' };
	}

	// Fiat token → USD rate. USD is 1:1; EUR uses a hardcoded rate (admin
	// can adjust on the transaction review page if needed).
	const fxRate = input.token === 'EUR' ? 1.0 : 1.0;
	const amountUSD = amountNum * fxRate;

	// Platform fee in both USD and the fiat token (1:1 since rate is 1)
	const platformFeeUSD = await calculatePlatformFeeUSD(
		'withdraw' as TransactionFeeType,
		amountUSD
	);
	const platformFeeNative = (platformFeeUSD / fxRate).toFixed(8);
	const totalDebit = (amountNum + parseFloat(platformFeeNative)).toFixed(8);

	// Pre-gate validation — fail fast, no record created
	const affordCheck = await canAfford(input.userId, input.token, totalDebit);
	if (!affordCheck.success) {
		const label =
			affordCheck.error === 'insufficient_balance'
				? `Insufficient ${input.token} balance for this withdrawal`
				: `${input.token} wallet not found`;
		return { id: '', status: 'rejected' as const, holdReason: null, error: label };
	}

	// The gate — checks admin rules, creates parent transaction record
	const tx = await executeTransactionGate({
		userId: input.userId,
		type: 'withdrawal',
		token: input.token,
		amount: input.amount,
		amountUSD: String(amountUSD),
		fromAddress: 'bank-withdrawal',
		toAddress: '',
		fee: platformFeeNative,
		feeUSD: platformFeeUSD.toFixed(2),
		ipAddress: input.ipAddress
	});
	devLog('withdrawal', `gate returned`, { txId: tx.id, status: tx.status, approved: tx.approved });

	// Balance action — debit or hold
	const balanceResult = await debitOrHold(
		input.userId,
		input.token,
		totalDebit,
		tx.id,
		tx.approved
	);
	devLog('withdrawal', `debitOrHold result`, { success: balanceResult.success });
	if (!balanceResult.success) {
		const label =
			balanceResult.error === 'insufficient_balance'
				? `Insufficient ${input.token} balance for this withdrawal`
				: `${input.token} wallet not found`;
		await updateTransactionStatus(tx.id, 'rejected', { rejectedReason: label });
		return { id: '', status: 'rejected' as const, holdReason: null, error: label };
	}

	// Create child withdrawal_request with inline bank details
	try {
		await createWithdrawalRequest({
			userId: input.userId,
			transactionId: tx.id,
			bankName: input.bankName,
			accountName: input.accountName,
			iban: input.iban,
			accountNumber: input.accountNumber,
			amount: input.amount,
			currency: input.token
		});
	} catch (err) {
		await releaseHold(tx.id);
		console.error('[withdrawalService] createWithdrawalRequest failed, hold released:', err);
		return {
			id: '',
			status: 'rejected' as const,
			holdReason: null,
			error: 'Failed to create withdrawal request'
		};
	}

	await incrementUserWithdrawalUsage(input.userId, amountUSD);

	return {
		id: tx.id,
		status: tx.status,
		holdReason: tx.holdReason ?? null
	};
}
