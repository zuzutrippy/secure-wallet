<!-- src/routes/(admin)/admin/users/+page.svelte -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Search } from 'lucide-svelte';
  import DataTable from '$lib/tables/DataTable.svelte';
  import type { ColumnDef } from '$lib/tables/types';
  import { getStatusColor, getStatusLabel } from '$lib/utils/status';

  let { data } = $props();

  let searchQuery = $state(data.filters.q);
  let statusFilter = $state(data.filters.status);
  let debounceTimer: ReturnType<typeof setTimeout>;

  function applyFilters() {
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
    const qs = params.toString();
    goto(qs ? `/admin/users?${qs}` : '/admin/users', { keepFocus: true, noScroll: true, replaceState: true });
  }

  function onFilterChange() { applyFilters(); }
  function onSearchInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 300);
  }

  const columns: ColumnDef[] = [
    { key: 'name', header: 'USER', width: '25%', sortable: true },
    { key: 'kyc', header: 'KYC', width: '10%', align: 'center' },
    { key: 'status', header: 'Status', width: '12%', sortable: true, align: 'center' },
    { key: 'balance', header: 'Balance', width: '15%', align: 'right' },
    { key: 'txCount', header: 'Transactions', width: '13%', align: 'right' },
    { key: 'joined', header: 'Joined', width: '15%', sortable: true, align: 'right' },
    { key: 'country', header: 'Country', width: '10%', align: 'center' }
  ];

  // Literal hex required: callers do `${getTierColor(...)}15` to suffix an 8-digit alpha.
  // Theme-equivalents: --danger, --warning, --accent, --success, --text-muted.
  function getTierColor(tier: number): string {
    switch (tier) {
      case 0: return '#C75B5B';
      case 1: return '#D4A94B';
      case 2: return '#C9B398';
      case 3: return '#5B8A72';
      default: return '#8B9BB4';
    }
  }

  function formatBalance(n: number): string {
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function openUser(user: any) {
    goto(`/admin/users/${user.id}`);
  }
</script>

<div class="space-y-6">
  <!-- Header -->
  <div class="flex items-center justify-between">
    <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Users</h1>
    <p class="text-sm text-muted">{data.table.total.toLocaleString()} users</p>
  </div>

  <!-- Summary Cards -->
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
    <div class="glass-card-static p-4">
      <p class="stat-label">Total Users</p>
      <p class="stat-value font-mono mt-1">{data.summary.total}</p>
    </div>
    <div class="glass-card-static p-4">
      <p class="stat-label">Active</p>
      <p class="stat-value font-mono mt-1 text-success">{data.summary.active}</p>
    </div>
    <div class="glass-card-static p-4">
      <p class="stat-label">Pending</p>
      <p class="stat-value font-mono mt-1 text-warn">{data.summary.pending}</p>
    </div>
    <div class="glass-card-static p-4">
      <p class="stat-label">Suspended</p>
      <p class="stat-value font-mono mt-1 text-danger">{data.summary.suspended}</p>
    </div>
  </div>

  <!-- Filters -->
  <div class="flex flex-wrap gap-3">
    <div class="relative flex-1 min-w-[200px]">
      <Search size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
      <input type="text" class="input-dark text-sm search-field-padding w-full" placeholder="Search by name or email..." bind:value={searchQuery} oninput={onSearchInput} />
    </div>

    <select class="input-dark text-sm w-auto" bind:value={statusFilter} onchange={onFilterChange}>
      <option value="all">All Statuses</option>
      <option value="active">Active</option>
      <option value="pending">Pending</option>
      <option value="suspended">Suspended</option>
      <option value="banned">Banned</option>
    </select>
  </div>

  <!-- DataTable -->
  <DataTable
    {columns}
    items={data.items}
    table={data.table}
    sort={data.sort}
    basePath="/admin/users"
    preserveParams={['q', 'status']}
    onRowClick={openUser}
    emptyMessage="No users match your filters"
  >
    {#snippet row(u)}
      <td class="px-4 py-3">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-primary text-xs font-semibold flex-shrink-0">
            {u.avatar || u.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          <div class="min-w-0">
            <p class="text-sm font-medium text-primary truncate">{u.name}</p>
            <p class="text-xs text-dim truncate">{u.email}</p>
          </div>
        </div>
      </td>
      <td class="px-4 py-3 text-center">
        <span class="text-xs font-bold px-2.5 py-1 rounded-full" style="background: {getTierColor(u.kycTier)}15; color: {getTierColor(u.kycTier)};">
          Tier {u.kycTier}
        </span>
      </td>
      <td class="px-4 py-3 text-center">
        <span class="inline-flex items-center gap-1.5 text-xs font-medium">
          <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(u.status)};"></span>
          <span style="color: {getStatusColor(u.status)};">{getStatusLabel(u.status)}</span>
        </span>
      </td>
      <td class="px-4 py-3 text-right font-mono text-sm text-primary">{formatBalance(u.balanceUSD)}</td>
      <td class="px-4 py-3 text-right font-mono text-sm text-muted">{u.transactionCount}</td>
      <td class="px-4 py-3 text-right text-xs text-dim">{u.joinDate}</td>
      <td class="px-4 py-3 text-center text-xs text-muted">{u.country}</td>
    {/snippet}

    {#snippet mobileCard(u)}
      <div class="px-4 py-3">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-primary text-xs font-semibold flex-shrink-0">
              {u.avatar || u.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div class="min-w-0">
              <p class="text-sm font-medium text-primary truncate">{u.name}</p>
              <p class="text-xs text-dim truncate">{u.email}</p>
            </div>
          </div>
          <span class="inline-flex items-center gap-1.5 text-xs font-medium flex-shrink-0">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(u.status)};"></span>
            <span style="color: {getStatusColor(u.status)};">{getStatusLabel(u.status)}</span>
          </span>
        </div>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold px-2 py-0.5 rounded-full" style="background: {getTierColor(u.kycTier)}15; color: {getTierColor(u.kycTier)};">
              Tier {u.kycTier}
            </span>
            <span class="font-mono text-xs text-muted">{u.transactionCount} txns</span>
          </div>
          <p class="font-mono text-sm text-primary">{formatBalance(u.balanceUSD)}</p>
        </div>
      </div>
    {/snippet}
  </DataTable>
</div>
