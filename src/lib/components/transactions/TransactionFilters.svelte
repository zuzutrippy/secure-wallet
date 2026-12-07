<!-- src/lib/components/transactions/TransactionFilters.svelte -->
<script lang="ts">
  import { Download } from 'lucide-svelte';

  let {
    typeFilter = $bindable('all'),
    tokenFilter = $bindable('all'),
    dateFilter = $bindable('all'),
    searchQuery = $bindable(''),
    availableTokens = [],
    onFilterChange,
    onSearchInput
  }: {
    typeFilter: string;
    tokenFilter: string;
    dateFilter: string;
    searchQuery: string;
    availableTokens?: string[];
    onFilterChange?: () => void;
    onSearchInput?: () => void;
  } = $props();
</script>

<div class="flex flex-col sm:flex-row gap-3">
  <select class="input-dark !w-auto text-sm" bind:value={typeFilter} onchange={() => onFilterChange?.()} aria-label="Type">
    <option value="all">All Types</option>
    <option value="send">Send</option>
    <option value="receive">Receive</option>
    <option value="swap">Swap</option>
    <option value="stake">Stake</option>
    <option value="withdrawal">Withdrawal</option>
  </select>

  <select class="input-dark !w-auto text-sm" bind:value={tokenFilter} onchange={() => onFilterChange?.()} aria-label="Coin">
    <option value="all">All Coins</option>
    {#each availableTokens as symbol}
      <option value={symbol}>{symbol}</option>
    {/each}
  </select>

  <select class="input-dark !w-auto text-sm" bind:value={dateFilter} onchange={() => onFilterChange?.()} aria-label="Date range">
    <option value="all">All Time</option>
    <option value="today">Today</option>
    <option value="7d">Last 7 days</option>
    <option value="30d">Last 30 days</option>
    <option value="90d">Last 90 days</option>
  </select>

  <input
    type="text"
    class="input-dark input-mono flex-1 text-sm"
    placeholder="Search by tx hash or address..."
    bind:value={searchQuery}
    oninput={() => onSearchInput?.()}
  />

  <button type="button" class="btn-gold-outline text-sm">
    <Download size={14} />
    Export CSV
  </button>
</div>
