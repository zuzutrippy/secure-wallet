// src/lib/types/admin.ts
import type { adminApprovalRule, auditLog } from '$lib/server/db/schema';
import type { TransactionType } from '$lib/types/transaction';

export type AdminApprovalRule = typeof adminApprovalRule.$inferSelect;
export type AuditLogEntry = typeof auditLog.$inferSelect;

export interface ApprovalContext {
	userId: string;
	txType: TransactionType;
	amountUSD: number;
}

export interface ApprovalResult {
	required: boolean;
	matchedRules: string[];
}

export interface AdminTxResult {
	error?: string;
}
