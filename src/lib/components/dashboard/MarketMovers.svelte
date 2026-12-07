<!-- src/lib/components/dashboard/MarketMovers.svelte -->
<script lang="ts">
  interface MoverToken {
    symbol: string;
    name: string;
    price: number;
    change24h: number;
    color: string;
  }

  let { tokens = [] as MoverToken[] }: { tokens?: MoverToken[] } = $props();

  const movers = $derived(
    [...tokens]
      .filter(t => t.change24h !== 0)
      .sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h))
      .slice(0, 4)
  );

  function dotColor(color: string): string {
    if (color === '#23292F') return '#8B9BB4';
    return color;
  }
</script>

<div class="glass-card p-5 h-full flex flex-col">
  <h3 class="text-base font-semibold text-primary mb-4">Market Movers</h3>

  <div class="flex-1 space-y-3">
    {#each movers as token}
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full flex-shrink-0" style="background: {dotColor(token.color)};"></span>
          <span class="text-sm font-semibold text-primary">{token.symbol}</span>
          <span class="text-xs text-muted">{token.name}</span>
        </div>
        <div class="flex items-center gap-4">
          <span class="text-sm font-mono text-primary w-28 text-right">
            ${token.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </span>
          <span class="text-sm font-mono w-16 text-right {token.change24h >= 0 ? 'text-success' : 'text-danger'}">
            {token.change24h > 0 ? '+' : ''}{token.change24h}%
          </span>
        </div>
      </div>
    {:else}
      <p class="text-sm text-dim">No market data available</p>
    {/each}
  </div>

  <div class="mt-4 pt-3 border-t border-white-5">
    <a href="/market" class="text-sm font-medium text-accent hover:text-accent-light transition-colors">See Market →</a>
  </div>
</div>
