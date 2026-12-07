<!-- src/lib/components/stake/StakingSummary.svelte -->
<script lang="ts">
  interface Position {
    amountUSD: number;
    rewardsUSD: number;
    apy: number;
    status: string;
  }

  let { positions }: { positions: Position[] } = $props();

  const active = $derived(positions.filter((p) => p.status === 'active'));
  const totalStaked = $derived(active.reduce((s, p) => s + p.amountUSD, 0));
  const totalRewards = $derived(active.reduce((s, p) => s + p.rewardsUSD, 0));
  const activeCount = $derived(active.length);
  const avgAPY = $derived(active.length > 0 ? active.reduce((s, p) => s + p.apy, 0) / active.length : 0);
</script>

<div class="glass-card p-6">
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-6">
    <div>
      <p class="stat-label mb-1">Total Staked</p>
      <p class="stat-value">${totalStaked.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
    </div>
    <div>
      <p class="stat-label mb-1">Total Rewards</p>
      <p class="stat-value change-positive">${totalRewards.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
    </div>
    <div>
      <p class="stat-label mb-1">Active Stakes</p>
      <p class="stat-value">{activeCount}</p>
    </div>
    <div>
      <p class="stat-label mb-1">Avg APY</p>
      <p class="stat-value text-accent">{avgAPY.toFixed(1)}%</p>
    </div>
  </div>
</div>
