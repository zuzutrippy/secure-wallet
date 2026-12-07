<!-- src/lib/components/dashboard/PortfolioChart.svelte -->
<script lang="ts">
  interface Holding {
    symbol: string;
    color: string;
    amountUSD: number;
  }

  let { wallets, totalUSD }: { wallets: Holding[]; totalUSD: number } = $props();

  const holdingTokens = $derived(wallets.filter(t => t.amountUSD > 0));

  const segments = $derived(
    holdingTokens.map(t => ({
      symbol: t.symbol,
      color: t.color,
      percentage: totalUSD > 0 ? (t.amountUSD / totalUSD) * 100 : 0,
      amountUSD: t.amountUSD
    }))
  );

  const size = 160;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const arcs = $derived.by(() => {
    let offset = 0;
    return segments.map(seg => {
      const dashLength = (seg.percentage / 100) * circumference;
      const dashOffset = -offset;
      offset += dashLength;
      return { ...seg, dashLength, dashOffset };
    });
  });

  const displayTotal = $derived(Math.round(totalUSD).toLocaleString('en-US'));
</script>

<div class="glass-card p-6">
  <div class="flex items-center justify-between mb-6">
    <h3 class="text-base font-semibold text-primary">Portfolio Allocation</h3>
  </div>

  <div class="flex flex-col md:flex-row items-center gap-8">
    <div class="relative flex-shrink-0">
      <svg width={size} height={size} class="transform -rotate-90">
        {#each arcs as arc}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={arc.color}
            stroke-width={strokeWidth}
            stroke-dasharray="{arc.dashLength} {circumference - arc.dashLength}"
            stroke-dashoffset={arc.dashOffset}
            stroke-linecap="round"
          />
        {/each}
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center">
        <span class="font-display text-lg font-bold text-primary">${displayTotal}</span>
        <span class="text-[0.625rem] text-dim">Total</span>
      </div>
    </div>

    <div class="flex-1 space-y-3 w-full">
      {#each segments as seg}
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="w-2 h-2 rounded-full flex-shrink-0" style="background: {seg.color}"></span>
            <span class="text-sm font-semibold text-primary">{seg.symbol}</span>
            <span class="text-sm text-muted">{seg.percentage.toFixed(1)}%</span>
          </div>
          <span class="text-sm font-mono text-primary">
            ${seg.amountUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </span>
        </div>
      {/each}
    </div>
  </div>
</div>
