<!-- src/routes/(admin)/admin/+page.svelte -->
<script lang="ts">
  import { onMount, onDestroy, untrack } from 'svelte';
  import {
    ArrowLeftRight,
    ShieldCheck,
    MessageSquare,
    Landmark,
    UserPlus,
    AlertTriangle,
    Check,
    ChevronRight,
    Users,
    Activity,
    DollarSign,
    Layers,
    Plus,
    Settings,
    Lock,
    RefreshCw
  } from 'lucide-svelte';
  import { formatRelativeTime } from '$lib/utils/format';
  import type { ActionQueueItem } from '$lib/server/utils/buildActionQueue';

  let { data } = $props();

  type FilterType = 'all' | 'transaction' | 'kyc' | 'ticket' | 'bank' | 'user' | 'all-users';
  let activeFilter = $state<FilterType>('all');

  let userSearch = $state('');

  const filteredAllUsers = $derived(
    userSearch.trim()
      ? data.allUsers.filter((u) =>
          u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
          u.email.toLowerCase().includes(userSearch.toLowerCase())
        )
      : data.allUsers
  );

  // ===== Infinite scroll state =====
  let queueItems = $state<ActionQueueItem[]>([]);
  let offset = $state(0);
  let hasMore = $state(false);
  let loadingMore = $state(false);

  // Sync from server data on mount, polling/invalidateAll, and filter change.
  // Tracking activeFilter + data.actionQueue triggers the reset; untrack guards
  // the writes so we don't loop on our own state mutations.
  $effect(() => {
    activeFilter;
    data.actionQueue;
    untrack(() => {
      queueItems = data.actionQueue;
      offset = data.actionQueue.length;
      hasMore = data.hasMore ?? false;
      loadingMore = false;
    });
  });

  const filteredQueue = $derived(
    activeFilter === 'all'
      ? queueItems
      : queueItems.filter((item) => item.type === activeFilter)
  );

  function filterCount(type: Exclude<FilterType, 'all'>): number {
    return queueItems.filter((item) => item.type === type).length;
  }

  function formatCompact(n: number): string {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }

  function toggleFilter(type: FilterType) {
    activeFilter = activeFilter === type ? 'all' : type;
  }

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    loadingMore = true;

    try {
      const params = new URLSearchParams({
        offset: String(offset),
        limit: '15',
        filter: activeFilter
      });

      const response = await fetch(`/admin/api/queue?${params}`);
      if (!response.ok) {
        hasMore = false;
        return;
      }

      const result = (await response.json()) as { items: ActionQueueItem[]; hasMore: boolean };

      if (result.items?.length) {
        const existing = new Set(queueItems.map((i) => `${i.type}:${i.id}`));
        const fresh = result.items.filter((i) => !existing.has(`${i.type}:${i.id}`));
        queueItems = [...queueItems, ...fresh];
        offset += fresh.length;
      }
      hasMore = Boolean(result.hasMore);
    } catch (err) {
      console.error('[admin] loadMore failed:', err);
      hasMore = false;
    } finally {
      loadingMore = false;
    }
  }

  // ===== Sentinel observer =====
  let sentinelEl = $state<HTMLDivElement | null>(null);
  let observer: IntersectionObserver | null = null;

  onMount(() => {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: '200px' }
    );
  });

  onDestroy(() => {
    observer?.disconnect();
  });

  // Re-attach the observer whenever the sentinel element is (re)mounted —
  // it disappears when filteredQueue is empty, so we have to rebind on remount.
  $effect(() => {
    if (!observer) return;
    observer.disconnect();
    if (sentinelEl) observer.observe(sentinelEl);
  });
