<!-- src/routes/(admin)/+layout.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { fly } from 'svelte/transition';
  import AdminSidebar from '$lib/components/admin/AdminSidebar.svelte';
  import AdminTopBar from '$lib/components/admin/AdminTopBar.svelte';
  import AdminMobileNav from '$lib/components/admin/AdminMobileNav.svelte';
  import Toast from '$lib/components/shared/Toast.svelte';

  let { data, children } = $props();

  const isSuperAdmin = $derived(data.profile?.role === 'super_admin');
</script>

<div class="flex min-h-screen">
  <aside class="sidebar-desktop hide-below-md flex-col w-65 flex-shrink-0">
    <AdminSidebar {isSuperAdmin} />
  </aside>

  <div class="flex-1 flex flex-col min-h-screen min-w-0">
    <AdminTopBar />
    <main class="flex-1 overflow-y-auto overflow-x-hidden p-6 pb-20 md:pb-6 paper-texture bg-body">
      {#key $page.url.pathname}
        <div in:fly={{ y: 10, duration: 300, delay: 100 }} out:fly={{ y: -5, duration: 150 }}>
          {@render children()}
        </div>
      {/key}
    </main>
  </div>
</div>

<AdminMobileNav {isSuperAdmin} />
<Toast />
