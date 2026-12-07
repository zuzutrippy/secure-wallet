// src/lib/server/utils/serializers.ts

/**
 * Serialize a transaction record for SvelteKit page data.
 * Converts Date objects to ISO strings for JSON serialization.
 */
export function serializeTransaction(t: {
	id: string;
	userId: string;
	type: string;
	status: string;
	token: string;
	tokenTo: string | null;
	amount: string;
	amountUSD: string;
	amountTo: string | null;
	fromAddress: string;
	toAddress: string;
	txHash: string | null;
	fee: string;
	feeUSD: string;
	block: number | null;
	confirmations: number;
	flagReason: string | null;
	rejectedReason: string | null;
	approvedBy: string | null;
	approvedAt: Date | null;
	date: Date;
	createdAt: Date;
}) {
	return {
		id: t.id,
		userId: t.userId,
		type: t.type,
		status: t.status,
		token: t.token,
		tokenTo: t.tokenTo,
		amount: t.amount,
		amountUSD: t.amountUSD,
		amountTo: t.amountTo,
		fromAddress: t.fromAddress,
		toAddress: t.toAddress,
		txHash: t.txHash,
		fee: t.fee,
		feeUSD: t.feeUSD,
		block: t.block,
		confirmations: t.confirmations,
		flagReason: t.flagReason,
		rejectedReason: t.rejectedReason,
		approvedBy: t.approvedBy,
		approvedAt: t.approvedAt?.toISOString() ?? null,
		date: t.date.toISOString(),
		createdAt: t.createdAt.toISOString()
	};
}

/**
 * Serialize a transaction for the user-facing transactions page.
 * Differs from `serializeTransaction` by flattening `fromAddress`/`toAddress`
 * to `from`/`to`, coercing USD fields to numbers, and omitting admin-only fields.
 */
export function serializeUserTransaction(t: {
	id: string;
	type: string;
	status: string;
	token: string;
	tokenTo: string | null;
	amount: string;
	amountUSD: string;
	amountTo: string | null;
	fromAddress: string;
	toAddress: string;
	txHash: string | null;
	fee: string;
	feeUSD: string;
	block: number | null;
	confirmations: number;
	flagReason: string | null;
	date: Date;
}) {
	return {
		id: t.id,
		type: t.type,
		status: t.status,
		token: t.token,
		tokenTo: t.tokenTo,
		amount: t.amount,
		amountUSD: Number(t.amountUSD),
		amountTo: t.amountTo,
		from: t.fromAddress,
		to: t.toAddress,
		txHash: t.txHash ?? '',
		fee: t.fee,
		feeUSD: Number(t.feeUSD),
		block: t.block,
		confirmations: t.confirmations,
		date: t.date.toISOString(),
		flagReason: t.flagReason
	};
}
