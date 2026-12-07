// src/lib/server/providers/tatumFeeProvider.ts
import { TATUM_API_KEY } from '$env/static/private';
import { getCachedOrFetch } from '$lib/server/cache/memoryCache';
import { getCurrentPriceBySymbol } from '$lib/server/providers/binanceProvider';
import type { FeeEstimate, FeeTier, TokenNetwork } from '$lib/types/providers/gasFees';

const TATUM_BASE = 'https://api.tatum.io/v3/blockchain/fee';

// ============ Token → Network Mapping ============

/**
 * Maps each app token to its blockchain network, Tatum chain ID,
 * the native symbol used for fees, and fee calculation model.
 *
 * This is the single source of truth for "which network does this coin live on?"
 */
const TOKEN_NETWORKS: Record<string, TokenNetwork> = {
	BTC:   { token: 'BTC',   network: 'Bitcoin',         chain: 'BTC',   nativeSymbol: 'BTC',   feeModel: 'utxo' },
	ETH:   { token: 'ETH',   network: 'Ethereum',        chain: 'ETH',   nativeSymbol: 'ETH',   feeModel: 'gas' },
	SOL:   { token: 'SOL',   network: 'Solana',          chain: 'SOL',   nativeSymbol: 'SOL',   feeModel: 'fixed' },
	BNB:   { token: 'BNB',   network: 'BNB Smart Chain', chain: 'BSC',   nativeSymbol: 'BNB',   feeModel: 'gas' },
	ADA:   { token: 'ADA',   network: 'Cardano',         chain: 'ADA',   nativeSymbol: 'ADA',   feeModel: 'fixed' },
	XRP:   { token: 'XRP',   network: 'Ripple',          chain: 'XRP',   nativeSymbol: 'XRP',   feeModel: 'fixed' },
	DOGE:  { token: 'DOGE',  network: 'Dogecoin',        chain: 'DOGE',  nativeSymbol: 'DOGE',  feeModel: 'utxo' },
	LTC:   { token: 'LTC',   network: 'Litecoin',        chain: 'LTC',   nativeSymbol: 'LTC',   feeModel: 'utxo' },
	TRX:   { token: 'TRX',   network: 'Tron',            chain: 'TRON',  nativeSymbol: 'TRX',   feeModel: 'fixed' },
	MATIC: { token: 'MATIC', network: 'Polygon',         chain: 'MATIC', nativeSymbol: 'MATIC', feeModel: 'gas' },
	AVAX:  { token: 'AVAX',  network: 'Avalanche',       chain: 'AVAX',  nativeSymbol: 'AVAX',  feeModel: 'gas' },
	USDT:  { token: 'USDT',  network: 'Ethereum',        chain: 'ETH',   nativeSymbol: 'ETH',   feeModel: 'gas' },
	USDC:  { token: 'USDC',  network: 'Ethereum',        chain: 'ETH',   nativeSymbol: 'ETH',   feeModel: 'gas' }
};

/** Get the network info for a token — used by the confirmation screen to show the right network name */
export function getTokenNetwork(token: string): TokenNetwork | null {
	return TOKEN_NETWORKS[token] ?? null;
}

// ============ Tatum Fee Fetch ============

/**
 * Fetches fee estimates from Tatum for gas/utxo chains.
 * Returns raw Tatum response: { slow, medium, fast, baseFee?, block?, time? }
 *
 * Cache: 30 seconds — fees are volatile.
 */
async function fetchTatumFee(chain: string): Promise<Record<string, any> | null> {
	return getCachedOrFetch(`fee:tatum:${chain}`, 30, async () => {
		try {
			const res = await fetch(`${TATUM_BASE}/${chain}`, {
				headers: { 'x-api-key': TATUM_API_KEY }
			});
			if (!res.ok) {
				console.error(`[tatumFee] Failed for ${chain}: ${res.status}`);
				return null;
			}
			return await res.json();
		} catch (err) {
			console.error(`[tatumFee] Error fetching ${chain}:`, err);
			return null;
		}
	});
}

// ============ Fixed Fee Chains ============

/**
 * Fixed-fee chains have predictable native fees that rarely change.
 * Only the native fee amount is hardcoded — the USD value is ALWAYS
 * calculated live from the current token price via Binance.
 *
 * This means even fixed-fee chains make a network call (Binance price lookup),
 * giving the UI a consistent loading behavior across all coins.
 */
const FIXED_FEES: Record<string, { feeNative: number; symbol: string }> = {
	SOL:  { feeNative: 0.000005, symbol: 'SOL' },  // 5000 lamports base fee
	ADA:  { feeNative: 0.17,     symbol: 'ADA' },  // ~0.17 ADA per tx
	XRP:  { feeNative: 0.00001,  symbol: 'XRP' },  // Minimum XRP fee
	TRON: { feeNative: 1.0,      symbol: 'TRX' }   // ~1 TRX for simple transfer
};

// ============ Public API ============

/**
 * Returns a normalized FeeEstimate for any token in the app.
 * Handles three fee models:
 *   - 'gas' chains (ETH, BNB, MATIC, AVAX) → Tatum API + live USD price
 *   - 'utxo' chains (BTC, LTC, DOGE) → Tatum API + live USD price
 *   - 'fixed' chains (SOL, ADA, XRP, TRX) → hardcoded native fee + live USD price
 *
 * ALL models use getCurrentPriceBySymbol for USD conversion — no hardcoded USD values.
 * The confirmation screen receives a FeeEstimate and doesn't need to know
 * which model was used — it just displays the three tiers.
 */
