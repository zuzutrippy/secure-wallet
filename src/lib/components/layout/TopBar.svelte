<!-- src/lib/components/layout/TopBar.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import { Search, Bell, User, Settings, Lock, ShieldCheck, LogOut, ChevronDown } from 'lucide-svelte';
  import { signOut } from '$lib/stores/logoutStore';
  import { formatRelativeTime } from '$lib/utils/format';

  interface Notif {
    id: string;
    type: 'transaction' | 'security' | 'system';
    title: string;
    message: string;
    read: boolean;
    createdAt: string;
  }

  let {
    userName,
    userEmail,
    avatar,
    unreadCount,
    notifications = []
  }: {
    userName: string;
    userEmail: string;
    avatar: string;
    unreadCount: number;
    notifications?: Notif[];
  } = $props();

  const routeNames: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/wallet': 'Wallet',
    '/transactions': 'Transactions',
    '/market': 'Market',
    '/swap': 'Swap',
    '/stake': 'Stake',
    '/bank-withdrawals': 'Bank Withdrawals',
    '/support': 'Support',
    '/buy-crypto': 'Buy Crypto',
    '/kyc': 'KYC Verification',
    '/account': 'My Profile',
    '/account/settings': 'Settings',
    '/account/security': 'Security & Privacy'
  };

  let currentPage = $derived(routeNames[$page.url.pathname] || 'Dashboard');
  let accountOpen = $state(false);
  let notifOpen = $state(false);
  let searchOpen = $state(false);
  let searchQuery = $state('');

  const searchItems = [
    { label: 'Send Crypto', href: '/wallet', category: 'Actions' },
    { label: 'Receive Crypto', href: '/wallet', category: 'Actions' },
    { label: 'Swap Coins', href: '/swap', category: 'Actions' },
    { label: 'Buy Crypto', href: '/buy-crypto', category: 'Actions' },
    { label: 'Bank Withdrawal', href: '/bank-withdrawals', category: 'Actions' },
    { label: 'Bitcoin (BTC)', href: '/market', category: 'Coins' },
    { label: 'Ethereum (ETH)', href: '/market', category: 'Coins' },
    { label: 'Tether (USDT)', href: '/market', category: 'Coins' },
    { label: 'Transactions', href: '/transactions', category: 'Pages' },
    { label: 'Staking', href: '/stake', category: 'Pages' },
    { label: 'KYC Verification', href: '/kyc', category: 'Pages' },
    { label: 'Support', href: '/support', category: 'Pages' }
  ];

  const filteredSearch = $derived(
    searchQuery.trim()
      ? searchItems.filter(item => item.label.toLowerCase().includes(searchQuery.toLowerCase()))
      : searchItems
  );
</script>

