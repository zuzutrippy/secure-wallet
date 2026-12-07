<!-- src/lib/components/admin/AdminMobileNav.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { LayoutDashboard, Users, ArrowLeftRight, MessageSquare, Settings } from 'lucide-svelte';

  let { isSuperAdmin = false }: { isSuperAdmin?: boolean } = $props();

  const allTabs = [
    { label: 'Overview', icon: LayoutDashboard, href: '/admin', superOnly: false },
    { label: 'Users', icon: Users, href: '/admin/users', superOnly: false },
    { label: 'Transactions', icon: ArrowLeftRight, href: '/admin/transactions', superOnly: false },
    { label: 'Tickets', icon: MessageSquare, href: '/admin/tickets', superOnly: false },
    { label: 'Settings', icon: Settings, href: '/admin/settings', superOnly: true }
  ];

  const tabs = $derived(allTabs.filter((tab) => !tab.superOnly || isSuperAdmin));

  function isActive(href: string, pathname: string): boolean {
    if (href === '/admin') return pathname === '/admin';
    return pathname.startsWith(href);
  }
</script>

<nav class="fixed bottom-0 left-0 right-0 h-16 sidebar-bg border-t border-white-5 items-center justify-around show-below-md z-50">
  {#each tabs as tab}
    <a
      href={tab.href}
      class="flex flex-col items-center gap-1 px-3 py-2 {isActive(tab.href, $page.url.pathname) ? 'text-accent' : 'text-dim'} transition-colors"
    >
      <tab.icon size={20} />
      <span class="text-[0.625rem] font-medium">{tab.label}</span>
    </a>
  {/each}
</nav>
