<!-- src/routes/(admin)/admin/transactions/+page.svelte -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Search } from 'lucide-svelte';
  import DataTable from '$lib/tables/DataTable.svelte';
  import type { ColumnDef } from '$lib/tables/types';
  import { getStatusColor, getStatusLabel, getAssetClassColor, getAssetClassLabel, getTypeLabel, getTypeColor } from '$lib/utils/status';
  import { formatRelativeTime } from '$lib/utils/format';

  let { data } = $props();

  let searchQuery = $state(data.filters.q);
  let typeFilter = $state(data.filters.type);
  let statusFilter = $state(data.filters.status);
  let flaggedOnly = $state(data.filters.flagged);
  let debounceTimer: ReturnType<typeof setTimeout>;

  const TYPE_OPTIONS = ['send', 'receive', 'swap', 'stake', 'unstake', 'withdrawal', 'deposit'] as const;
  const STATUS_OPTIONS = ['pending', 'confirmed', 'failed', 'completed', 'pending-review', 'approved', 'rejected', 'flagged'] as const;

  function applyFilters() {
    const params = new URLSearchParams();
    if (typeFilter && typeFilter !== 'all') params.set('type', typeFilter);
    if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
    if (data.filters.userId) params.set('userId', data.filters.userId);
    if (searchQuery) params.set('q', searchQuery);
    if (flaggedOnly) params.set('flagged', '1');
    const qs = params.toString();
    goto(qs ? `/admin/transactions?${qs}` : '/admin/transactions', { keepFocus: true, noScroll: true, replaceState: true });
  }

  function onFilterChange() { applyFilters(); }
  function onSearchInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 300);
  }
  function toggleFlagged() {
    flaggedOnly = !flaggedOnly;
    applyFilters();
  }

  const columns: ColumnDef[] = [
    { key: 'id', header: 'ID', width: '10%' },
    { key: 'user', header: 'User', width: '15%', sortable: true },
    { key: 'type', header: 'Type', width: '10%', sortable: true },
    { key: 'asset', header: 'Asset', width: '8%', align: 'center' },
    { key: 'amount', header: 'Amount', width: '22%', sortable: true, align: 'right' },
    { key: 'status', header: 'Status', width: '15%', sortable: true, align: 'center' },
    { key: 'date', header: 'Date', width: '20%', sortable: true, align: 'right' }
  ];

  function displayAmount(v: string): string {
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString() : v;
  }

  function isFlaggedRow(status: string): boolean {
    return status === 'flagged' || status === 'pending-review';
  }

  function formatCompact(n: number): string {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toLocaleString()}`;
  }
</script>

<div class="space-y-6">
  <div class="flex items-center justify-between gap-3">
    <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Transactions</h1>
    <p class="text-sm text-muted">{data.table.total.toLocaleString()} transactions</p>
  </div>

  <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
    <div class="glass-card-static p-4">
      <p class="stat-label">24h Volume</p>
      <p class="stat-value font-mono mt-1">{formatCompact(data.platformStats.totalVolume24h)}</p>
      <p class="text-xs text-success mt-1">+{data.platformStats.totalVolumeChange}%</p>
    </div>
    <div class="glass-card-static p-4">
      <p class="stat-label">Deposits</p>
      <p class="stat-value font-mono mt-1">{formatCompact(data.platformStats.totalDeposits24h)}</p>
      <p class="text-xs text-muted mt-1">24h total</p>
    </div>
    <div class="glass-card-static p-4">
      <p class="stat-label">Withdrawals</p>
      <p class="stat-value font-mono mt-1">{formatCompact(data.platformStats.totalWithdrawals24h)}</p>
      <p class="text-xs text-muted mt-1">24h total</p>
    </div>
    <div class="glass-card-static p-4">
      <p class="stat-label">Flagged</p>
      <p class="stat-value font-mono mt-1 text-danger">{data.flaggedCount}</p>
      <p class="text-xs text-muted mt-1">Needs review</p>
    </div>
  </div>

  <div class="flex flex-wrap gap-3">
    <div class="relative flex-1 min-w-[200px]">
      <Search size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
      <input type="text" class="input-dark text-sm search-field-padding w-full" placeholder="Search by user, ID, or amount..." bind:value={searchQuery} oninput={onSearchInput} />
    </div>

    <select class="input-dark text-sm w-auto" bind:value={typeFilter} onchange={onFilterChange}>
      <option value="all">All Types</option>
      {#each TYPE_OPTIONS as opt}
        <option value={opt}>{getTypeLabel(opt)}</option>
      {/each}
    </select>

    <select class="input-dark text-sm w-auto" bind:value={statusFilter} onchange={onFilterChange}>
      <option value="all">All Statuses</option>
      {#each STATUS_OPTIONS as opt}
        <option value={opt}>{getStatusLabel(opt, 'admin')}</option>
      {/each}
    </select>

    <button
      type="button"
      class="px-3 py-2 rounded-lg text-sm font-medium transition-all border {flaggedOnly
        ? 'bg-danger-8 border-danger-30 text-danger'
        : 'border-white-5 text-muted hover:border-white-10'}"
      onclick={toggleFlagged}
    >
      Flagged Only
    </button>
  </div>

  <DataTable
    {columns}
    items={data.items}
    table={data.table}
    sort={data.sort}
    basePath="/admin/transactions"
    preserveParams={['type', 'status', 'userId', 'q', 'flagged']}
    rowClass={(tx) => isFlaggedRow(tx.status) ? 'bg-danger-3 border-l-[3px] border-l-danger' : ''}
    onRowClick={(tx) => goto(`/admin/transactions/${tx.id}`)}
    emptyMessage="No transactions match your filters"
  >
    {#snippet row(tx)}
      <td class="px-4 py-3 font-mono text-xs text-muted">{tx.id.slice(0, 8)}…</td>
      <td class="px-4 py-3 text-sm text-primary">{tx.userName}</td>
      <td class="px-4 py-3">
        <span class="text-xs font-medium px-2 py-0.5 rounded-full" style="color: {getTypeColor(tx.type)}; background: {getTypeColor(tx.type)}15;">
          {getTypeLabel(tx.type)}
        </span>
      </td>
      <td class="px-3 py-3 text-center">
        <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
              style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
          {getAssetClassLabel(tx.token)}
        </span>
      </td>
      <td class="px-4 py-3 text-right font-mono text-sm text-primary">
        {displayAmount(tx.amount)} {tx.token}
        {#if tx.amountTo && tx.tokenTo}
          <span class="text-dim"> → </span>{displayAmount(tx.amountTo)} {tx.tokenTo}
        {/if}
      </td>
      <td class="px-4 py-3 text-center">
        <span class="inline-flex items-center gap-1.5 text-xs font-medium">
          <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(tx.status)};"></span>
          <span style="color: {getStatusColor(tx.status)};">{getStatusLabel(tx.status, 'admin')}</span>
        </span>
      </td>
      <td class="px-4 py-3 text-right text-xs text-dim">{formatRelativeTime(tx.date)}</td>
    {/snippet}

    {#snippet mobileCard(tx)}
      <div class="px-4 py-3 {isFlaggedRow(tx.status) ? 'border-l-[3px] border-l-danger' : ''}">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-sm font-medium text-primary">{tx.userName}</span>
            <span class="text-xs font-medium px-2 py-0.5 rounded-full" style="color: {getTypeColor(tx.type)}; background: {getTypeColor(tx.type)}15;">
              {getTypeLabel(tx.type)}
            </span>
            <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
                  style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
              {getAssetClassLabel(tx.token)}
            </span>
          </div>
          <span class="text-xs text-dim">{formatRelativeTime(tx.date)}</span>
        </div>

        <div class="flex items-center justify-between">
          <p class="font-mono text-sm text-primary">
            {displayAmount(tx.amount)} {tx.token}
            {#if tx.amountTo && tx.tokenTo}
              <span class="text-dim"> → </span>{displayAmount(tx.amountTo)} {tx.tokenTo}
            {/if}
          </p>
          <span class="inline-flex items-center gap-1.5 text-xs font-medium">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(tx.status)};"></span>
            <span style="color: {getStatusColor(tx.status)};">{getStatusLabel(tx.status, 'admin')}</span>
          </span>
        </div>
      </div>
    {/snippet}
  </DataTable>
</div>
