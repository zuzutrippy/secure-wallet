// src/lib/types/providers/gasFees.ts

/** Normalized fee estimate for any blockchain, ready for the confirmation screen */
export interface FeeEstimate {
	network: string;
	slow: FeeTier;
	standard: FeeTier;
	fast: FeeTier;
	lastUpdated: string;
}

/** A single fee tier shown to the user */
export interface FeeTier {
	label: string; // 'Economy', 'Standard', 'Fast'
	estimatedFeeNative: string; // '0.000252 ETH' or '0.00003145 BTC'
	estimatedFeeUSD: string; // '$0.04'
	estimatedTime: string; // '~2 min', '~30 sec', '~15 sec'
}

/** Token symbol to network mapping result */
export interface TokenNetwork {
	token: string;
	network: string;
	chain: string; // Tatum chain identifier (ETH, BTC, BSC, etc.)
	nativeSymbol: string; // The symbol fees are paid in (ETH, BTC, BNB, etc.)
	feeModel: 'gas' | 'utxo' | 'fixed'; // How fees are calculated
}
