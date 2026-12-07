<!-- src/routes/(app)/+error.svelte -->
<script lang="ts">
  import { page } from '$app/state';
  import { AlertTriangle, RefreshCw, Home } from 'lucide-svelte';
</script>

<div class="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
  <div class="w-16 h-16 rounded-full bg-warning-8 flex items-center justify-center mb-6">
    <AlertTriangle size={28} class="text-warning" />
  </div>

  <h1 class="font-display text-2xl font-bold text-primary mb-2">
    {page.status === 404 ? 'Page Not Found' : 'Something Went Wrong'}
  </h1>

  <p class="text-muted text-sm max-w-md mb-6">
    {#if page.status === 404}
      The page you're looking for doesn't exist or has been moved.
    {:else}
      We're having trouble loading this page. This is usually temporary — try refreshing.
    {/if}
  </p>

  {#if page.error?.message}
    <p class="text-xs text-dim font-mono mb-6 max-w-md">{page.error.message}</p>
  {/if}

  <div class="flex items-center gap-3">
    <button
      type="button"
      class="btn-gold flex items-center gap-2"
      onclick={() => location.reload()}
    >
      <RefreshCw size={16} />
      Refresh
    </button>
    <a href="/dashboard" class="btn-ghost flex items-center gap-2">
      <Home size={16} />
      Dashboard
    </a>
  </div>
</div>
