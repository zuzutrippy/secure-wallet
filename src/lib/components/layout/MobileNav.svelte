<!-- src/lib/components/layout/MobileNav.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { LayoutDashboard, Wallet, Repeat, TrendingUp, MoreHorizontal, ArrowLeftRight, Landmark, Building2, HelpCircle, ShieldCheck, CreditCard } from 'lucide-svelte';

  let moreOpen = $state(false);

  const mainTabs = [
    { label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
    { label: 'Wallet', icon: Wallet, href: '/wallet' },
    { label: 'Swap', icon: Repeat, href: '/swap' },
    { label: 'Market', icon: TrendingUp, href: '/market' }
  ];

  const moreItems = [
    { label: 'Transactions', icon: ArrowLeftRight, href: '/transactions' },
    { label: 'Stake', icon: Landmark, href: '/stake' },
    { label: 'Bank Withdrawals', icon: Building2, href: '/bank-withdrawals' },
    { label: 'Buy Crypto', icon: CreditCard, href: '/buy-crypto' },
    { label: 'KYC', icon: ShieldCheck, href: '/kyc' },
    { label: 'Support', icon: HelpCircle, href: '/support' }
  ];

  const isMoreActive = $derived(moreItems.some(item => $page.url.pathname === item.href));
</script>

<nav class="fixed bottom-0 left-0 right-0 h-16 sidebar-bg-m border-t border-white-5 items-center justify-around show-below-md z-50">
  {#each mainTabs as tab}
    <a
      href={tab.href}
      class="flex flex-col items-center gap-1 px-3 py-2 {$page.url.pathname === tab.href ? 'text-accent' : 'text-dim'} transition-colors"
    >
      <tab.icon size={20} />
      <span class="text-[0.625rem] font-medium">{tab.label}</span>
    </a>
  {/each}

  <!-- More Button -->
  <div class="relative">
    <button
      class="flex flex-col items-center gap-1 px-3 py-2 {isMoreActive ? 'text-accent' : 'text-dim'} transition-colors"
      onclick={() => moreOpen = !moreOpen}
    >
      <MoreHorizontal size={20} />
      <span class="text-[0.625rem] font-medium">More</span>
    </button>

    {#if moreOpen}
      <button class="fixed inset-0 z-40 cursor-default" onclick={() => moreOpen = false} tabindex="-1" aria-label="Close"></button>
      <div class="absolute bottom-full right-0 mb-2 w-56 rounded-xl bg-surface-modal border border-accent-10 shadow-xl z-50 overflow-hidden py-1">
        {#each moreItems as item}
          <a
            href={item.href}
            class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors {$page.url.pathname === item.href ? 'bg-accent-4' : ''}"
            onclick={() => moreOpen = false}
          >
            <item.icon size={16} class="text-muted" />
            <span>{item.label}</span>
          </a>
        {/each}
      </div>
    {/if}
  </div>
</nav>
