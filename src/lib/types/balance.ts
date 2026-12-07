// src/lib/types/balance.ts

/** Result of any balance engine operation */
export type BalanceResult =
	| { success: true }
	| { success: false; error: BalanceError };

/** Possible balance operation errors */
export type BalanceError = 'insufficient_balance' | 'wallet_not_found';

/** Ledger entry classification — stored alongside signed amount for readability */
export type LedgerEntryType = 'debit' | 'credit' | 'hold' | 'release' | 'refund';

// ============ Price Resolver Types ============

/** A resolved price for a single token amount */
export interface ResolvedPrice {
	token: string;
	priceUSD: number; // live price per 1 unit of token
	amount: string; // token quantity (e.g., '0.25641')
	amountUSD: string; // USD equivalent (e.g., '500.00')
}

/** A resolved swap showing both sides at live rates */
export interface ResolvedSwap {
	from: ResolvedPrice;
	to: ResolvedPrice;
	rate: number; // how many toToken per 1 fromToken
}

/** Full resolved transaction with fee breakdown — returned by resolveTransactionAmounts */
export interface ResolvedTransaction {
	amountUSD: number;
	amountTo: string | null;

	networkFee: string;
	networkFeeUSD: string;

	platformFee: string;
	platformFeeUSD: string;
	platformRate: number;

	totalFee: string;
	totalFeeUSD: string;

	/** Amount + all fees — this is what the balance engine debits */
	totalDebit: string;
}
