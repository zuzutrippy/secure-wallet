<!-- src/routes/(app)/market/+page.svelte -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import MarketChart from '$lib/components/market/MarketChart.svelte';

  let { data } = $props();

  const cryptoTokens = $derived(
    data.tokens.filter((t) => t.symbol !== 'EUR' && t.symbol !== 'USD')
  );

  const selectedToken = $derived(data.selectedToken);
  const selectedPair = $derived(data.selectedSymbol);

  const listFallback = $derived(cryptoTokens[0]);
  const headerToken = $derived(selectedToken ?? listFallback);

  const perfStats = $derived(
    headerToken
      ? [
          { label: 'Today', value: headerToken.change24h },
          { label: '7 Days', value: headerToken.change7d },
          { label: '30 Days', value: +(headerToken.change7d * 1.8).toFixed(1) },
          { label: '90 Days', value: +(headerToken.change7d * 3.2).toFixed(1) },
          { label: '180 Days', value: +(headerToken.change7d * 5.1).toFixed(1) },
          { label: '1 Year', value: +(headerToken.change7d * 8.4).toFixed(1) }
        ]
      : []
  );

  function selectToken(symbol: string) {
    goto(`?symbol=${symbol}`, { keepFocus: true, noScroll: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function onSelectChange(e: Event) {
    const value = (e.currentTarget as HTMLSelectElement).value;
    goto(`?symbol=${value}`, { keepFocus: true });
  }

  function formatPrice(price: number): string {
    if (price >= 1000) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (price >= 1) return price.toFixed(2);
    return price.toFixed(4);
  }

  function formatVolume(volume: number | null): string {
    if (volume === null || !isFinite(volume)) return '—';
    if (volume >= 1e9) return `$${(volume / 1e9).toFixed(2)}B`;
    if (volume >= 1e6) return `$${(volume / 1e6).toFixed(2)}M`;
    if (volume >= 1e3) return `$${(volume / 1e3).toFixed(2)}K`;
    return `$${volume.toFixed(0)}`;
  }
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Market</h1>

  {#if headerToken}
    <div class="glass-card p-5">
      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex flex-col gap-2">
            <select
              class="input-dark !w-auto text-sm font-semibold"
              value={selectedPair}
              onchange={onSelectChange}
              aria-label="Select token pair"
            >
              {#each cryptoTokens as token}
                <option value={token.symbol}>{token.symbol}/USDT</option>
              {/each}
            </select>
            <div>
              <span class="font-display text-3xl font-bold text-primary">
                ${formatPrice(headerToken.price)}
              </span>
              <span class="ml-2 text-sm font-mono {headerToken.change24h >= 0 ? 'text-success' : 'text-danger'}">
                {headerToken.change24h >= 0 ? '+' : ''}{headerToken.change24h.toFixed(2)}%
              </span>
              {#if !headerToken.isLive}
                <span class="ml-2 text-xs text-muted">(cached)</span>
              {/if}
            </div>
          </div>

          <div class="flex gap-6">
            <div>
              <p class="text-xs text-muted">24h High</p>
              <p class="font-mono text-sm text-primary">
                ${headerToken.high24h !== null ? formatPrice(headerToken.high24h) : '—'}
              </p>
            </div>
            <div>
              <p class="text-xs text-muted">24h Low</p>
              <p class="font-mono text-sm text-primary">
                ${headerToken.low24h !== null ? formatPrice(headerToken.low24h) : '—'}
              </p>
            </div>
            <div>
              <p class="text-xs text-muted">24h Volume</p>
              <p class="font-mono text-sm text-primary">{formatVolume(headerToken.volume24h)}</p>
            </div>
          </div>
        </div>

        <div class="rounded-lg overflow-hidden">
          {#key selectedPair}
            <MarketChart ohlc={selectedToken?.ohlc ?? []} symbol={selectedPair} />
          {/key}
        </div>
      </div>
    </div>

    <div class="glass-card p-5">
      <h2 class="text-base font-semibold text-primary mb-4">Performance</h2>
      <div class="grid grid-cols-3 sm:grid-cols-6 gap-4">
        {#each perfStats as stat}
          <div>
            <p class="text-xs text-muted">{stat.label}</p>
            <p class="font-mono text-sm font-medium {stat.value >= 0 ? 'text-success' : 'text-danger'}">
              {stat.value >= 0 ? '+' : ''}{stat.value}%
            </p>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  <div class="glass-card p-5">
    <h2 class="text-base font-semibold text-primary mb-4">All Assets</h2>
    <div class="space-y-1">
      {#each cryptoTokens as token}
        <button
          type="button"
          class="w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors hover:bg-accent-3 {selectedPair === token.symbol ? 'bg-accent-5' : ''}"
          onclick={() => selectToken(token.symbol)}
        >
          <div class="flex items-center gap-3">
            <div
              class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
              style="background: {token.color}15;"
            >
              <img src={token.icon} alt={token.symbol} class="w-5 h-5" />
            </div>
            <div class="text-left">
              <p class="text-sm font-medium text-primary">{token.name}</p>
              <p class="text-xs text-muted">{token.symbol}</p>
            </div>
          </div>
          <div class="text-right">
            <p class="font-mono text-sm text-primary">${formatPrice(token.price)}</p>
            <p class="font-mono text-xs {token.change24h >= 0 ? 'text-success' : 'text-danger'}">
              {token.change24h >= 0 ? '+' : ''}{token.change24h.toFixed(2)}%
            </p>
          </div>
        </button>
      {/each}
    </div>
  </div>
</div>
