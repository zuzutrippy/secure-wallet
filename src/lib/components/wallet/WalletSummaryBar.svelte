<!-- src/lib/components/wallet/WalletSummaryBar.svelte -->
<script lang="ts">
  let {
    totalUSD,
    availableUSD,
    stakedUSD,
    stakingAPY = 0
  }: {
    totalUSD: number;
    availableUSD: number;
    stakedUSD: number;
    stakingAPY?: number;
  } = $props();
</script>

<div class="glass-card p-6">
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
    <div>
      <p class="stat-label mb-1">Total Balance</p>
      <p class="stat-value">${totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
    </div>
    <div>
      <p class="stat-label mb-1">Available</p>
      <p class="font-display text-xl font-bold text-primary">
        ${availableUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}
      </p>
    </div>
    <div>
      <p class="stat-label mb-1">Staked</p>
      <div class="flex items-center gap-2">
        <p class="font-display text-xl font-bold text-primary">
          ${stakedUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </p>
        {#if stakingAPY > 0}
          <span class="badge-gold">Earning {stakingAPY}%</span>
        {/if}
      </div>
    </div>
  </div>
</div>
