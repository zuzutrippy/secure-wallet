<!-- src/lib/components/swap/RecentSwaps.svelte -->
<script lang="ts">
  import { formatTokenAmount, formatRelativeTime } from '$lib/utils/format';

  interface Swap {
    id: string;
    status: string;
    token: string;
    tokenTo: string | null;
    amount: string;
    amountTo: string | null;
    date: string;
  }

  let { swaps }: { swaps: Swap[] } = $props();

</script>

<div class="glass-card p-5 mt-6">
  <div class="flex items-center justify-between mb-4">
    <h3 class="text-base font-semibold text-primary">Recent Swaps</h3>
    <a href="/transactions?type=swap" class="text-sm font-medium text-accent hover:text-accent-light transition-colors">View All</a>
  </div>

  {#if swaps.length === 0}
    <p class="text-sm text-dim text-center py-4">No recent swaps</p>
  {:else}
    <div>
      {#each swaps as tx, i}
        <div class="py-3 {i < swaps.length - 1 ? 'border-b border-white-3' : ''}">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="status-dot {tx.status === 'confirmed' || tx.status === 'completed' ? 'status-confirmed' : tx.status === 'flagged' || tx.status === 'rejected' || tx.status === 'failed' ? 'status-failed' : 'status-pending'}"></span>
              <span class="text-sm font-medium text-primary">{tx.token} → {tx.tokenTo ?? '—'}</span>
            </div>
            <span class="text-xs text-dim">{formatRelativeTime(tx.date)}</span>
          </div>
          <p class="text-xs font-mono text-muted mt-1 ml-[18px]">
            {formatTokenAmount(tx.amount, tx.token)} {tx.token} → {formatTokenAmount(tx.amountTo ?? '0', tx.tokenTo ?? '')} {tx.tokenTo ?? ''}
          </p>
        </div>
      {/each}
    </div>
  {/if}
</div>
