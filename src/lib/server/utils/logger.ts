// src/lib/server/utils/logger.ts

/**
 * Dev-only logging utility.
 *
 * Logs are visible during `vite dev` and completely absent in production
 * builds. Uses Vite's `import.meta.env.DEV` which is compiled to `false`
 * at build time — the entire log call is tree-shaken out.
 *
 * Usage:
 *   import { devLog, devWarn, devError } from '$lib/server/utils/logger';
 *   devLog('gate', 'approval check', { userId, amountUSD, required });
 *
 * Tags follow the same convention as provider errors: [tag] message
 *   [ledger] debit — locks wallet, checks balance
 *   [gate] approval rules — 2 rules matched
 *   [stake] createStakeWithApproval — calling gate
 *   [event] emit transaction.approved — 4 handlers registered
 *   [route:stake] createStake action — parsing form
 */

const isDev = import.meta.env.DEV;

export function devLog(tag: string, message: string, data?: unknown): void {
	if (!isDev) return;
	if (data !== undefined) {
		console.log(`[${tag}] ${message}`, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
	} else {
		console.log(`[${tag}] ${message}`);
	}
}

export function devWarn(tag: string, message: string, data?: unknown): void {
	if (!isDev) return;
	if (data !== undefined) {
		console.warn(`[${tag}] ${message}`, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
	} else {
		console.warn(`[${tag}] ${message}`);
	}
}

export function devError(tag: string, message: string, data?: unknown): void {
	if (!isDev) return;
	if (data !== undefined) {
		console.error(`[${tag}] ${message}`, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
	} else {
		console.error(`[${tag}] ${message}`);
	}
}
