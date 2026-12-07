<!-- src/lib/components/stake/ActiveStakeCard.svelte -->
<script lang="ts">
  import { addToast } from '$lib/stores/toastStore';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';

  interface Position {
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

  let { position }: { position: Position } = $props();

  let submitting = $state(false);

  const stakedDate = $derived(new Date(position.stakedSince).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));

  async function handleAction(action: string) {
    if (submitting) return;
    submitting = true;

    const body = new FormData();
    body.set('id', position.id);

    try {
      const response = await fetch(`/stake?/${action}`, { method: 'POST', body });
      const result = deserialize(await response.text());

      if (result.type === 'success') {
        const messages: Record<string, string> = {
          claimRewards: `Claimed rewards for ${position.token}`,
          unstake: `Unstake submitted for ${position.amount} ${position.token} — awaiting approval`
        };
        addToast(messages[action] ?? 'Action completed', 'success');
        await invalidateAll();
      } else {
        const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        addToast(data?.error ?? 'Action failed', 'error');
      }
    } catch {
      addToast('Network error', 'error');
    } finally {
      submitting = false;
    }
  }
</script>

<div class="glass-card p-5 h-full flex flex-col {position.status === 'pending' ? 'opacity-75' : ''}">
  <div class="flex items-center justify-between mb-4">
    <div class="flex items-center gap-3">
      {#if position.icon}
        <div class="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style="background: {position.color}15;">
          <img src={position.icon} alt={position.token} class="w-7 h-7" />
        </div>
      {/if}
      <div>
        <h3 class="text-base font-semibold text-primary">{position.tokenName} Staking</h3>
        <div class="flex items-center gap-1.5 mt-0.5">
          <span class="status-dot {
            position.status === 'active' ? 'status-confirmed' :
            position.status === 'pending' ? 'status-pending' :
            position.status === 'unstaking' ? 'status-pending' :
            'status-failed'
          }"></span>
          <span class="text-xs {
            position.status === 'active' ? 'text-success' :
            position.status === 'pending' ? 'text-warn' :
            'text-accent'
          }">
            {position.status === 'pending' ? 'Pending Approval' : position.status[0].toUpperCase() + position.status.slice(1)}
          </span>
        </div>
      </div>
    </div>
    <span class="font-display text-xl font-bold text-accent">{position.apy}% <span class="text-xs font-sans font-normal text-muted">APY</span></span>
  </div>

  <div class="space-y-2.5 text-sm flex-1">
    <div class="flex justify-between">
      <span class="text-muted">Amount Staked</span>
      <div class="text-right">
        <span class="font-mono text-primary">{position.amount} {position.token}</span>
        <span class="text-dim ml-1">(${position.amountUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })})</span>
      </div>
    </div>
    <div class="flex justify-between">
      <span class="text-muted">Rewards Earned</span>
      <span class="font-mono {position.status === 'pending' ? 'text-faint' : 'change-positive'}">
        {#if position.status === 'pending'}
          —
        {:else if position.unclaimedRewards !== '0'}
          {parseFloat(position.unclaimedRewards).toFixed(8)} {position.token}
        {:else}
          {position.rewardsEarned} {position.token}
        {/if}
      </span>
    </div>
    <div class="flex justify-between">
      <span class="text-muted">Days Staked</span>
      <span class="text-primary">{position.status === 'pending' ? '—' : `${position.daysStaked} days`}</span>
    </div>
    <div class="flex justify-between">
      <span class="text-muted">Staked Since</span>
      <span class="text-primary">{stakedDate}</span>
    </div>
    <div class="flex justify-between">
      <span class="text-muted">Lock Period</span>
      <span class="text-primary">{position.lockPeriod}</span>
    </div>
  </div>

  <div class="flex gap-3 mt-4 pt-4 border-t border-white-5">
    {#if position.status === 'pending'}
        <div class="flex items-center justify-center gap-2 w-full py-1">
            <div class="w-2 h-2 rounded-full bg-warning animate-pulse"></div>
            <span class="text-sm text-warn">Awaiting Approval</span>
        </div>
    {:else if position.status === 'unstaking'}
        <div class="flex items-center justify-center gap-2 w-full py-1">
            <div class="w-2 h-2 rounded-full bg-warning animate-pulse"></div>
            <span class="text-sm text-warn">Unstaking — Awaiting Approval</span>
        </div>
    {:else if position.canUnstake}
        <button type="button" class="btn-gold-outline flex-1 text-sm"
                disabled={submitting || position.status !== 'active'}
                onclick={() => handleAction('unstake')}>
            {submitting ? 'Processing…' : 'Unstake'}
        </button>
        <button type="button" class="btn-gold flex-1 text-sm"
                disabled={submitting || position.status !== 'active' || parseFloat(position.unclaimedRewards) <= 0}
                onclick={() => handleAction('claimRewards')}>
            {submitting ? 'Processing…' : 'Claim Rewards'}
        </button>
    {:else}
        <button type="button" class="btn-ghost flex-1 text-sm opacity-50 cursor-not-allowed" disabled
                title="Locked for {position.daysUntilUnlock} more days">
            Locked ({position.daysUntilUnlock}d)
        </button>
        <button type="button" class="btn-gold flex-1 text-sm"
                disabled={submitting || position.status !== 'active' || parseFloat(position.unclaimedRewards) <= 0}
                onclick={() => handleAction('claimRewards')}>
            {submitting ? 'Processing…' : 'Claim Rewards'}
        </button>
    {/if}
  </div>
</div>
