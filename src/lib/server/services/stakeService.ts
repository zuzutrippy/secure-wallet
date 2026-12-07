// src/lib/server/services/stakeService.ts
import '$lib/server/handlers';
import {
	createStakePosition,
	getStakeOptionByToken,
	getStakePositionById,
	getStakePositionsByUserIdWithToken,
	markStakePositionUnstaking,
	updateStakePositionRewards,
	updateStakePositionStatus
} from '$lib/server/queries/stakeQueries';
import { createTransaction } from '$lib/server/queries/transactionQueries';
import { createTransactionWithApproval } from '$lib/server/services/transactionService';
import { credit, releaseHold } from '$lib/server/core/ledgerEngine';
import { emit } from '$lib/server/core/domainEvents';
import { resolveTokenToUSD } from '$lib/server/core/priceResolver';
import { calculateAccruedRewards, canUnstake } from '$lib/utils/stakeRewards';
import { devLog, devWarn } from '$lib/server/utils/logger';

// ============ Create Stake ============

export interface CreateStakeInput {
	userId: string;
	token: string;
	amount: string;
	lockPeriod: string;
	ipAddress: string | null;
}

/**
 * Creates a stake: parent transaction first, then child position linked via FK.
 *
 * Position status derives from the transaction:
 *   tx pending-review → position 'pending' (awaiting admin)
 *   tx pending/approved → position 'active'
 */
export async function createStakeWithApproval(input: CreateStakeInput) {
	const opt = await getStakeOptionByToken(input.token);
	if (!opt) return { error: `No staking option for ${input.token}` };

	devLog('stake', `createStakeWithApproval START`, { token: input.token, amount: input.amount, lockPeriod: input.lockPeriod });
	const tx = await createTransactionWithApproval({
		userId: input.userId,
		type: 'stake',
		token: input.token,
		amount: input.amount,
		amountUSD: 0,
		fromAddress: '',
		toAddress: 'staking-pool',
		networkFee: '0',
		ipAddress: input.ipAddress
	});

	if ('error' in tx) {
		devWarn('stake', `createStakeWithApproval FAILED`, { error: tx.error });
		return { error: tx.error };
	}

	devLog('stake', `gate returned`, { txId: tx.id, status: tx.status, approved: tx.approved });
	const positionStatus = tx.status === 'pending-review' ? 'pending' : 'active';

	try {
		const pos = await createStakePosition({
			userId: input.userId,
			transactionId: tx.id,
			token: input.token,
			amount: input.amount,
			amountUSD: tx.amountUSD ?? '0',
			apy: String(opt.apy),
			lockPeriod: input.lockPeriod,
			status: positionStatus
		});

		return { stakeId: pos.id, transactionId: tx.id, status: tx.status, holdReason: tx.holdReason };
	} catch (err) {
		// Child record failed — clean up the hold so funds aren't locked forever.
		await releaseHold(tx.id);
		devWarn('stake', `createStakePosition failed — hold released`);
		console.error('[stakeService] createStakePosition failed, hold released:', err);
		return { error: 'Failed to create stake position' };
	}
}

// ============ Claim Rewards ============

export interface ClaimRewardsInput {
	userId: string;
	positionId: string;
	ipAddress: string | null;
}

/**
 * Claims accrued rewards — instant credit, no admin approval needed.
 *
 * Rewards are earned by the user through staking. Claiming them is not
 * a spending action — it's the platform paying what it owes. The admin's
 * gate is when the user tries to withdraw or transfer these funds.
 *
 * Flow:
 *   1. Calculate unclaimed rewards
 *   2. Update position tracking (prevents double-claim)
 *   3. Credit wallet directly
 *   4. Record confirmed transaction for audit trail
 */
