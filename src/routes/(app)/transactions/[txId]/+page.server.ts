// src/routes/(app)/transactions/[txId]/+page.server.ts
import { redirect } from '@sveltejs/kit';
import { getFullTransactionById } from '$lib/server/queries/transactionQueries';
import { getTokenBySymbol } from '$lib/server/queries/tokenQueries';
import { getNetworkByToken, getConfirmationThreshold } from '$lib/server/providers/blockchainProvider';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const userId = locals.user!.id;
	const tx = await getFullTransactionById(params.txId);

	if (!tx || tx.userId !== userId) {
		redirect(303, '/transactions');
	}

	const token = await getTokenBySymbol(tx.token);
	const tokenTo = tx.tokenTo ? await getTokenBySymbol(tx.tokenTo) : null;
	const network = getNetworkByToken(tx.token);
	const confirmationsRequired = network ? getConfirmationThreshold(network) : null;

	return {
		tx: {
			id: tx.id,
			type: tx.type,
			status: tx.status,
			token: tx.token,
			tokenTo: tx.tokenTo,
			amount: tx.amount,
			amountUSD: Number(tx.amountUSD),
			amountTo: tx.amountTo,
			fromAddress: tx.fromAddress,
			toAddress: tx.toAddress,
			txHash: tx.txHash ?? null,
			fee: tx.fee,
			feeUSD: Number(tx.feeUSD),
			block: tx.block,
			confirmations: tx.confirmations,
			flagReason: tx.flagReason,
			rejectedReason: tx.rejectedReason,
			date: tx.date.toISOString(),
			createdAt: tx.createdAt.toISOString()
		},
		tokenInfo: token ? { name: token.name, symbol: token.symbol, icon: token.icon } : null,
		tokenToInfo: tokenTo ? { name: tokenTo.name, symbol: tokenTo.symbol, icon: tokenTo.icon } : null,
		network,
		confirmationsRequired
	};
};
