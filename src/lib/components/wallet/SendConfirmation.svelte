<!-- src/lib/components/wallet/SendConfirmation.svelte -->
<script lang="ts">
  import { AlertTriangle } from 'lucide-svelte';
  import Skeleton from '$lib/components/shared/Skeleton.svelte';
  import type { FeeEstimate } from '$lib/types/providers/gasFees';
  import { truncateAddress } from '$lib/utils/format';

  type Tier = 'slow' | 'standard' | 'fast';

  let {
    token,
    amount,
    amountUSD,
    fromAddress,
    toAddress,
    network,
    fees,
    feesLoading,
    selectedTier,
    platformFee,
    submitting = false,
    onSelectTier,
    onConfirm,
    onCancel
  }: {
    token: string;
    amount: string;
    amountUSD: string;
    fromAddress: string;
    toAddress: string;
    network: string;
    fees: FeeEstimate | null;
    feesLoading: boolean;
    selectedTier: Tier;
    platformFee: { percent: number; enabled: boolean; feeNative: string; feeUSD: string } | null;
    submitting?: boolean;
    onSelectTier: (tier: Tier) => void;
    onConfirm: () => void;
    onCancel: () => void;
  } = $props();

  const tierOrder: Tier[] = ['slow', 'standard', 'fast'];

  const selectedFeeNative = $derived(fees ? fees[selectedTier].estimatedFeeNative : '—');
  const selectedFeeUSD = $derived(fees ? fees[selectedTier].estimatedFeeUSD : '—');

  const computedTotalFee = $derived.by(() => {
    if (!fees) return '—';
    const networkNum = parseFloat(fees[selectedTier].estimatedFeeNative.split(' ')[0]) || 0;
    const platformNum = platformFee?.enabled
      ? parseFloat(platformFee.feeNative.split(' ')[0]) || 0
      : 0;
    const total = networkNum + platformNum;
    const symbol = fees[selectedTier].estimatedFeeNative.split(' ')[1] ?? token;
    return `${total.toFixed(8).replace(/\.?0+$/, '')} ${symbol}`;
  });

  const totalNative = $derived.by(() => {
    if (!fees) return `${amount} ${token}`;
    const networkNum = parseFloat(fees[selectedTier].estimatedFeeNative.split(' ')[0]) || 0;
    const platformNum = platformFee?.enabled
      ? parseFloat(platformFee.feeNative.split(' ')[0]) || 0
      : 0;
    const totalFee = networkNum + platformNum;
    const feeSymbol = fees[selectedTier].estimatedFeeNative.split(' ')[1] ?? token;
    const amountNum = parseFloat(amount) || 0;

    if (feeSymbol === token) {
      return `${(amountNum + totalFee).toFixed(8).replace(/\.?0+$/, '')} ${token}`;
    }
    return `${amount} ${token} + ${totalFee.toFixed(8).replace(/\.?0+$/, '')} ${feeSymbol}`;
  });

  const totalUSD = $derived.by(() => {
    if (!fees) return amountUSD;
    const amountNumUSD = parseFloat(amountUSD.replace(/[^0-9.-]/g, '')) || 0;
    const networkUSD = parseFloat(fees[selectedTier].estimatedFeeUSD.replace(/[^0-9.-]/g, '')) || 0;
    const platformUSD = platformFee?.enabled
      ? parseFloat(platformFee.feeUSD.replace(/[^0-9.-]/g, '')) || 0
      : 0;
    return `~$${(amountNumUSD + networkUSD + platformUSD).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  });
</script>

<div class="space-y-5">
  <!-- Sending -->
  <div>
    <p class="stat-label mb-2">Sending</p>
    <div class="rounded-lg border border-elevated p-3 flex items-center justify-between">
      <span class="font-mono text-lg font-semibold text-primary">{amount} {token}</span>
      <span class="text-sm text-muted">~{amountUSD}</span>
    </div>
  </div>

  <!-- From / To / Network -->
  <div class="space-y-3">
    <div>
      <p class="stat-label mb-1">From</p>
      <p class="font-mono text-sm text-primary">{truncateAddress(fromAddress)}</p>
    </div>
    <div>
      <p class="stat-label mb-1">To</p>
      <p class="font-mono text-sm text-primary">{truncateAddress(toAddress)}</p>
    </div>
    <div>
      <p class="stat-label mb-1">Network</p>
      <p class="text-sm text-primary">{network}</p>
    </div>
  </div>

  <div class="divider"></div>

  <!-- Network fee -->
  <div>
    <p class="stat-label mb-2">Network Fee</p>

    {#if feesLoading}
      <div class="space-y-2">
        <Skeleton height="2.75rem" />
        <Skeleton height="2.75rem" />
        <Skeleton height="2.75rem" />
      </div>
    {:else if fees}
      <div class="space-y-1.5" role="radiogroup" aria-label="Network fee tier">
        {#each tierOrder as tier}
          {@const t = fees[tier]}
          <button
            type="button"
            role="radio"
            aria-checked={selectedTier === tier}
            class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-left {selectedTier === tier ? 'border-accent-40 bg-accent-5 border-l-2 border-l-accent' : 'border-white-5 hover:border-white-10'}"
            onclick={() => onSelectTier(tier)}
          >
            <span class="w-3 h-3 rounded-full border-2 flex items-center justify-center flex-shrink-0 {selectedTier === tier ? 'border-accent' : 'border-muted-strong'}">
              {#if selectedTier === tier}
                <span class="w-1.5 h-1.5 rounded-full bg-accent"></span>
              {/if}
            </span>
            <span class="flex-1 text-sm text-primary">{t.label}</span>
            <span class="text-xs text-muted">~{t.estimatedFeeUSD}</span>
            <span class="text-xs text-dim">{t.estimatedTime}</span>
          </button>
        {/each}
      </div>
      <div class="space-y-1 mt-3">
        <div class="flex justify-between text-xs text-muted font-mono">
          <span>Network fee</span>
          <span>{selectedFeeNative}</span>
        </div>
        {#if platformFee?.enabled}
          <div class="flex justify-between text-xs text-muted font-mono">
            <span>Platform fee ({platformFee.percent}%)</span>
            <span>{platformFee.feeNative}</span>
          </div>
        {/if}
        <div class="divider !my-2"></div>
        <div class="flex justify-between text-xs text-primary font-mono">
          <span>Total fee</span>
          <span>{computedTotalFee}</span>
        </div>
      </div>
    {:else}
      <p class="text-sm text-muted">
        Fee estimates unavailable. You can still proceed — fees will be calculated at time of submission.
      </p>
    {/if}
  </div>

  <div class="divider"></div>

  <!-- Total -->
  <div class="flex items-start justify-between">
    <div>
      <p class="stat-label mb-1">Total</p>
      <p class="font-mono text-base font-semibold text-primary">{totalNative}</p>
    </div>
    <p class="text-sm text-muted mt-5">{totalUSD}</p>
  </div>

  <!-- Warning -->
  <div class="rounded-lg p-3 bg-warning-5 border-l-[3px] border-l-warning">
    <div class="flex items-start gap-2">
      <AlertTriangle size={16} class="text-warn flex-shrink-0 mt-0.5" />
      <p class="text-sm text-secondary">This action cannot be reversed once confirmed.</p>
    </div>
  </div>

  <!-- Actions -->
  <div class="flex gap-3 pt-2">
    <button
      type="button"
      class="btn-ghost flex-1"
      disabled={submitting}
      onclick={onCancel}
    >
      Back
    </button>
    <button
      type="button"
      class="btn-gold flex-1"
      disabled={feesLoading || submitting}
      onclick={onConfirm}
    >
      {#if feesLoading}
        Estimating fees…
      {:else if submitting}
        Processing…
      {:else}
        Confirm & Send
      {/if}
    </button>
  </div>
</div>
