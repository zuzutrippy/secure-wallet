// src/lib/server/utils/displayAddress.ts
import { createHash } from 'node:crypto';
import { isFiatToken } from '$lib/utils/status';

/**
 * Deterministic, display-only deposit addresses.
 *
 * Phase 1 has no custody backend. These strings exist so the Receive tab and
 * admin views have something to render — they are NOT real addresses and
 * nothing should ever be sent to them. Phase 2 replaces this with addresses
 * issued by the custody provider.
 *
 * Deterministic on (userId, symbol): the same account always renders the same
 * address, and no state has to be stored to regenerate it.
 */

interface AddressFormat {
	prefix: string;
	length: number;
	alphabet: string;
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BECH32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const HEX = '0123456789abcdef';

const EVM: AddressFormat = { prefix: '0x', length: 40, alphabet: HEX };

const FORMATS: Record<string, AddressFormat> = {
	BTC: { prefix: 'bc1q', length: 38, alphabet: BECH32 },
	LTC: { prefix: 'ltc1q', length: 38, alphabet: BECH32 },
	ADA: { prefix: 'addr1q', length: 50, alphabet: BECH32 },
	SOL: { prefix: '', length: 44, alphabet: BASE58 },
	XRP: { prefix: 'r', length: 33, alphabet: BASE58 },
	DOGE: { prefix: 'D', length: 33, alphabet: BASE58 },
	TRX: { prefix: 'T', length: 33, alphabet: BASE58 },
	ETH: EVM,
	BNB: EVM,
	MATIC: EVM,
	AVAX: EVM,
	USDT: EVM,
	USDC: EVM
};

export function generateDisplayAddress(userId: string, symbol: string): string {
	// Fiat balances have no chain and no deposit address.
	if (isFiatToken(symbol)) return '';

	const format = FORMATS[symbol] ?? EVM;
	// sha512 gives 64 bytes — enough for the longest format without wrapping.
	const digest = createHash('sha512').update(`${userId}:${symbol}`).digest();

	let body = '';
	for (let i = 0; i < format.length; i++) {
		body += format.alphabet[digest[i % digest.length] % format.alphabet.length];
	}
	return format.prefix + body;
}