<header class="topbar bg-body">
  <div class="flex items-center gap-2">
    <span class="text-dim text-sm hide-mobile-inline">{PUBLIC_APP_NAME || 'App Name'} /</span>
    <span class="text-primary font-semibold text-[1.125rem]">{currentPage}</span>
  </div>

  <div class="flex items-center gap-4">
    <!-- Search -->
    <div class="relative">
      <button
        type="button"
        class="text-muted hover:text-primary transition-colors"
        onclick={() => { searchOpen = !searchOpen; notifOpen = false; accountOpen = false; }}
        aria-label="Search"
      >
        <Search size={20} />
      </button>

      {#if searchOpen}
        <button class="fixed inset-0 z-40 cursor-default" onclick={() => { searchOpen = false; searchQuery = ''; }} tabindex="-1" aria-label="Close"></button>
        <div class="dropdown-panel rounded-xl bg-surface-modal border border-accent-10 shadow-xl z-50 overflow-hidden">
          <div class="p-3">
            <!-- svelte-ignore a11y_autofocus -->
            <input
              type="text"
              class="input-dark text-sm w-full"
              placeholder="Search pages, coins, actions..."
              bind:value={searchQuery}
              autofocus
            />
          </div>
          <div class="max-h-72 overflow-y-auto">
            {#each ['Actions', 'Coins', 'Pages'] as category}
              {@const items = filteredSearch.filter(i => i.category === category)}
              {#if items.length > 0}
                <p class="px-4 py-1.5 text-[0.625rem] font-semibold text-accent uppercase tracking-wider bg-navy-800-50">{category}</p>
                {#each items as item}
                  <a
                    href={item.href}
                    class="block px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors"
                    onclick={() => { searchOpen = false; searchQuery = ''; }}
                  >
                    {item.label}
                  </a>
                {/each}
              {/if}
            {/each}
          </div>
        </div>
      {/if}
    </div>

    <!-- Notifications -->
    <div class="relative">
      <button
        type="button"
        class="relative text-muted hover:text-primary transition-colors"
        onclick={() => { notifOpen = !notifOpen; searchOpen = false; accountOpen = false; }}
        aria-label="Notifications"
      >
        <Bell size={20} />
        {#if unreadCount > 0}
          <span class="absolute -top-1 -right-1 w-4 h-4 bg-danger rounded-full text-[0.5625rem] font-bold text-white flex items-center justify-center">
            {unreadCount}
          </span>
        {/if}
      </button>

      {#if notifOpen}
        <button class="fixed inset-0 z-40 cursor-default" onclick={() => notifOpen = false} tabindex="-1" aria-label="Close"></button>
        <div class="dropdown-panel rounded-xl bg-surface-modal border border-accent-10 shadow-xl z-50 overflow-hidden">
          <div class="px-4 py-3 border-b border-white-5 flex items-center justify-between">
            <p class="text-sm font-semibold text-primary">Notifications</p>
            <button type="button" class="text-xs text-accent hover:text-accent-light">Mark all read</button>
          </div>
          <div class="max-h-80 overflow-y-auto">
            {#each notifications as notif}
              <div class="px-4 py-3 border-b border-white-3 hover:bg-white-2 transition-colors {notif.read ? '' : 'bg-accent-2'}">
                <div class="flex items-start gap-3">
                  {#if !notif.read}
                    <span class="w-2 h-2 rounded-full bg-accent mt-1.5 flex-shrink-0"></span>
                  {:else}
                    <span class="w-2 h-2 mt-1.5 flex-shrink-0"></span>
                  {/if}
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-primary">{notif.title}</p>
                    <p class="text-xs text-muted mt-0.5 line-clamp-2">{notif.message}</p>
                    <p class="text-[0.625rem] text-dim mt-1">{formatRelativeTime(notif.createdAt)}</p>
                  </div>
                </div>
              </div>
            {:else}
              <p class="px-4 py-8 text-center text-sm text-dim">No notifications</p>
            {/each}
          </div>
          <div class="px-4 py-2.5 border-t border-white-5 text-center">
            <a href="/transactions" class="text-xs text-accent hover:text-accent-light font-medium" onclick={() => notifOpen = false}>View All Activity</a>
          </div>
        </div>
      {/if}
    </div>

    <!-- Account -->
    <div class="relative">
      <button
        type="button"
        class="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white-4 transition-colors"
        onclick={() => { accountOpen = !accountOpen; notifOpen = false; searchOpen = false; }}
      >
        <div class="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-primary text-xs font-semibold">
          {avatar}
        </div>
        <span class="text-sm text-primary hide-mobile-inline">{userName}</span>
        <ChevronDown size={14} class="text-muted" />
      </button>

      {#if accountOpen}
        <button class="fixed inset-0 z-40 cursor-default" onclick={() => accountOpen = false} tabindex="-1" aria-label="Close"></button>
        <div class="absolute right-0 top-full mt-2 w-64 rounded-xl bg-surface-modal border border-accent-10 shadow-xl z-50 overflow-hidden">
          <div class="px-4 py-3 border-b border-white-5">
            <p class="text-sm font-semibold text-primary">{userName}</p>
            <p class="text-xs text-muted mt-0.5">{userEmail}</p>
          </div>

          <div class="py-1">
            <a href="/account" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <User size={16} class="text-muted" />
              <span>My Profile</span>
            </a>
            <a href="/kyc" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <ShieldCheck size={16} class="text-muted" />
              <span>KYC Verification</span>
            </a>
          </div>

          <div class="mx-3 border-t border-white-5"></div>

          <div class="py-1">
            <a href="/account/settings" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <Settings size={16} class="text-muted" />
              <span>Settings</span>
            </a>
            <a href="/account/security" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <Lock size={16} class="text-muted" />
              <span>Security & Privacy</span>
            </a>
          </div>

          <div class="mx-3 border-t border-white-5"></div>

          <div class="py-1">
            <button type="button" class="flex items-center gap-3 px-4 py-2.5 text-sm text-danger hover:bg-white-4 transition-colors w-full text-left" onclick={() => { accountOpen = false; signOut(); }}>
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      {/if}
    </div>
  </div>
</header>