export async function claimStakeRewards(input: ClaimRewardsInput) {
	const pos = await getStakePositionById(input.positionId, input.userId);
	if (!pos) return { error: 'Stake not found' };
	if (pos.status !== 'active') return { error: 'Can only claim from active stakes' };

	const rewards = calculateAccruedRewards(
		pos.amount,
		Number(pos.apy),
		pos.stakedSince,
		pos.rewardsEarned
	);

	devLog('stake', `claimStakeRewards`, { positionId: input.positionId, token: pos.token, unclaimed: rewards.unclaimed, totalEarned: rewards.totalEarned });

	const MIN_CLAIMABLE = 0.00001; // ~$0.01 at most token prices
	const unclaimedNum = parseFloat(rewards.unclaimed);
	if (unclaimedNum < MIN_CLAIMABLE) return { error: 'No rewards to claim' };

	const resolved = await resolveTokenToUSD(pos.token, rewards.unclaimed);
	const rewardUSD = resolved ? resolved.amountUSD : '0';

	// 1. Mark rewards as claimed FIRST — prevents double-claim on rapid clicks
	await updateStakePositionRewards(input.positionId, rewards.totalEarned, rewardUSD);

	// 2. Create transaction record FIRST — credit() requires a transactionId
	const tx = await createTransaction({
		userId: input.userId,
		type: 'receive',
		status: 'confirmed',
		token: pos.token,
		amount: rewards.unclaimed,
		amountUSD: rewardUSD,
		fromAddress: 'staking-rewards',
		toAddress: '',
		fee: '0',
		feeUSD: '0'
	});

	// 3. Credit wallet directly — no gate, no approval needed
	const creditResult = await credit(input.userId, pos.token, rewards.unclaimed, tx.id);
	if (!creditResult.success) {
		return { error: `${pos.token} wallet not found` };
	}

	await emit({
		type: 'rewards.claimed',
		payload: {
			txId: tx.id,
			userId: input.userId,
			token: pos.token,
			amount: rewards.unclaimed,
			amountUSD: rewardUSD,
			positionId: input.positionId,
			ipAddress: input.ipAddress
		}
	});

	return { claimed: rewards.unclaimed, transactionId: tx.id };
}

// ============ Unstake ============

export interface UnstakeInput {
	userId: string;
	positionId: string;
	ipAddress: string | null;
}

/**
 * Unstakes a position — always requires admin review.
 *
 * The position moves to 'unstaking' immediately. No funds move until
 * the admin approves via processUnstakeApproval, which credits the
 * principal + any unclaimed rewards and marks the position 'completed'.
 *
 * This mirrors the cooldown period on Coinbase/Kraken — the admin
 * approval IS the cooldown. No separate timer needed.
 */
export async function unstakePosition(input: UnstakeInput) {
	const pos = await getStakePositionById(input.positionId, input.userId);
	if (!pos) return { error: 'Stake not found' };
	if (pos.status !== 'active') return { error: 'Stake is not active' };

	devLog('stake', `unstakePosition`, { positionId: input.positionId, token: pos.token, amount: pos.amount, status: pos.status });

	// Enforce lock period
	const lockInfo = canUnstake(pos.stakedSince, pos.lockPeriod);
	if (!lockInfo.allowed) {
		return {
			error: `This stake is locked for ${lockInfo.daysRemaining} more day${lockInfo.daysRemaining === 1 ? '' : 's'}`
		};
	}

	// Calculate unclaimed rewards — stored in transaction for admin approval
	const rewards = calculateAccruedRewards(
		pos.amount,
		Number(pos.apy),
		pos.stakedSince,
		pos.rewardsEarned
	);
	const unclaimedNum = parseFloat(rewards.unclaimed);

	// Resolve USD value for the transaction record
	const resolved = await resolveTokenToUSD(pos.token, pos.amount);
	const unstakeAmountUSD = resolved?.amountUSD ?? pos.amountUSD;

	// Create transaction directly with pending-review — unstakes always require admin
	const tx = await createTransaction({
		userId: input.userId,
		type: 'unstake',
		status: 'pending-review',
		token: pos.token,
		amount: pos.amount,
		amountTo: unclaimedNum > 0 ? rewards.unclaimed : null,
		amountUSD: String(unstakeAmountUSD),
		fromAddress: 'staking-pool',
		toAddress: '',
		fee: '0',
		feeUSD: '0',
		flagReason: 'Unstake requires admin approval'
	});

	// Mark position as unstaking — visible to user, no funds moved yet
	await markStakePositionUnstaking(input.positionId, input.userId);

	await emit({
		type: 'unstake.requested',
		payload: {
			txId: tx.id,
			userId: input.userId,
			token: pos.token,
			amount: pos.amount,
			amountUSD: String(unstakeAmountUSD),
			positionId: input.positionId,
			unclaimedRewards: unclaimedNum > 0 ? rewards.unclaimed : '0',
			ipAddress: input.ipAddress
		}
	});

	return { success: true, transactionId: tx.id, status: 'pending-review' as const };
}

