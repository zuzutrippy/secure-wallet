// src/lib/types/withdrawal.ts
import type { withdrawalRequest, bankAccount } from '$lib/server/db/schema';

export type WithdrawalRequest = typeof withdrawalRequest.$inferSelect;
export type BankAccount = typeof bankAccount.$inferSelect;
