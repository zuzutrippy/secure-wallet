<!-- src/lib/components/dashboard/RecentActivity.svelte -->
<script lang="ts">
  import { formatTokenAmount, formatTxUSD, formatRelativeTime } from '$lib/utils/format';

  interface Tx {
    id: string;
    type: string;
    status: string;
    token: string;
    tokenTo: string | null;
    amount: string;
    amountUSD: number;
    date: string;
  }

  let { transactions }: { transactions: Tx[] } = $props();

  function getDescription(tx: Tx): string {
    const amt = formatTokenAmount(tx.amount, tx.token);
    switch (tx.type) {
      case 'receive': return `Received ${amt} ${tx.token}`;
      case 'send': return `Sent ${amt} ${tx.token}`;
      case 'swap': return `Swapped ${tx.token} → ${tx.tokenTo ?? ''}`;
      case 'stake': return `Staked ${amt} ${tx.token}`;
      case 'unstake': return `Unstaked ${amt} ${tx.token}`;
      case 'withdrawal': return `Withdrew ${amt} ${tx.token}`;
      case 'deposit': return `Deposited ${amt} ${tx.token}`;
      default: return `${tx.type} ${amt} ${tx.token}`;
    }
  }

  function getStatusClass(status: string): string {
    switch (status) {
      case 'confirmed':
      case 'completed':
      case 'approved': return 'status-confirmed';
      case 'pending':
      case 'pending-review': return 'status-pending';
      case 'failed':
      case 'rejected':
      case 'flagged': return 'status-failed';
      default: return '';
    }
  }

  function isPending(status: string): boolean {
    return status === 'pending' || status === 'pending-review';
  }
</script>

<div class="glass-card p-5 h-full flex flex-col">
  <div class="flex items-center justify-between mb-4">
    <h3 class="text-base font-semibold text-primary">Recent Activity</h3>
    <a href="/transactions" class="text-sm font-medium text-accent hover:text-accent-light transition-colors">View All →</a>
  </div>

  <div class="flex-1">
    {#each transactions as tx, i}
      {@const usd = formatTxUSD(tx.amountUSD, tx.type)}
      <div class="flex items-start justify-between py-3 {i < transactions.length - 1 ? 'border-b border-white-3' : ''} {isPending(tx.status) ? 'opacity-75' : ''}">
        <div class="flex items-start gap-2.5 flex-1 min-w-0">
          <span class="status-dot {getStatusClass(tx.status)} mt-1.5 flex-shrink-0"></span>
          <div class="min-w-0">
            <p class="text-sm font-medium text-primary">{getDescription(tx)}</p>
            <div class="flex items-center gap-2 mt-0.5">
              <p class="text-sm font-mono {usd.class}">{usd.text}</p>
              {#if isPending(tx.status)}
                <span class="text-xs text-warn font-medium">Pending</span>
              {:else if tx.status === 'rejected'}
                <span class="text-xs text-danger font-medium">Rejected</span>
              {/if}
            </div>
          </div>
        </div>
        <span class="text-xs text-dim ml-4 mt-0.5 flex-shrink-0 whitespace-nowrap">{formatRelativeTime(tx.date)}</span>
      </div>
    {:else}
      <p class="text-sm text-dim py-8 text-center">No recent activity</p>
    {/each}
  </div>
</div>
