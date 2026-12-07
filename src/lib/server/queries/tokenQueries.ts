// src/lib/server/queries/tokenQueries.ts
import { db } from '$lib/server/db';
import { supportedToken } from '$lib/server/db/schema';
import { and, eq, ne } from 'drizzle-orm';

// ============ Read ============

export async function getAllSupportedTokens() {
	return db.select().from(supportedToken).orderBy(supportedToken.sortOrder);
}

export async function getAllSupportedTokenSymbols() {
	return db.select({ symbol: supportedToken.symbol }).from(supportedToken);
}

export async function getAllSupportedTokenPrices() {
	return db
		.select({ symbol: supportedToken.symbol, price: supportedToken.price })
		.from(supportedToken);
}

export async function getTokenBySymbol(symbol: string) {
	const [token] = await db
		.select()
		.from(supportedToken)
		.where(eq(supportedToken.symbol, symbol))
		.limit(1);
	return token ?? null;
}

export async function getTokenPriceBySymbol(symbol: string): Promise<string | null> {
	const [row] = await db
		.select({ price: supportedToken.price })
		.from(supportedToken)
		.where(eq(supportedToken.symbol, symbol))
		.limit(1);
	return row?.price ?? null;
}

export async function getCryptoTokensOnly() {
	return db
		.select()
		.from(supportedToken)
		.where(and(ne(supportedToken.symbol, 'EUR'), ne(supportedToken.symbol, 'USD')))
		.orderBy(supportedToken.sortOrder);
}

export async function getCryptoTokenMetaList() {
	return db
		.select({
			symbol: supportedToken.symbol,
			name: supportedToken.name,
			price: supportedToken.price
		})
		.from(supportedToken)
		.orderBy(supportedToken.sortOrder);
}
