// src/lib/types/transaction.ts
import type { transaction, txStatusEnum, txTypeEnum } from '$lib/server/db/schema';

export type TransactionStatus = (typeof txStatusEnum.enumValues)[number];
export type TransactionType = (typeof txTypeEnum.enumValues)[number];

export type Transaction = typeof transaction.$inferSelect;

export interface CreateTransactionWithApprovalInput {
	userId: string;
	type: TransactionType;
	token: string;
	tokenTo?: string | null;
	amount: string;
	amountTo?: string | null;
	amountUSD: number;
	fromAddress?: string;
	toAddress?: string;
	/** Raw network fee from Tatum — the resolver converts to USD and adds platform fee */
	networkFee?: string;
	ipAddress?: string | null;
}