export async function getFeeEstimateByToken(token: string): Promise<FeeEstimate | null> {
	const info = TOKEN_NETWORKS[token];
	if (!info) return null;

	// Get the native token's USD price — used by ALL fee models
	const nativePrice = await getCurrentPriceBySymbol(info.nativeSymbol);
	const priceUSD = nativePrice ?? 0;

	// Fixed fee chains — native fee is constant, USD calculated from live price
	if (info.feeModel === 'fixed') {
		return buildFixedFeeEstimate(info, priceUSD);
	}

	// Gas or UTXO chains — call Tatum for native fee, then convert to USD
	const raw = await fetchTatumFee(info.chain);
	if (!raw) return null;

	if (info.feeModel === 'gas') {
		return buildGasFeeEstimate(info, raw, priceUSD);
	}

	if (info.feeModel === 'utxo') {
		return buildUtxoFeeEstimate(info, raw, priceUSD);
	}

	return null;
}

// ============ Fee Estimate Builders ============

/**
 * Builds fee estimate for fixed-fee chains (SOL, ADA, XRP, TRX).
 * Native fee is constant. USD is calculated from live Binance price.
 * The three tiers are the same native fee with different time estimates.
 */
function buildFixedFeeEstimate(info: TokenNetwork, priceUSD: number): FeeEstimate {
	const fixed = FIXED_FEES[info.chain];
	if (!fixed) return fallbackEstimate(info);

	const feeUSD = fixed.feeNative * priceUSD;

	const formatTier = (label: string, time: string): FeeTier => ({
		label,
		estimatedFeeNative: `${fixed.feeNative} ${fixed.symbol}`,
		estimatedFeeUSD: feeUSD > 0.01 ? `$${feeUSD.toFixed(2)}` : `$${feeUSD.toFixed(4)}`,
		estimatedTime: time
	});

	return {
		network: info.network,
		slow: formatTier('Economy', '~10 sec'),
		standard: formatTier('Standard', '~5 sec'),
		fast: formatTier('Fast', '~2 sec'),
		lastUpdated: new Date().toISOString()
	};
}

/**
 * Builds fee estimate for EVM gas chains (ETH, BNB, MATIC, AVAX).
 * Tatum returns gas prices in wei. We multiply by 21000 gas (standard transfer).
 * USD is calculated from live Binance price of the native token.
 */
function buildGasFeeEstimate(info: TokenNetwork, raw: any, priceUSD: number): FeeEstimate {
	const gasLimit = 21000;

	const toNative = (weiPrice: number) => {
		return (weiPrice * gasLimit) / 1e18;
	};

	const formatTier = (label: string, weiPrice: number, time: string): FeeTier => {
		const feeNative = toNative(weiPrice);
		const feeUSD = feeNative * priceUSD;
		return {
			label,
			estimatedFeeNative: `${feeNative.toFixed(6)} ${info.nativeSymbol}`,
			estimatedFeeUSD: `$${feeUSD.toFixed(2)}`,
			estimatedTime: time
		};
	};

	const slowWei = parseFloat(raw.slow || raw.safe || '0');
	const standardWei = parseFloat(raw.medium || raw.standard || '0');
	const fastWei = parseFloat(raw.fast || '0');

	return {
		network: info.network,
		slow: formatTier('Economy', slowWei, '~2 min'),
		standard: formatTier('Standard', standardWei, '~30 sec'),
		fast: formatTier('Fast', fastWei, '~15 sec'),
		lastUpdated: new Date().toISOString()
	};
}

/**
 * Builds fee estimate for UTXO chains (BTC, LTC, DOGE).
 * Tatum returns sat/vByte. We multiply by estimated tx size (226 vBytes).
 * USD is calculated from live Binance price of the native token.
 */
function buildUtxoFeeEstimate(info: TokenNetwork, raw: any, priceUSD: number): FeeEstimate {
	const txSizeBytes = 226;

	const formatTier = (label: string, satPerByte: number, time: string): FeeTier => {
		const totalSats = satPerByte * txSizeBytes;
		const feeNative = totalSats / 1e8;
		const feeUSD = feeNative * priceUSD;
		return {
			label,
			estimatedFeeNative: `${feeNative.toFixed(8)} ${info.nativeSymbol}`,
			estimatedFeeUSD: `$${feeUSD.toFixed(2)}`,
			estimatedTime: time
		};
	};

	const slow = parseFloat(raw.slow || '1');
	const medium = parseFloat(raw.medium || '5');
	const fast = parseFloat(raw.fast || '10');

	return {
		network: info.network,
		slow: formatTier('Economy', slow, '~60 min'),
		standard: formatTier('Standard', medium, '~30 min'),
		fast: formatTier('Fast', fast, '~10 min'),
		lastUpdated: new Date().toISOString()
	};
}

function fallbackEstimate(info: TokenNetwork): FeeEstimate {
	const tier: FeeTier = {
		label: 'Standard',
		estimatedFeeNative: '—',
		estimatedFeeUSD: '—',
		estimatedTime: '—'
	};
	return {
		network: info.network,
		slow: { ...tier, label: 'Economy' },
		standard: tier,
		fast: { ...tier, label: 'Fast' },
		lastUpdated: new Date().toISOString()
	};
}
