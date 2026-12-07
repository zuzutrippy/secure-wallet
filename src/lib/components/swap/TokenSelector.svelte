<!-- src/lib/components/swap/TokenSelector.svelte -->
<script lang="ts">
  import { formatTokenAmount } from '$lib/utils/format';
  import { ChevronDown } from 'lucide-svelte';

  export interface SwapToken {
    symbol: string;
    name: string;
    price: number;
    color: string;
    icon: string;
    amount: string;
    amountUSD: number;
    held: number;
    available: number;
  }

  let {
    tokens,
    selected = $bindable<SwapToken>(tokens[0]),
    exclude = undefined as SwapToken | undefined
  }: {
    tokens: SwapToken[];
    selected: SwapToken;
    exclude?: SwapToken;
  } = $props();

  let isOpen = $state(false);
  let search = $state('');

  const available = $derived(
    tokens.filter(t => {
      if (exclude && t.symbol === exclude.symbol) return false;
      if (search && !t.name.toLowerCase().includes(search.toLowerCase()) && !t.symbol.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
  );

  function select(token: SwapToken) {
    selected = token;
    isOpen = false;
    search = '';
  }
</script>

<div class="relative">
  <button
    type="button"
    class="flex items-center gap-2 px-3 py-2 rounded-lg bg-navy-800/60 border border-white-5 hover:border-white-10 transition-colors"
    onclick={() => isOpen = !isOpen}
  >
    <div class="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style="background: {selected.color}15;">
      <img src={selected.icon} alt={selected.symbol} class="w-4 h-4" />
    </div>
    <span class="text-sm font-semibold text-primary">{selected.symbol}</span>
    <ChevronDown size={14} class="text-dim" />
  </button>

  {#if isOpen}
    <button class="fixed inset-0 z-40 cursor-default" onclick={() => { isOpen = false; search = ''; }} tabindex="-1" aria-label="Close"></button>
    <div class="absolute top-full left-0 mt-2 w-64 rounded-xl bg-surface-modal border border-white-10 shadow-xl z-50 overflow-hidden">
      <div class="p-2">
        <input
          type="text"
          class="input-dark text-sm !rounded-lg"
          placeholder="Search coins..."
          bind:value={search}
        />
      </div>
      <div class="max-h-48 overflow-y-auto">
        {#each available as token}
          <button
            type="button"
            class="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-white-4 transition-colors text-left"
            onclick={() => select(token)}
          >
            <div class="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style="background: {token.color}15;">
              <img src={token.icon} alt={token.symbol} class="w-5 h-5" />
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium text-primary">{token.name}</p>
              <p class="text-xs text-dim">{token.symbol}</p>
            </div>
            <span class="text-xs font-mono text-muted">{formatTokenAmount(token.amount, token.symbol)}</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>