// ============ Admin Approval Hooks ============

/**
 * Processes the deferred side effects of an unstake when admin approves.
 *
 * The generic CREDIT_ON_APPROVE in adminTransactionService already credited
 * tx.amount (the principal). This function handles the domain-specific parts:
 *   - Credit unclaimed rewards (stored in tx.amountTo)
 *   - Update stake position rewards tracking
 *   - Mark position as completed
 *
 * Called by adminTransactionService when approving a held 'unstake' transaction.
 */
export async function processUnstakeApproval(txId: string) {
	const { getFullTransactionById } = await import('$lib/server/queries/transactionQueries');

	const tx = await getFullTransactionById(txId);
	if (!tx) return;

	devLog('stake', `processUnstakeApproval`, { txId, token: tx.token, amount: tx.amount });

	// Credit unclaimed rewards if they were stored at submission time
	const rewardAmount = tx.amountTo;
	if (rewardAmount && parseFloat(rewardAmount) > 0) {
		await credit(tx.userId, tx.token, rewardAmount, txId);

		const resolved = await resolveTokenToUSD(tx.token, rewardAmount);
		const rewardUSD = resolved?.amountUSD ?? '0';

		const positions = await getStakePositionsByUserIdWithToken(tx.userId);
		const unstakingPos = positions.find(
			(p) => p.token === tx.token && p.status === 'unstaking'
		);

		if (unstakingPos) {
			const currentRewards = parseFloat(unstakingPos.rewardsEarned ?? '0');
			const newTotal = (currentRewards + parseFloat(rewardAmount)).toFixed(8);
			await updateStakePositionRewards(unstakingPos.id, newTotal, rewardUSD);
			await updateStakePositionStatus(unstakingPos.id, 'completed');
		}
	} else {
		// No rewards to claim — just mark the unstaking position as completed
		const positions = await getStakePositionsByUserIdWithToken(tx.userId);
		const unstakingPos = positions.find(
			(p) => p.token === tx.token && p.status === 'unstaking'
		);
		if (unstakingPos) {
			await updateStakePositionStatus(unstakingPos.id, 'completed');
		}
	}
}

// ============ Position Enrichment ============

type RawStakePosition = Awaited<ReturnType<typeof getStakePositionsByUserIdWithToken>>[number];

export interface EnrichedStakePosition {
	id: string;
	token: string;
	tokenName: string;
	amount: string;
	amountUSD: number;
	apy: number;
	rewardsEarned: string;
	rewardsUSD: number;
	unclaimedRewards: string;
	daysStaked: number;
	stakedSince: string;
	lockPeriod: string;
	canUnstake: boolean;
	daysUntilUnlock: number;
	status: string;
	color: string;
	icon: string;
}

/**
 * Enrich raw stake positions with accrued rewards, lock info, and serialized fields.
 * Centralizes mapping logic that previously lived in the stake route load function.
 */
export function enrichStakePositions(positions: RawStakePosition[]): EnrichedStakePosition[] {
	return positions.map((p) => {
		const apy = Number(p.apy);
		const rewards =
			p.status === 'active'
				? calculateAccruedRewards(p.amount, apy, p.stakedSince, p.rewardsEarned)
				: { totalEarned: p.rewardsEarned, unclaimed: '0', daysStaked: 0, dailyRate: 0 };

		const lockInfo = canUnstake(p.stakedSince, p.lockPeriod);

		return {
			id: p.id,
			token: p.token,
			tokenName: p.name ?? p.token,
			amount: p.amount,
			amountUSD: Number(p.amountUSD),
			apy,
			rewardsEarned: rewards.totalEarned,
			rewardsUSD: 0,
			unclaimedRewards: rewards.unclaimed,
			daysStaked: rewards.daysStaked,
			stakedSince: p.stakedSince.toISOString(),
			lockPeriod: p.lockPeriod,
			canUnstake: lockInfo.allowed,
			daysUntilUnlock: lockInfo.daysRemaining,
			status: p.status,
			color: p.color ?? '#243352',
			icon: p.icon ?? ''
		};
	});
}
