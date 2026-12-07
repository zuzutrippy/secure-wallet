<!-- src/lib/components/dashboard/PortfolioCard.svelte -->
<script lang="ts">
  import { ArrowUpRight, ArrowDownRight } from 'lucide-svelte';
  import { formatTokenAmount } from '$lib/utils/format';

  function generateSparkline(trend: 'up' | 'down' | 'flat', points: number = 24): number[] {
    const data: number[] = [];
    let value = 50 + Math.random() * 20;
    for (let i = 0; i < points; i++) {
      const noise = (Math.random() - 0.5) * 6;
      let drift = 0;
      if (trend === 'up') drift = 0.4;
      else if (trend === 'down') drift = -0.4;
      value += drift + noise;
      value = Math.max(10, Math.min(90, value));
      data.push(Math.round(value * 100) / 100);
    }
    return data;
  }

  interface Holding {
    symbol: string;
    amount: string;
    amountUSD: number;
  }

  interface PortfolioTotal {
    totalUSD: number;
    totalBTC: number;
    change24h: number;
    change24hUSD: number;
  }

  let { portfolioTotal, wallets }: { portfolioTotal: PortfolioTotal; wallets: Holding[] } = $props();

  const sparkTrend = $derived(portfolioTotal.change24h >= 0 ? 'up' : 'down');
  const sparkData = $derived(generateSparkline(sparkTrend, 48));
  const topHoldings = $derived(wallets.filter(t => t.amountUSD > 0).slice(0, 3));
  const isPositive = $derived(portfolioTotal.change24h >= 0);

  const width = 800;
  const height = 80;
  const padding = 4;
  const min = $derived(Math.min(...sparkData));
  const max = $derived(Math.max(...sparkData));
  const range = $derived(max - min || 1);

  const points = $derived(sparkData.map((val, i) => {
    const x = (i / (sparkData.length - 1)) * width;
    const y = height - padding - ((val - min) / range) * (height - padding * 2);
    return `${x},${y}`;
  }));

  const linePath = $derived(`M${points.join(' L')}`);
  const areaPath = $derived(`${linePath} L${width},${height} L0,${height} Z`);
</script>

<div class="glass-card p-8">
  <p class="stat-label mb-2">Total Portfolio Value</p>
  <p class="font-display text-[2.5rem] font-bold text-primary leading-tight">
    ${portfolioTotal.totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
  </p>
  <p class="font-mono text-sm text-muted mt-1">{portfolioTotal.totalBTC.toFixed(8)} BTC</p>

  <div class="flex items-center gap-1.5 mt-2">
    {#if isPositive}
      <ArrowUpRight size={16} class="text-success" />
      <span class="text-success text-sm font-medium">
        +${portfolioTotal.change24hUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({portfolioTotal.change24h}%)
      </span>
    {:else}
      <ArrowDownRight size={16} class="text-danger" />
      <span class="text-danger text-sm font-medium">
        ${portfolioTotal.change24hUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({portfolioTotal.change24h}%)
      </span>
    {/if}
  </div>

  <div class="mt-6 -mx-2">
    <svg viewBox="0 0 {width} {height}" class="w-full" preserveAspectRatio="none" style="height: 80px;">
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.1" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#sparkFill)" />
      <path d={linePath} fill="none" stroke="var(--accent)" stroke-width="1.5" />
    </svg>
  </div>

  <div class="flex items-center gap-3 mt-4 text-sm text-muted">
    {#each topHoldings as token, i}
      {#if i > 0}
        <span class="text-faint">·</span>
      {/if}
      <span>
        <span class="text-primary font-medium">{token.symbol}:</span>
        {formatTokenAmount(token.amount, token.symbol)}
      </span>
    {/each}
  </div>
</div>
