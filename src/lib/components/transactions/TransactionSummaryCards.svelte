<!-- src/lib/components/transactions/TransactionSummaryCards.svelte -->
<script lang="ts">
  let { summary }: {
    summary: {
      total: number;
      sent: number;
      received: number;
      pending: number;
      sentUSD: number;
      receivedUSD: number;
      pendingUSD: number;
    };
  } = $props();

  function fmt(n: number): string {
    return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }
</script>

<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
  <div class="glass-card p-5">
    <p class="stat-label mb-1">Total Transactions</p>
    <p class="stat-value">{summary.total}</p>
    <p class="text-xs text-dim mt-1">All time</p>
  </div>
  <div class="glass-card p-5">
    <p class="stat-label mb-1">Total Sent</p>
    <p class="stat-value">{summary.sent}</p>
    <p class="text-xs change-negative mt-1">-${fmt(summary.sentUSD)}</p>
  </div>
  <div class="glass-card p-5">
    <p class="stat-label mb-1">Total Received</p>
    <p class="stat-value">{summary.received}</p>
    <p class="text-xs change-positive mt-1">+${fmt(summary.receivedUSD)}</p>
  </div>
  <div class="glass-card p-5">
    <p class="stat-label mb-1">Pending</p>
    <div class="flex items-center gap-2">
      <p class="stat-value">{summary.pending}</p>
      {#if summary.pending > 0}
        <span class="status-dot status-pending"></span>
      {/if}
    </div>
    <p class="text-xs text-muted mt-1">${fmt(summary.pendingUSD)}</p>
  </div>
</div>
