// src/lib/server/core/priceResolver.ts
import { getCurrentPriceBySymbol } from '$lib/server/providers/binanceProvider';
import {
	calculatePlatformFeeUSD,
	getFeeSchedule,
	type TransactionFeeType
} from '$lib/server/core/feeSchedule';
import type { ResolvedPrice, ResolvedSwap, ResolvedTransaction } from '$lib/types/balance';
import { devLog, devWarn } from '$lib/server/utils/logger';

// ============ Core Functions ============

/**
 * TOKEN → USD
 * "I have 0.5 ETH — how much USD is that right now?"
 *
 * Used by: send (amountUSD), stake (amountUSD), deposit (amountUSD),
 *          fee conversion (native fee → feeUSD)
 */
export async function resolveTokenToUSD(
	token: string,
	amount: string
): Promise<ResolvedPrice | null> {
	const price = await getCurrentPriceBySymbol(token);
	if (!price) {
		devWarn('price', `${token} — price unavailable`);
		return null;
	}

	const tokenAmount = parseFloat(amount);
	const usd = tokenAmount * price;

	devLog('price', `${token} ${amount} → $${usd.toFixed(2)}`, { priceUSD: price });
	return {
		token,
		priceUSD: price,
		amount,
		amountUSD: usd.toFixed(2)
	};
}

/**
 * USD → TOKEN
 * "I have $500 — how much ETH is that right now?"
 *
 * Used by: withdraw (convert USD withdrawal to token debit),
 *          buy crypto (convert USD payment to token credit)
 */
export async function resolveUSDToToken(
	token: string,
	usdAmount: number
): Promise<ResolvedPrice | null> {
	const price = await getCurrentPriceBySymbol(token);
	if (!price || price === 0) return null;

	const tokenAmount = usdAmount / price;

	return {
		token,
		priceUSD: price,
		amount: tokenAmount.toFixed(8),
		amountUSD: usdAmount.toFixed(2)
	};
}

/**
 * TOKEN → TOKEN
 * "I want to swap 0.5 BTC for ETH — how much ETH do I get?"
 *
 * Fetches both prices in parallel. Returns both sides resolved.
 * Used by: swap (calculates toAmount from live cross-rate)
 */
export async function resolveSwapRate(
	fromToken: string,
	toToken: string,
	fromAmount: string
): Promise<ResolvedSwap | null> {
	const [fromPrice, toPrice] = await Promise.all([
		getCurrentPriceBySymbol(fromToken),
		getCurrentPriceBySymbol(toToken)
	]);
	if (!fromPrice || !toPrice || toPrice === 0) return null;

	const fromQty = parseFloat(fromAmount);
	const fromUSD = fromQty * fromPrice;
	const toQty = fromUSD / toPrice;
	const rate = fromPrice / toPrice;

	devLog('price', `swap ${fromToken}→${toToken}: ${fromAmount} → ${toQty.toFixed(8)}`, { fromPrice, toPrice, rate });
	return {
		from: {
			token: fromToken,
			priceUSD: fromPrice,
			amount: fromAmount,
			amountUSD: fromUSD.toFixed(2)
		},
		to: {
			token: toToken,
			priceUSD: toPrice,
			amount: toQty.toFixed(8),
			amountUSD: fromUSD.toFixed(2)
		},
		rate
	};
}

/**
 * FULL TRANSACTION RESOLUTION WITH FEES
 *
 * Resolves all numbers at the current live price, including:
 *   - amountUSD from live Binance price
 *   - amountTo for swaps (live cross-rate)
 *   - networkFee converted to USD
 *   - platformFee from the fee schedule (database, cached)
 *   - totalDebit = amount + networkFee + platformFee
 *
 * The server is the authority — client estimates are replaced.
 */
export async function resolveTransactionAmounts(input: {
	type: string;
	token: string;
	amount: string;
	tokenTo?: string | null;
	networkFee?: string;
}): Promise<ResolvedTransaction | null> {
	// 1. Resolve primary amount at live price
	const resolved = await resolveTokenToUSD(input.token, input.amount);
	if (!resolved) return null;

	const amountUSD = parseFloat(resolved.amountUSD);
	const pricePerUnit = resolved.priceUSD;

	// 2. Resolve swap destination if applicable
	let amountTo: string | null = null;
	if (input.type === 'swap' && input.tokenTo) {
		const swap = await resolveSwapRate(input.token, input.tokenTo, input.amount);
		if (!swap) return null;
		amountTo = swap.to.amount;
	}

	// 3. Network fee → USD
	const networkFeeNative = input.networkFee ?? '0';
	let networkFeeUSD = 0;
	if (parseFloat(networkFeeNative) > 0) {
		const feeResolved = await resolveTokenToUSD(input.token, networkFeeNative);
		if (feeResolved) networkFeeUSD = parseFloat(feeResolved.amountUSD);
	}

	// 4. Platform fee from fee schedule (database, cached 5 min)
	const platformFeeUSD = await calculatePlatformFeeUSD(
		input.type as TransactionFeeType,
		amountUSD
	);
	const platformFeeNative =
		pricePerUnit > 0 ? (platformFeeUSD / pricePerUnit).toFixed(8) : '0';

	// 5. Total fee = network + platform
	const totalFeeNativeNum = parseFloat(networkFeeNative) + parseFloat(platformFeeNative);
	const totalFeeUSDNum = networkFeeUSD + platformFeeUSD;

	// 6. Total debit = amount + total fee (what the engine subtracts)
	const totalDebitNum = parseFloat(input.amount) + totalFeeNativeNum;

	// 7. Get platform rate for display on confirmation screen
	const schedule = await getFeeSchedule(input.type as TransactionFeeType);

	devLog('price', `resolved ${input.type} — ${input.token} ${input.amount} → $${amountUSD}, totalDebit: ${totalDebitNum.toFixed(8)}, fee: $${totalFeeUSDNum.toFixed(2)}`);
	return {
		amountUSD,
		amountTo,
		networkFee: networkFeeNative,
		networkFeeUSD: networkFeeUSD.toFixed(2),
		platformFee: platformFeeNative,
		platformFeeUSD: platformFeeUSD.toFixed(2),
		platformRate: schedule.percent,
		totalFee: totalFeeNativeNum.toFixed(8),
		totalFeeUSD: totalFeeUSDNum.toFixed(2),
		totalDebit: totalDebitNum.toFixed(8)
	};
}
