<!-- src/lib/components/layout/Sidebar.svelte -->
<script lang="ts">
  import { page } from '$app/state';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import { signOut } from '$lib/stores/logoutStore';
  import { LayoutDashboard, Wallet, ArrowLeftRight, TrendingUp, Repeat, Landmark, Building2, CircleQuestionMark, LogOut } from 'lucide-svelte';

  let {
    userName = '',
    userEmail = '',
    avatar = ''
  }: { userName?: string; userEmail?: string; avatar?: string } = $props();

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
    { label: 'Wallet', icon: Wallet, href: '/wallet' },
    { label: 'Transactions', icon: ArrowLeftRight, href: '/transactions' },
    { label: 'Bank Withdrawals', icon: Building2, href: '/bank-withdrawals' },
    { label: 'Swap', icon: Repeat, href: '/swap' },
    { label: 'Market', icon: TrendingUp, href: '/market' },
    { label: 'Stake', icon: Landmark, href: '/stake' },
    { label: 'Support', icon: CircleQuestionMark, href: '/support' }
  ];

</script>

<div class="flex flex-col h-full sidebar-bg border-r border-white-5">
  <!-- Logo -->
  <div class="p-6 pb-4">
    <div class="flex items-center gap-3">
      <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
    </div>
  </div>

  <div class="divider mx-4"></div>

  <!-- Main Nav -->
  <nav class="flex-1 px-3 py-4 space-y-1">
    {#each navItems as item}
      <a
        href={item.href}
        class="nav-item {page.url.pathname === item.href ? 'nav-item-active' : ''}"
      >
        <item.icon size={18} />
        <span class="nav-label">{item.label}</span>
      </a>
    {/each}
  </nav>

  {#if userName}
    <div class="px-4 py-3 border-t border-white-5 flex items-center gap-3 nav-label">
      <div class="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-primary text-xs font-semibold flex-shrink-0">
        {avatar}
      </div>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium text-primary truncate">{userName}</p>
        <p class="text-xs text-dim truncate">{userEmail}</p>
      </div>
      <button
        type="button"
        class="text-muted hover:text-danger transition-colors flex-shrink-0"
        onclick={signOut}
        aria-label="Sign out"
      >
        <LogOut size={16} />
      </button>
    </div>
  {/if}
</div>
