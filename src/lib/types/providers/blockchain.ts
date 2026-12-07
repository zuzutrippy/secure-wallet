// src/lib/types/providers/blockchain.ts

/** Transaction lookup result from a blockchain explorer */
export interface TransactionReceipt {
	txHash: string;
	status: 'pending' | 'confirmed' | 'failed';
	block: number | null;
	confirmations: number;
	from: string;
	to: string;
	value: string;
	fee: string;
	timestamp: number | null; // Unix timestamp
	network: string;
}

/** Confirmation thresholds per network — how many blocks = "confirmed" */
export interface ConfirmationThreshold {
	network: string;
	required: number; // e.g., 6 for BTC, 12 for ETH, 1 for SOL
}
