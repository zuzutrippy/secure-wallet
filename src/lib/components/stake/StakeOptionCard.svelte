<!-- src/lib/components/stake/StakeOptionCard.svelte -->
<script lang="ts">
  import { addToast } from '$lib/stores/toastStore';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';

  interface Option {
    token: string;
    tokenName: string;
    apy: number;
    minStake: string;
    lockPeriod: string;
    available: boolean;
    color: string;
    icon: string;
  }

  let { option }: { option: Option } = $props();

  let formOpen = $state(false);
  let amount = $state('');
  let submitting = $state(false);

  async function submitStake() {
    if (!amount || submitting) return;
    submitting = true;

    const body = new FormData();
    body.set('token', option.token);
    body.set('lockPeriod', option.lockPeriod);
    body.set('amount', amount);

    try {
      const response = await fetch('/stake?/createStake', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const data = result.data as { status?: string; holdReason?: 'processing' | 'compliance' | null } | undefined;
        const status = data?.status ?? 'pending';
        if (status === 'pending-review') {
          const message = data?.holdReason === 'compliance'
            ? `${option.token} stake submitted for review`
            : `${option.token} stake processing — rewards begin once confirmed`;
          addToast(message, 'info');
        } else {
          addToast(`Staked ${amount} ${option.token} successfully`, 'success');
        }
        formOpen = false;
        amount = '';
        await invalidateAll();
      } else {
        const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        addToast(data?.error ?? `Failed to stake ${option.token}`, 'error');
      }
    } catch {
      addToast('Network error', 'error');
    } finally {
      submitting = false;
    }
  }
</script>

<div class="glass-card p-6 flex flex-col">
  <div class="flex items-center gap-3 mb-4">
    <div class="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style="background: {option.color}15;">
      <img src={option.icon || `/crypto-icons/${option.token.toLowerCase()}.svg`} alt={option.token} class="w-7 h-7" />
    </div>
    <div>
      <h3 class="text-base font-semibold text-primary">{option.tokenName}</h3>
      <p class="text-xs text-dim">{option.token} Staking</p>
    </div>
  </div>

  <p class="font-display text-2xl font-bold text-accent mb-4">{option.apy}% <span class="text-sm font-sans font-normal text-muted">APY</span></p>

  <div class="space-y-2 text-sm flex-1">
    <div class="flex justify-between">
      <span class="text-muted">Min Stake</span>
      <span class="text-primary">{option.minStake}</span>
    </div>
    <div class="flex justify-between">
      <span class="text-muted">Lock Period</span>
      <span class="text-primary">{option.lockPeriod}</span>
    </div>
  </div>

  {#if !formOpen}
    <button type="button" class="btn-gold w-full mt-5 text-sm" disabled={!option.available} onclick={() => formOpen = true}>
      Stake →
    </button>
  {:else}
    <div class="mt-5 space-y-2">
      <input
        type="number"
        step="any"
        min="0"
        class="input-dark input-mono text-sm w-full"
        placeholder="Amount in {option.token}"
        bind:value={amount}
      />
      <div class="flex gap-2">
        <button type="button" class="btn-ghost flex-1 text-sm" disabled={submitting} onclick={() => { formOpen = false; amount = ''; }}>Cancel</button>
        <button type="button" class="btn-gold flex-1 text-sm" disabled={!amount || submitting} onclick={submitStake}>
          {submitting ? 'Staking…' : 'Confirm'}
        </button>
      </div>
    </div>
  {/if}
</div>