</script>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="font-display text-2xl font-bold text-primary">Command Center</h1>
      <p class="text-sm text-muted mt-1">Every pending item, one click from resolution</p>
    </div>
    <div class="hide-below-md flex items-center gap-2 text-xs text-dim">
      <RefreshCw size={12} class="animate-spin-slow" />
      <span>Live</span>
    </div>
  </div>

  <!-- ===== Urgency strip ===== -->
  <div class="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:mx-0 sm:px-0 sm:pb-0">
    <!-- Transactions -->
    <button type="button"
            class="urgency-card glass-card-static min-w-[178px] sm:min-w-0 p-4 text-left transition-all"
            class:urgency-active={activeFilter === 'transaction'}
            class:urgency-has-items={data.counts.transactions > 0}
            onclick={() => toggleFilter('transaction')}>
      <div class="flex items-center justify-between mb-2">
        <span class="stat-label">Transactions</span>
        <div class="w-7 h-7 rounded-lg bg-accent-10 flex items-center justify-center">
          <ArrowLeftRight size={13} class="text-accent" />
        </div>
      </div>
      <div class="flex items-baseline gap-2">
        <span class="font-mono text-2xl font-bold {data.counts.transactions > 0 ? 'text-warn' : 'text-primary'}">{data.counts.transactions}</span>
        {#if data.counts.transactions > 0}
          <span class="w-1.5 h-1.5 rounded-full bg-warning urgency-pulse"></span>
        {/if}
      </div>
      <p class="text-[11px] text-dim mt-1">pending review</p>
    </button>

    <!-- KYC -->
    <button type="button"
            class="urgency-card glass-card-static min-w-[178px] sm:min-w-0 p-4 text-left transition-all"
            class:urgency-active={activeFilter === 'kyc'}
            class:urgency-has-items={data.counts.kyc > 0}
            onclick={() => toggleFilter('kyc')}>
      <div class="flex items-center justify-between mb-2">
        <span class="stat-label">KYC</span>
        <div class="w-7 h-7 rounded-lg bg-success-10 flex items-center justify-center">
          <ShieldCheck size={13} class="text-success" />
        </div>
      </div>
      <div class="flex items-baseline gap-2">
        <span class="font-mono text-2xl font-bold {data.counts.kyc > 0 ? 'text-warn' : 'text-primary'}">{data.counts.kyc}</span>
        {#if data.counts.kyc > 0}
          <span class="w-1.5 h-1.5 rounded-full bg-warning urgency-pulse"></span>
        {/if}
      </div>
      <p class="text-[11px] text-dim mt-1">awaiting review</p>
    </button>

    <!-- Tickets -->
    <button type="button"
            class="urgency-card glass-card-static min-w-[178px] sm:min-w-0 p-4 text-left transition-all"
            class:urgency-active={activeFilter === 'ticket'}
            class:urgency-has-items={data.counts.tickets > 0}
            onclick={() => toggleFilter('ticket')}>
      <div class="flex items-center justify-between mb-2">
        <span class="stat-label">Tickets</span>
        <div class="w-7 h-7 rounded-lg bg-blue-10 flex items-center justify-center">
          <MessageSquare size={13} class="text-info" />
        </div>
      </div>
      <div class="flex items-baseline gap-2">
        <span class="font-mono text-2xl font-bold {data.counts.tickets > 0 ? 'text-warn' : 'text-primary'}">{data.counts.tickets}</span>
        {#if data.counts.tickets > 0}
          <span class="w-1.5 h-1.5 rounded-full bg-warning urgency-pulse"></span>
        {/if}
      </div>
      <p class="text-[11px] text-dim mt-1">open</p>
    </button>

    <!-- Users -->
    <button type="button"
            class="urgency-card glass-card-static min-w-[178px] sm:min-w-0 p-4 text-left transition-all"
            class:urgency-active={activeFilter === 'user'}
            class:urgency-has-items={data.counts.users > 0}
            onclick={() => toggleFilter('user')}>
      <div class="flex items-center justify-between mb-2">
        <span class="stat-label">New Users</span>
        <div class="w-7 h-7 rounded-lg bg-purple-10 flex items-center justify-center">
          <UserPlus size={13} class="text-feature" />
        </div>
      </div>
      <div class="flex items-baseline gap-2">
        <span class="font-mono text-2xl font-bold {data.counts.users > 0 ? 'text-warn' : 'text-primary'}">{data.counts.users}</span>
        {#if data.counts.users > 0}
          <span class="w-1.5 h-1.5 rounded-full bg-warning urgency-pulse"></span>
        {/if}
      </div>
      <p class="text-[11px] text-dim mt-1">awaiting approval</p>
    </button>

    <!-- Bank accounts -->
    <button type="button"
            class="urgency-card glass-card-static min-w-[178px] sm:min-w-0 p-4 text-left transition-all"
            class:urgency-active={activeFilter === 'bank'}
            class:urgency-has-items={data.counts.bankAccounts > 0}
            onclick={() => toggleFilter('bank')}>
      <div class="flex items-center justify-between mb-2">
        <span class="stat-label">Bank Accounts</span>
        <div class="w-7 h-7 rounded-lg bg-accent-10 flex items-center justify-center">
          <Landmark size={13} class="text-accent" />
        </div>
      </div>
      <div class="flex items-baseline gap-2">
        <span class="font-mono text-2xl font-bold {data.counts.bankAccounts > 0 ? 'text-warn' : 'text-primary'}">{data.counts.bankAccounts}</span>
        {#if data.counts.bankAccounts > 0}
          <span class="w-1.5 h-1.5 rounded-full bg-warning urgency-pulse"></span>
        {/if}
      </div>
      <p class="text-[11px] text-dim mt-1">pending review</p>
    </button>
  </div>

  <!-- ===== Main grid ===== -->
  <div class="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6 items-start">

    <!-- ===== Action queue ===== -->
    <div class="glass-card-static overflow-hidden">
      <!-- Header + filter tabs -->
      <div class="px-5 pt-5 pb-3 border-b border-white-4">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-base font-semibold text-primary">Action Queue</h2>
          <span class="text-xs text-dim">{filteredQueue.length} item{filteredQueue.length === 1 ? '' : 's'}</span>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'all'}
                  onclick={() => (activeFilter = 'all')}>
            All <span class="opacity-60">{data.actionQueue.length}</span>
          </button>
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'all-users'}
                  onclick={() => { activeFilter = 'all-users'; userSearch = ''; }}>
            All Users <span class="opacity-60">{data.allUsers.length}</span>
          </button>
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'transaction'}
                  onclick={() => (activeFilter = 'transaction')}>
            Transactions <span class="opacity-60">{filterCount('transaction')}</span>
          </button>
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'kyc'}
                  onclick={() => (activeFilter = 'kyc')}>
            KYC <span class="opacity-60">{filterCount('kyc')}</span>
          </button>
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'ticket'}
                  onclick={() => (activeFilter = 'ticket')}>
            Tickets <span class="opacity-60">{filterCount('ticket')}</span>
          </button>
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'bank'}
                  onclick={() => (activeFilter = 'bank')}>
            Banks <span class="opacity-60">{filterCount('bank')}</span>
          </button>
          <button type="button"
                  class="filter-tab"
                  class:filter-tab-active={activeFilter === 'user'}
                  onclick={() => (activeFilter = 'user')}>
            Users <span class="opacity-60">{filterCount('user')}</span>
          </button>
        </div>
      </div>

      <!-- Queue rows -->
      {#if activeFilter === 'all-users'}
        <div class="px-5 py-3 border-b border-white-4">
          <input
            type="text"
            class="input-dark w-full text-sm"
            placeholder="Search by name or email..."
            bind:value={userSearch}
          />
        </div>

        {#if filteredAllUsers.length === 0}
          <div class="flex flex-col items-center justify-center py-16 px-5 text-center">
            <p class="text-sm font-medium text-primary">No users found</p>
            <p class="text-xs text-muted mt-1">Try a different search term</p>
          </div>
        {:else}
          <div class="fade-section">
            {#each filteredAllUsers as u (u.id)}
              <a
                href="/admin/users/{u.id}"
                class="group flex items-center gap-3.5 py-3.5 px-5 border-b border-white-2 last:border-b-0 hover:bg-white-2 transition-colors"
              >
                <div class="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-primary text-xs font-semibold flex-shrink-0">
                  {u.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()}
                </div>

                <div class="flex-1 min-w-0">
                  <p class="text-sm font-medium text-primary truncate group-hover:text-accent transition-colors">
                    {u.name}
                  </p>
                  <p class="text-xs text-dim truncate">{u.email}</p>
                </div>

                <ChevronRight size={14} class="text-dim transition-all duration-150 group-hover:text-accent group-hover:translate-x-0.5 flex-shrink-0" />
              </a>
            {/each}
          </div>
        {/if}

      {:else if filteredQueue.length === 0}
        <div class="fade-section flex flex-col items-center justify-center py-16 px-5 text-center">
          <div class="w-12 h-12 rounded-full bg-success-10 flex items-center justify-center mb-3">
            <Check size={20} class="text-success" />
          </div>
          <p class="text-sm font-medium text-primary">All clear</p>
          <p class="text-xs text-muted mt-1">Nothing needs attention right now</p>
        </div>
      {:else}
        <div class="fade-section">
          {#each filteredQueue as item (item.type + ':' + item.id)}
            <a
              href={item.href}
              class="group flex items-center gap-3.5 py-3.5 px-5 border-b border-white-2 last:border-b-0 hover:bg-white-2 transition-colors"
            >
              <!-- Priority dot -->
              <div class="w-2 h-2 rounded-full flex-shrink-0
                {item.priority === 'urgent' ? 'bg-danger' :
                 item.priority === 'attention' ? 'bg-warning' :
                 'bg-success'}">
              </div>

              <!-- Category icon -->
              {#if item.type === 'transaction'}
                <div class="w-9 h-9 rounded-[10px] bg-accent-8 flex items-center justify-center flex-shrink-0">
                  {#if item.priority === 'urgent'}
                    <AlertTriangle size={16} class="text-danger" />
                  {:else}
                    <ArrowLeftRight size={16} class="text-accent" />
                  {/if}
                </div>
              {:else if item.type === 'kyc'}
                <div class="w-9 h-9 rounded-[10px] bg-success-8 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck size={16} class="text-success" />
                </div>
              {:else if item.type === 'ticket'}
                <div class="w-9 h-9 rounded-[10px] bg-blue-8 flex items-center justify-center flex-shrink-0">
                  <MessageSquare size={16} class="text-info" />
                </div>
              {:else if item.type === 'bank'}
                <div class="w-9 h-9 rounded-[10px] bg-accent-8 flex items-center justify-center flex-shrink-0">
                  <Landmark size={16} class="text-accent" />
                </div>
              {:else if item.type === 'user'}
                <div class="w-9 h-9 rounded-[10px] bg-purple-8 flex items-center justify-center flex-shrink-0">
                  <UserPlus size={16} class="text-feature" />
                </div>
              {/if}

              <!-- Headline + meta -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 mb-0.5">
                  <p class="text-sm font-medium text-primary truncate">{item.headline}</p>
                  <span class="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide flex-shrink-0
                    {item.tagColor === 'flagged' ? 'bg-danger-12 text-danger' :
                     item.tagColor === 'pending' ? 'bg-warning-12 text-warn' :
                     item.tagColor === 'open' ? 'bg-blue-12 text-info' :
                     'bg-success-12 text-success'}">
                    {item.tag}
                  </span>
                </div>
                <p class="text-xs text-muted truncate">
                  <span class="text-primary">{item.userName}</span>
                  {#if item.meta}<span class="text-dim"> · </span>{item.meta}{/if}
                </p>
              </div>

              <!-- Amount + time -->
              <div class="hide-below-md flex flex-col items-end gap-0.5 flex-shrink-0">
                {#if item.amount}
                  <span class="text-sm font-mono font-semibold text-primary">{item.amount}</span>
                {/if}
                <span class="text-[11px] text-dim">{formatRelativeTime(item.time)}</span>
              </div>

              <!-- Arrow -->
              <ChevronRight size={14} class="text-dim transition-all duration-150 group-hover:text-accent group-hover:translate-x-0.5 flex-shrink-0" />
            </a>
          {/each}

          {#if loadingMore}
            <div class="flex items-center justify-center gap-2 py-6">
              <div class="w-4 h-4 border-2 border-accent-15 border-t-gold rounded-full animate-spin"></div>
              <span class="text-xs text-dim">Loading more…</span>
            </div>
          {:else if !hasMore && filteredQueue.length > 0}
            <div class="text-center py-4 border-t border-white-2">
              <span class="text-xs text-dim">All items loaded</span>
            </div>
          {/if}

          <!-- Sentinel — triggers loadMore when it enters the viewport -->
          {#if hasMore}
            <div bind:this={sentinelEl} class="h-1" aria-hidden="true"></div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- ===== Context panel ===== -->
    <div class="space-y-4">
      <!-- Platform stats -->
      <div class="glass-card-static p-5">
        <h3 class="text-sm font-semibold text-primary mb-4">Platform Stats</h3>
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <Users size={14} class="text-dim" />
              <span class="text-xs text-muted">Total users</span>
            </div>
            <span class="text-sm font-mono font-semibold text-primary">{data.stats.totalUsers.toLocaleString()}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <Activity size={14} class="text-dim" />
              <span class="text-xs text-muted">Active (24h)</span>
            </div>
            <span class="text-sm font-mono font-semibold text-primary">{data.stats.activeUsersToday.toLocaleString()}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <UserPlus size={14} class="text-dim" />
              <span class="text-xs text-muted">New (7d)</span>
            </div>
            <span class="text-sm font-mono font-semibold text-primary">+{data.stats.newUsersThisWeek.toLocaleString()}</span>
          </div>
          <div class="h-px bg-white-4 my-1"></div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <DollarSign size={14} class="text-dim" />
              <span class="text-xs text-muted">Volume (24h)</span>
            </div>
            <span class="text-sm font-mono font-semibold text-primary">{formatCompact(data.stats.volume24h)}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <DollarSign size={14} class="text-dim" />
              <span class="text-xs text-muted">Revenue (24h)</span>
            </div>
            <span class="text-sm font-mono font-semibold text-success">{formatCompact(data.stats.revenue24h)}</span>
          </div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <Layers size={14} class="text-dim" />
              <span class="text-xs text-muted">Total staked</span>
            </div>
            <span class="text-sm font-mono font-semibold text-primary">{formatCompact(data.stats.totalStaked)}</span>
          </div>
        </div>
      </div>

      <!-- Quick actions -->
      <div class="glass-card-static p-5">
        <h3 class="text-sm font-semibold text-primary mb-3">Quick Actions</h3>
        <div class="grid grid-cols-2 gap-2">
          <a href="/admin/users" class="btn-ghost flex items-center gap-2 text-xs !py-2.5 !px-3">
            <UserPlus size={14} class="text-muted" />
            Create User
          </a>
          <a href="/admin/transactions" class="btn-ghost flex items-center gap-2 text-xs !py-2.5 !px-3">
            <Plus size={14} class="text-muted" />
            New Transaction
          </a>
          <a href="/admin/settings" class="btn-ghost flex items-center gap-2 text-xs !py-2.5 !px-3">
            <Settings size={14} class="text-muted" />
            Fee Settings
          </a>
          <a href="/admin/settings" class="btn-ghost flex items-center gap-2 text-xs !py-2.5 !px-3">
            <Lock size={14} class="text-muted" />
            Approval Rules
          </a>
        </div>
      </div>

      <!-- Recently resolved -->
      <div class="glass-card-static overflow-hidden">
        <div class="px-5 pt-5 pb-3 border-b border-white-4">
          <h3 class="text-sm font-semibold text-primary">Recently Resolved</h3>
        </div>
        {#if data.recentlyResolved.length === 0}
          <p class="text-xs text-dim py-6 px-5 text-center">No recent resolutions</p>
        {:else}
          {#each data.recentlyResolved as item (item.id)}
            <div class="flex items-center gap-3 py-2.5 px-5 border-b border-white-2 last:border-b-0">
              <div class="w-5 h-5 rounded-full bg-success-15 flex items-center justify-center flex-shrink-0">
                <Check size={10} class="text-success" />
              </div>
              <span class="flex-1 text-xs text-muted truncate">{item.summary}</span>
              <span class="text-[11px] text-dim flex-shrink-0">{formatRelativeTime(item.time)}</span>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .urgency-card {
    cursor: pointer;
    border-color: var(--color-white-4);
  }
  .urgency-card:hover {
    border-color: var(--color-gold-20);
    background: var(--color-gold-2);
  }
  .urgency-active {
    border-color: var(--color-gold-40) !important;
    background: var(--color-gold-4) !important;
  }
  .urgency-pulse {
    animation: urgency-pulse 2s ease-in-out infinite;
  }
  @keyframes urgency-pulse {
    0%, 100% {
      opacity: 1;
      transform: scale(1);
    }
    50% {
      opacity: 0.4;
      transform: scale(1.4);
    }
  }
  .filter-tab {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 5px 10px;
    border-radius: 6px;
    color: var(--text-muted);
    background: var(--color-white-2);
    border: 1px solid var(--color-white-4);
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .filter-tab:hover {
    color: var(--text-primary);
    border-color: var(--color-gold-15);
  }
  .filter-tab-active {
    color: var(--accent);
    background: var(--color-gold-8);
    border-color: var(--color-gold-25);
  }
  :global(.animate-spin-slow) {
    animation: admin-spin-slow 4s linear infinite;
  }
  @keyframes admin-spin-slow {
    to { transform: rotate(360deg); }
  }
</style>
