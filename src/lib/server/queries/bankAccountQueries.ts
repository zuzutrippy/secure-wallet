// src/lib/server/queries/bankAccountQueries.ts
import { db } from '$lib/server/db';
import { bankAccount, user } from '$lib/server/db/schema';
import { and, asc, desc, eq } from 'drizzle-orm';

// ============ Read ============

export async function getBankAccountsByUserId(userId: string) {
	return db.select().from(bankAccount).where(eq(bankAccount.userId, userId));
}

export async function getBankAccountsByUserIdApproved(userId: string) {
	return db
		.select()
		.from(bankAccount)
		.where(and(eq(bankAccount.userId, userId), eq(bankAccount.status, 'approved')))
		.orderBy(desc(bankAccount.createdAt));
}

export async function getAllPendingBankAccounts() {
	return db
		.select({
			id: bankAccount.id,
			userId: bankAccount.userId,
			userName: user.name,
			userEmail: user.email,
			bankName: bankAccount.bankName,
			cardHolder: bankAccount.cardHolder,
			iban: bankAccount.iban,
			last4: bankAccount.last4,
			type: bankAccount.type,
			createdAt: bankAccount.createdAt
		})
		.from(bankAccount)
		.innerJoin(user, eq(user.id, bankAccount.userId))
		.where(eq(bankAccount.status, 'pending'))
		.orderBy(asc(bankAccount.createdAt));
}

export async function getBankAccountById(id: string) {
	const [row] = await db
		.select()
		.from(bankAccount)
		.where(eq(bankAccount.id, id))
		.limit(1);
	return row ?? null;
}

export async function hasAnyBankAccount(userId: string): Promise<boolean> {
	const rows = await db
		.select({ id: bankAccount.id })
		.from(bankAccount)
		.where(eq(bankAccount.userId, userId))
		.limit(1);
	return rows.length > 0;
}

export async function getBankAccountByIdAndUser(accountId: string, userId: string) {
	const [row] = await db
		.select({ id: bankAccount.id })
		.from(bankAccount)
		.where(and(eq(bankAccount.id, accountId), eq(bankAccount.userId, userId)))
		.limit(1);
	return row ?? null;
}

// ============ Write ============

export async function createBankAccount(data: {
	userId: string;
	bankName: string;
	cardHolder: string;
	iban: string;
	last4: string;
	type: string;
	isDefault: boolean;
}) {
	const [row] = await db
		.insert(bankAccount)
		.values(data)
		.returning({ id: bankAccount.id });
	return row;
}

export async function clearDefaultBankAccounts(userId: string) {
	await db
		.update(bankAccount)
		.set({ isDefault: false })
		.where(eq(bankAccount.userId, userId));
}

export async function markBankAccountDefault(accountId: string, userId: string) {
	await db
		.update(bankAccount)
		.set({ isDefault: true, updatedAt: new Date() })
		.where(and(eq(bankAccount.id, accountId), eq(bankAccount.userId, userId)));
}

export async function deleteBankAccount(accountId: string) {
	await db.delete(bankAccount).where(eq(bankAccount.id, accountId));
}

export async function updateBankAccountStatus(
	id: string,
	status: 'approved' | 'rejected',
	rejectedReason?: string | null
) {
	await db
		.update(bankAccount)
		.set({
			status,
			rejectedReason: rejectedReason ?? null,
			updatedAt: new Date()
		})
		.where(eq(bankAccount.id, id));
}

export async function setDefaultBankAccount(userId: string, accountId: string) {
	await clearDefaultBankAccounts(userId);
	await markBankAccountDefault(accountId, userId);
}
