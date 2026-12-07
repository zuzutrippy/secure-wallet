<!-- src/lib/components/admin/AdminSidebar.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import { LayoutDashboard, Users, ArrowLeftRight, MessageSquare, Settings, ArrowLeft } from 'lucide-svelte';

  let { isSuperAdmin = false }: { isSuperAdmin?: boolean } = $props();

  const allNavItems = [
    { label: 'Overview', icon: LayoutDashboard, href: '/admin', exact: true, superOnly: false },
    { label: 'Users', icon: Users, href: '/admin/users', exact: false, superOnly: false },
    { label: 'Transactions', icon: ArrowLeftRight, href: '/admin/transactions', exact: false, superOnly: false },
    { label: 'Tickets', icon: MessageSquare, href: '/admin/tickets', exact: false, superOnly: false },
    { label: 'Settings', icon: Settings, href: '/admin/settings', exact: false, superOnly: true }
  ];

  const navItems = $derived(allNavItems.filter((item) => !item.superOnly || isSuperAdmin));

  function isActive(href: string, exact: boolean, pathname: string): boolean {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }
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
        class="nav-item {isActive(item.href, item.exact, $page.url.pathname) ? 'nav-item-active' : ''}"
      >
        <item.icon size={18} />
        <span class="nav-label">{item.label}</span>
      </a>
    {/each}
  </nav>

  <!-- Back to App -->
  <div class="px-3 pb-4 mt-auto">
    <div class="divider mb-3"></div>
    <a href="/dashboard" class="nav-item text-muted">
      <ArrowLeft size={18} />
      <span class="nav-label">Back to App</span>
    </a>
  </div>
</div>
