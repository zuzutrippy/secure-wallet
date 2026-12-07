<!-- src/routes/(app)/transactions/+page.svelte -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { ArrowUpRight, ArrowDownLeft, Repeat } from 'lucide-svelte';
  import TransactionSummaryCards from '$lib/components/transactions/TransactionSummaryCards.svelte';
  import TransactionFilters from '$lib/components/transactions/TransactionFilters.svelte';
  import DataTable from '$lib/tables/DataTable.svelte';
  import type { ColumnDef } from '$lib/tables/types';
  import { formatTokenAmount, formatTxUSD, formatRelativeTime } from '$lib/utils/format';
  import { getAssetClassColor, getAssetClassLabel, getTypeLabelPast } from '$lib/utils/status';

  let { data } = $props();

  let typeFilter = $state(data.filters.type);
  let tokenFilter = $state(data.filters.token);
  let dateFilter = $state(data.filters.date);
  let searchQuery = $state(data.filters.q);
  let debounceTimer: ReturnType<typeof setTimeout>;

  function applyFilters() {
    const params = new URLSearchParams($page.url.searchParams);
    const set = (key: string, val: string) => {
      if (val && val !== 'all') params.set(key, val);
      else params.delete(key);
    };
    set('type', typeFilter);
    set('token', tokenFilter);
    set('date', dateFilter);
    set('q', searchQuery);
    params.delete('page');
    const next = params.toString();
    const current = $page.url.searchParams.toString().replace(/&?page=\d+/, '').replace(/^page=\d+&?/, '');
    if (next === current) return;
    goto(`/transactions?${next}`, { keepFocus: true, noScroll: true, replaceState: true });
  }

  function onFilterChange() { applyFilters(); }
  function onSearchInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 300);
  }

  const columns: ColumnDef[] = [
    { key: 'status', header: 'Status', width: '12%', sortable: true },
    { key: 'type', header: 'Type', width: '15%', sortable: true },
    { key: 'asset', header: 'Asset', width: '15%' },
    { key: 'amount', header: 'Amount', width: '20%', sortable: true, align: 'right' },
    { key: 'usd', header: 'USD', width: '20%', sortable: true, align: 'right' },
    { key: 'date', header: 'Date', width: '25%', sortable: true, align: 'right' }
  ];

  function getAsset(tx: any): string {
    if (tx.type === 'swap' && tx.tokenTo) return `${tx.token} → ${tx.tokenTo}`;
    return tx.token;
  }

  function getAmountStr(tx: any): string {
    const formatted = formatTokenAmount(tx.amount, tx.token);
    if (tx.type === 'receive') return `+${formatted}`;
    if (tx.type === 'send') return `-${formatted}`;
    return formatted;
  }

  function getStatusClass(status: string): string {
    switch (status) {
      case 'confirmed':
      case 'completed':
      case 'approved': return 'status-confirmed';
      case 'pending':
      case 'pending-review': return 'status-pending';
      case 'failed':
      case 'rejected':
      case 'flagged': return 'status-failed';
      default: return '';
    }
  }

  function openTransaction(tx: { id: string }) {
    goto(`/transactions/${tx.id}`);
  }
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Transactions</h1>
  <TransactionSummaryCards summary={data.summary} />
  <TransactionFilters
    bind:typeFilter
    bind:tokenFilter
    bind:dateFilter
    bind:searchQuery
    availableTokens={data.availableTokens}
    onFilterChange={onFilterChange}
    onSearchInput={onSearchInput}
  />

  <DataTable
    {columns}
    items={data.items}
    table={data.table}
    sort={data.sort}
    basePath="/transactions"
    preserveParams={['type', 'token', 'date', 'q']}
    onRowClick={openTransaction}
    emptyMessage="No transactions found"
  >
    {#snippet row(tx)}
      <td class="py-3 px-2">
        <span class="ml-3 status-dot {getStatusClass(tx.status)}"></span>
      </td>
      <td class="py-3 px-2">
        <div class="flex items-center gap-2 text-sm text-muted">
          {#if tx.type === 'receive'}<ArrowDownLeft size={14} />{:else if tx.type === 'swap'}<Repeat size={14} />{:else}<ArrowUpRight size={14} />{/if}
          <span>{getTypeLabelPast(tx.type)}</span>
        </div>
      </td>
      <td class="py-3 px-2 text-sm font-medium text-primary">
        <div class="flex items-center gap-2 flex-wrap">
          <span>{getAsset(tx)}</span>
          <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
                style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
            {getAssetClassLabel(tx.token)}
          </span>
        </div>
      </td>
      <td class="py-3 px-2 text-sm font-mono text-primary text-right">{getAmountStr(tx)}</td>
      {@const usd = formatTxUSD(tx.amountUSD, tx.type)}
      <td class="py-3 px-2 text-sm font-mono {usd.class} text-right">{usd.text}</td>
      <td class="py-3 px-2 text-sm text-dim text-right">{formatRelativeTime(tx.date)}</td>
    {/snippet}

    {#snippet mobileCard(tx)}
      {@const usd = formatTxUSD(tx.amountUSD, tx.type)}
      <div class="w-full px-4 py-3 hover:bg-accent-3 transition-colors text-left cursor-pointer">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-2.5">
            <span class="status-dot {getStatusClass(tx.status)} mt-1.5 flex-shrink-0"></span>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <p class="text-sm font-medium text-primary">
                  {getTypeLabelPast(tx.type)} {getAsset(tx)}
                </p>
                <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
                      style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
                  {getAssetClassLabel(tx.token)}
                </span>
              </div>
              <p class="text-xs font-mono {usd.class} mt-0.5">{usd.text}</p>
            </div>
          </div>
          <div class="text-right flex-shrink-0">
            <p class="text-sm font-mono text-primary">{getAmountStr(tx)}</p>
            <p class="text-xs text-dim mt-0.5">{formatRelativeTime(tx.date)}</p>
          </div>
        </div>
      </div>
    {/snippet}
  </DataTable>
</div>
