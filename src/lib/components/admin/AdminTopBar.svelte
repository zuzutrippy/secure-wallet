<!-- src/lib/components/admin/AdminTopBar.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { PUBLIC_CONTACT_EMAIL } from '$env/static/public';
  import { ChevronDown, ArrowLeft, Settings, LogOut, Shield } from 'lucide-svelte';

  let accountOpen = $state(false);

  const routeNames: Record<string, string> = {
    '/admin': 'Overview',
    '/admin/users': 'Users',
    '/admin/transactions': 'Transactions',
    '/admin/tickets': 'Support Tickets',
    '/admin/settings': 'Settings'
  };

  const currentPage = $derived(routeNames[$page.url.pathname] || 'Admin');
</script>

<header class="topbar bg-body">
  <div class="flex items-center gap-2">
    <span class="text-dim text-sm hide-mobile-inline">Admin /</span>
    <span class="text-primary font-semibold text-[1.125rem]">{currentPage}</span>
  </div>

  <div class="flex items-center gap-3">
    <!-- Admin badge -->
    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-accent-10 text-accent hide-mobile-inline">Admin</span>

    <!-- Account Dropdown -->
    <div class="relative">
      <button
        class="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white-4 transition-colors"
        onclick={() => accountOpen = !accountOpen}
      >
        <div class="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-primary text-xs font-semibold">
          AD
        </div>
        <span class="text-sm text-primary hide-mobile-inline">Admin</span>
        <ChevronDown size={14} class="text-muted hide-mobile-inline" />
      </button>

      {#if accountOpen}
        <button class="fixed inset-0 z-40 cursor-default" onclick={() => accountOpen = false} tabindex="-1" aria-label="Close"></button>
        <div class="absolute right-0 top-full mt-2 w-56 rounded-xl bg-surface-modal border border-accent-10 shadow-xl z-50 overflow-hidden">
          <!-- Admin Info Header -->
          <div class="px-4 py-3 border-b border-white-5">
            <p class="text-sm font-semibold text-primary">Admin User</p>
            <p class="text-xs text-muted mt-0.5">{PUBLIC_CONTACT_EMAIL || 'support@example.com'}</p>
          </div>

          <!-- Links -->
          <div class="py-1">
            <a href="/admin" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <Shield size={16} class="text-muted" />
              <span>Admin Overview</span>
            </a>
            <a href="/admin/account/security" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <Shield size={16} class="text-muted" />
              <span>Security</span>
            </a>
            <a href="/admin/settings" class="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <Settings size={16} class="text-muted" />
              <span>Settings</span>
            </a>
          </div>

          <div class="mx-3 border-t border-white-5"></div>

          <!-- Back to App -->
          <div class="py-1">
            <a href="/dashboard" class="flex items-center gap-3 px-4 py-2.5 text-sm text-accent hover:bg-white-4 transition-colors" onclick={() => accountOpen = false}>
              <ArrowLeft size={16} />
              <span>Back to App</span>
            </a>
          </div>

          <div class="mx-3 border-t border-white-5"></div>

          <!-- Logout -->
          <div class="py-1">
            <a href="/login" class="flex items-center gap-3 px-4 py-2.5 text-sm text-danger hover:bg-white-4 transition-colors w-full" onclick={() => accountOpen = false}>
              <LogOut size={16} />
              <span>Logout</span>
            </a>
          </div>
        </div>
      {/if}
    </div>
  </div>
</header>
