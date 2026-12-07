<!-- src/lib/components/market/MarketChart.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { createChart, CandlestickSeries } from 'lightweight-charts';
  import type { IChartApi, ISeriesApi } from 'lightweight-charts';
  import type { OhlcCandle } from '$lib/types/providers/binance';

  let { ohlc, symbol = 'BTC' }: { ohlc: OhlcCandle[]; symbol?: string } = $props();

  let container: HTMLDivElement;
  let chart: IChartApi;
  let series: ISeriesApi<'Candlestick'>;
  let allCandles: OhlcCandle[] = [];
  let loading = $state(false);
  let reachedEnd = false;

  function handleResize() {
    if (chart && container) {
      chart.applyOptions({ width: container.clientWidth });
    }
  }

  /**
   * Fetch older candles from the API when the user scrolls past loaded data.
   * Uses the oldest loaded candle's date as the endTime boundary.
   */
  async function loadOlderCandles() {
    if (loading || reachedEnd || allCandles.length === 0) return;

    loading = true;
    try {
      const oldest = allCandles[0];
      const endTime = new Date(oldest.time).getTime();

      const res = await fetch(
        `/api/market/ohlc?symbol=${symbol}&interval=1d&endTime=${endTime}&limit=100`
      );
      if (!res.ok) return;

      const data = await res.json();
      const newCandles: OhlcCandle[] = data.candles ?? [];

      if (newCandles.length === 0) {
        reachedEnd = true;
        return;
      }

      // Deduplicate by time and merge
      const existing = new Set(allCandles.map((c) => c.time));
      const unique = newCandles.filter((c) => !existing.has(c.time));

      if (unique.length === 0) {
        reachedEnd = true;
        return;
      }

      allCandles = [...unique, ...allCandles].sort(
        (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
      );

      // Update the chart series with the full dataset
      series.setData(allCandles as any);
    } catch (err) {
      console.warn('[MarketChart] Failed to load older candles:', err);
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    allCandles = [...ohlc];

    chart = createChart(container, {
      width: container.clientWidth,
      height: 400,
      layout: {
        // lightweight-charts requires literal colors; theme-equivalents:
        // background → --surface-body; textColor → --text-muted
        background: { color: '#0F1A2E' },
        textColor: '#8B9BB4',
        fontFamily: 'Inter, system-ui, sans-serif'
      },
      grid: {
        vertLines: { color: 'rgba(201, 179, 152, 0.04)' },
        horzLines: { color: 'rgba(201, 179, 152, 0.04)' }
      },
      crosshair: {
        vertLine: { color: 'rgba(201, 179, 152, 0.3)', labelBackgroundColor: '#243352' },
        horzLine: { color: 'rgba(201, 179, 152, 0.3)', labelBackgroundColor: '#243352' }
      },
      timeScale: {
        borderColor: 'rgba(201, 179, 152, 0.08)',
        timeVisible: false
      },
      rightPriceScale: {
        borderColor: 'rgba(201, 179, 152, 0.08)'
      }
    });

    series = chart.addSeries(CandlestickSeries, {
      upColor: '#5B8A72',
      downColor: '#C75B5B',
      borderDownColor: '#C75B5B',
      borderUpColor: '#5B8A72',
      wickDownColor: '#C75B5B',
      wickUpColor: '#5B8A72'
    });

    if (allCandles.length > 0) {
      series.setData(allCandles as any);
    }

    // Listen for scroll — fetch older data when approaching the left edge
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (!range) return;
      // When the visible range's left edge is near the start of loaded data
      if (range.from < 10 && !loading && !reachedEnd) {
        loadOlderCandles();
      }
    });

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  });
</script>

<div bind:this={container} class="relative">
  {#if loading}
    <div class="absolute top-2 left-2 text-xs text-muted bg-body/80 px-2 py-1 rounded">
      Loading history...
    </div>
  {/if}
</div>
