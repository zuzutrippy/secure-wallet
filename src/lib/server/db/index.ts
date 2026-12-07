// src/lib/server/db/index.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { DATABASE_URL } from '$env/static/private';
import {
	account,
	adminApprovalRule,
	appSetting,
	auditLog,
	bankAccount,
	domainEvent,
	kycRecord,
	kycTier,
	ledgerEntry,
	notification,
	pendingHold,
	session,
	stakeOption,
	stakePosition,
	supportedToken,
	supportTicket,
	ticketMessage,
	transaction,
	user,
	userProfile,
	userSettings,
	userWallet,
	verification,
	withdrawalRequest
} from './schema';

const schema = {
	account,
	adminApprovalRule,
	appSetting,
	auditLog,
	bankAccount,
	domainEvent,
	kycRecord,
	kycTier,
	ledgerEntry,
	notification,
	pendingHold,
	session,
	stakeOption,
	stakePosition,
	supportedToken,
	supportTicket,
	ticketMessage,
	transaction,
	user,
	userProfile,
	userSettings,
	userWallet,
	verification,
	withdrawalRequest
};

const client = postgres(DATABASE_URL);
export const db = drizzle(client, { schema });

/** Transaction handle type — used by ledgerQueries for atomic operations */
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
