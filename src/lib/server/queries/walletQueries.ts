// src/lib/server/queries/walletQueries.ts
import { db } from '$lib/server/db';
import { userWallet, supportedToken } from '$lib/server/db/schema';
import { and, eq, inArray, sql } from 'drizzle-orm';

// ============ Read ============

export async function getSwapTokensWithWallets(userId: string) {
	return db
		.select({
			symbol: supportedToken.symbol,
			name: supportedToken.name,
			price: supportedToken.price,
			color: supportedToken.color,
			icon: supportedToken.icon,
			amount: userWallet.amount,
			amountUSD: userWallet.amountUSD
		})
		.from(supportedToken)
		.leftJoin(
			userWallet,
			and(eq(userWallet.tokenSymbol, supportedToken.symbol), eq(userWallet.userId, userId))
		)
		.orderBy(supportedToken.sortOrder);
}

export async function getWalletsByUserId(userId: string) {
	return db
		.select({
			symbol: supportedToken.symbol,
			name: supportedToken.name,
			price: supportedToken.price,
			change24h: supportedToken.change24h,
			color: supportedToken.color,
			icon: supportedToken.icon,
			amount: userWallet.amount,
			amountUSD: userWallet.amountUSD,
			address: userWallet.address,
			sortOrder: supportedToken.sortOrder
		})
		.from(userWallet)
		.innerJoin(supportedToken, eq(supportedToken.symbol, userWallet.tokenSymbol))
		.where(eq(userWallet.userId, userId))
		.orderBy(supportedToken.sortOrder);
}

export async function getWalletByUserIdAndToken(userId: string, symbol: string) {
	const [wallet] = await db
		.select({ amount: userWallet.amount, address: userWallet.address })
		.from(userWallet)
		.where(and(eq(userWallet.userId, userId), eq(userWallet.tokenSymbol, symbol)))
		.limit(1);
	return wallet ?? null;
}

export async function getWalletsWithAddressesByUserId(userId: string) {
	return db
		.select({
			id: userWallet.id,
			tokenSymbol: userWallet.tokenSymbol,
			amount: userWallet.amount,
			address: userWallet.address,
			tokenName: supportedToken.name,
			icon: supportedToken.icon
		})
		.from(userWallet)
		.innerJoin(supportedToken, eq(supportedToken.symbol, userWallet.tokenSymbol))
		.where(eq(userWallet.userId, userId))
		.orderBy(supportedToken.sortOrder);
}

export async function getAllWalletAddresses() {
	return db
		.select({
			userId: userWallet.userId,
			tokenSymbol: userWallet.tokenSymbol,
			address: userWallet.address
		})
		.from(userWallet);
}

export async function getBalanceTotalsByUser() {
	return db
		.select({
			userId: userWallet.userId,
			total: sql<string>`coalesce(sum(${userWallet.amountUSD}), 0)::text`
		})
		.from(userWallet)
		.groupBy(userWallet.userId);
}

export async function getBalanceTotalsByUserIds(userIds: string[]) {
	if (userIds.length === 0) return [];
	return db
		.select({
			userId: userWallet.userId,
			total: sql<string>`coalesce(sum(${userWallet.amountUSD}), 0)::text`
		})
		.from(userWallet)
		.where(inArray(userWallet.userId, userIds))
		.groupBy(userWallet.userId);
}

// ============ Write ============

// NOTE: Do NOT add a `setBalance` or `updateWalletBalance` here.
// All wallet amount/amountUSD writes go through src/lib/server/core/ledgerEngine.ts
// (specifically updateWalletCache in ledgerQueries, called inside the engine's atomic transactions).

// NOTE: Do NOT add an address-write function here. Deposit addresses are issued
// once at signup by authService via generateDisplayAddress. Admins cannot
// create, assign, or edit wallets.

export async function createDefaultWalletsForUser(
	userId: string,
	wallets: Array<{ symbol: string; address: string }>
) {
	if (wallets.length === 0) return;
	await db.insert(userWallet).values(
		wallets.map(({ symbol, address }) => ({
			userId,
			tokenSymbol: symbol,
			amount: '0',
			amountUSD: '0',
			address
		}))
	);
}
