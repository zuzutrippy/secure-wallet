// src/lib/types/wallet.ts
import type { userWallet } from '$lib/server/db/schema';

export interface WalletToken {
	symbol: string;
	name: string;
	amount: string;
	amountUSD: number;
	price: number;
	change24h: number;
	color: string;
	icon: string;
	address: string;
}

export type UserWallet = typeof userWallet.$inferSelect;
