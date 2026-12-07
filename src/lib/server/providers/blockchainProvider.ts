// src/lib/server/providers/blockchainProvider.ts
import { getCachedOrFetch } from '$lib/server/cache/memoryCache';
import type { TransactionReceipt, ConfirmationThreshold } from '$lib/types/providers/blockchain';

// ============ Confirmation Thresholds ============

/** How many confirmations each network requires to consider a tx "confirmed" */
const CONFIRMATION_THRESHOLDS: ConfirmationThreshold[] = [
	{ network: 'bitcoin', required: 6 },
	{ network: 'ethereum', required: 12 },
	{ network: 'bsc', required: 15 },
	{ network: 'solana', required: 1 },
	{ network: 'tron', required: 19 },
	{ network: 'litecoin', required: 6 },
	{ network: 'cardano', required: 15 },
	{ network: 'avalanche', required: 1 },
	{ network: 'polygon', required: 128 }
];

export function getConfirmationThreshold(network: string): number {
	return CONFIRMATION_THRESHOLDS.find((t) => t.network === network)?.required ?? 12;
}

export function getAllConfirmationThresholds(): ConfirmationThreshold[] {
	return CONFIRMATION_THRESHOLDS;
}

// ============ Token → Network Mapping ============

/** Maps app token symbols to their primary blockchain network */
const TOKEN_NETWORK_MAP: Record<string, string> = {
	BTC: 'bitcoin',
	ETH: 'ethereum',
	SOL: 'solana',
	BNB: 'bsc',
	ADA: 'cardano',
	XRP: 'ripple',
	DOGE: 'dogecoin',
	LTC: 'litecoin',
	TRX: 'tron',
	MATIC: 'polygon',
	AVAX: 'avalanche'
};

export function getNetworkByToken(token: string): string | null {
	return TOKEN_NETWORK_MAP[token] ?? null;
}

// ============ Transaction Lookup ============

/**
 * Looks up a transaction by hash on the appropriate blockchain.
 * Uses free public explorer APIs.
 *
 * Cache: 60 seconds — confirmations increment over time.
 */
export async function getTransactionByHash(
	txHash: string,
	token: string
): Promise<TransactionReceipt | null> {
	const network = TOKEN_NETWORK_MAP[token];
	if (!network || !txHash) return null;

	return getCachedOrFetch(`tx:${network}:${txHash}`, 60, async () => {
		switch (network) {
			case 'ethereum': return fetchEthereumTransaction(txHash);
			case 'bsc': return fetchBscTransaction(txHash);
			case 'solana': return fetchSolanaTransaction(txHash);
			default: return null;
		}
	});
}

// ============ Network-Specific Fetchers ============

async function fetchEthereumTransaction(txHash: string): Promise<TransactionReceipt | null> {
	try {
		const res = await fetch(
			`https://api.etherscan.io/api?module=proxy&action=eth_getTransactionReceipt&txhash=${txHash}`
		);
		if (!res.ok) return null;

		const json = await res.json();
		const receipt = json.result;
		if (!receipt) return null;

		// Get current block for confirmation count
		const blockRes = await fetch(
			'https://api.etherscan.io/api?module=proxy&action=eth_blockNumber'
		);
		const blockJson = await blockRes.json();
		const currentBlock = parseInt(blockJson.result, 16);
		const txBlock = parseInt(receipt.blockNumber, 16);

		return {
			txHash,
			status: receipt.status === '0x1' ? 'confirmed' : 'failed',
			block: txBlock,
			confirmations: currentBlock - txBlock,
			from: receipt.from,
			to: receipt.to,
			value: '0',     // Would need separate tx lookup for value
			fee: calculateEthFee(receipt.gasUsed, receipt.effectiveGasPrice),
			timestamp: null, // Would need block timestamp lookup
			network: 'ethereum'
		};
	} catch (err) {
		console.error('[blockchain] Ethereum tx lookup failed:', err);
		return null;
	}
}

function calculateEthFee(gasUsedHex: string, gasPriceHex: string): string {
	const gasUsed = parseInt(gasUsedHex, 16);
	const gasPrice = parseInt(gasPriceHex, 16);
	const feeWei = gasUsed * gasPrice;
	return (feeWei / 1e18).toFixed(8);
}

async function fetchBscTransaction(txHash: string): Promise<TransactionReceipt | null> {
	// BSCScan uses same API pattern as Etherscan
	try {
		const res = await fetch(
			`https://api.bscscan.com/api?module=proxy&action=eth_getTransactionReceipt&txhash=${txHash}`
		);
		if (!res.ok) return null;

		const json = await res.json();
		const receipt = json.result;
		if (!receipt) return null;

		const txBlock = parseInt(receipt.blockNumber, 16);

		return {
			txHash,
			status: receipt.status === '0x1' ? 'confirmed' : 'failed',
			block: txBlock,
			confirmations: 0, // Simplified — would need current block
			from: receipt.from,
			to: receipt.to,
			value: '0',
			fee: calculateEthFee(receipt.gasUsed, receipt.effectiveGasPrice),
			timestamp: null,
			network: 'bsc'
		};
	} catch (err) {
		console.error('[blockchain] BSC tx lookup failed:', err);
		return null;
	}
}

async function fetchSolanaTransaction(txHash: string): Promise<TransactionReceipt | null> {
	try {
		const res = await fetch('https://api.mainnet-beta.solana.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				jsonrpc: '2.0',
				id: 1,
				method: 'getTransaction',
				params: [txHash, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]
			})
		});

		if (!res.ok) return null;
		const json = await res.json();
		const tx = json.result;
		if (!tx) return null;

		return {
			txHash,
			status: tx.meta?.err ? 'failed' : 'confirmed',
			block: tx.slot ?? null,
			confirmations: 1, // Solana confirms in 1 slot
			from: tx.transaction?.message?.accountKeys?.[0]?.pubkey ?? '',
			to: tx.transaction?.message?.accountKeys?.[1]?.pubkey ?? '',
			value: '0',
			fee: ((tx.meta?.fee ?? 0) / 1e9).toFixed(8),
			timestamp: tx.blockTime ?? null,
			network: 'solana'
		};
	} catch (err) {
		console.error('[blockchain] Solana tx lookup failed:', err);
		return null;
	}
}
