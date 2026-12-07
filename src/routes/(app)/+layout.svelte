<!-- src/routes/(app)/+layout.svelte -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { page, navigating } from '$app/stores';
  import { invalidateAll } from '$app/navigation';
  import { fly, fade } from 'svelte/transition';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import Sidebar from '$lib/components/layout/Sidebar.svelte';
  import TopBar from '$lib/components/layout/TopBar.svelte';
  import MobileNav from '$lib/components/layout/MobileNav.svelte';
  import Toast from '$lib/components/shared/Toast.svelte';
  import { isLoggingOut } from '$lib/stores/logoutStore';

  let { data, children } = $props();

  const avatar = $derived(data.profile?.avatar || data.user.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase());

  // Poll every 30s so admin approvals reflect without a manual refresh.
  // invalidateAll() re-runs load functions; UI state (modals, inputs) is preserved.
  const pollInterval = setInterval(() => {
      if (!$navigating) {
        invalidateAll();
      }
  }, 30_000);

  onDestroy(() => clearInterval(pollInterval));
</script>


<div class="flex min-h-screen">
  <aside class="sidebar-desktop hide-below-md flex-col w-[260px] flex-shrink-0">
    <Sidebar userName={data.user.name} userEmail={data.user.email} {avatar} />
  </aside>

  <div class="relative flex-1 flex flex-col min-h-screen min-w-0">
    <!-- Loading overlay during navigation — anchored to the column so it covers the topbar too -->
    {#if $navigating}
      <div
        class="absolute inset-0 z-30 flex items-start justify-center pt-[calc(25vh+var(--topbar-height))] bg-overlay-dark backdrop-blur-sm"
        transition:fade={{ duration: 150 }}
      >
        <div class="flex flex-col items-center gap-3">
          <div class="loading-spinner"></div>
          <p class="text-sm text-muted font-medium tracking-wide">Loading...</p>
        </div>
      </div>
    {/if}

    <TopBar userName={data.user.name} userEmail={data.user.email} {avatar} unreadCount={data.unreadCount} notifications={data.notifications} />
    <main class="flex-1 overflow-y-auto overflow-x-hidden p-6 pb-20 md:pb-6 paper-texture bg-body relative">
      {#key $page.url.pathname}
        <div in:fly={{ y: 10, duration: 300, delay: 100 }} out:fly={{ y: -5, duration: 150 }}>
          {@render children()}
        </div>
      {/key}
    </main>
  </div>

  <MobileNav />
</div>

{#if $isLoggingOut}
  <div class="fixed inset-0 z-[100] flex items-center justify-center overlay-bg" transition:fade={{ duration: 400 }}>
    <div class="flex flex-col items-center gap-4 animate-fade-in">
      <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
      <p class="font-display text-lg text-primary">Signing out...</p>
      <p class="text-sm text-dim">Thank you for using {PUBLIC_APP_NAME || 'App Name'}.</p>
    </div>
  </div>
{/if}

<Toast />

<style>
  .loading-spinner {
    width: 32px;
    height: 32px;
    border: 2px solid var(--color-gold-15);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
