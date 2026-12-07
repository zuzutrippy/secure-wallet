<!-- src/lib/components/shared/Toast.svelte -->
<script lang="ts">
  import { fly } from 'svelte/transition';
  import { toasts } from '$lib/stores/toastStore';
  import { onDestroy } from 'svelte';

  let now = $state(Date.now());
  const interval = setInterval(() => { now = Date.now(); }, 50);
  onDestroy(() => clearInterval(interval));

  function borderClass(type: string): string {
    switch (type) {
      case 'success': return 'toast-sage';
      case 'error': return 'toast-danger';
      default: return 'toast-gold';
    }
  }

  function progress(createdAt: number): number {
    const elapsed = now - createdAt;
    return Math.max(0, 1 - elapsed / 5000);
  }

  function progressColor(type: string): string {
    switch (type) {
      case 'success': return 'var(--success)';
      case 'error': return 'var(--danger)';
      default: return 'var(--accent)';
    }
  }
</script>

<div class="fixed top-4 right-4 z-[100] space-y-2 pointer-events-none">
  {#each $toasts as toast (toast.id)}
    <div
      class="toast {borderClass(toast.type)} pointer-events-auto min-w-[280px] max-w-sm overflow-hidden"
      in:fly={{ x: 300, duration: 300 }}
      out:fly={{ x: 300, duration: 200 }}
    >
      <p class="text-sm text-primary">{toast.message}</p>
      <div class="mt-2 h-0.5 rounded-full overflow-hidden bg-navy-800/50">
        <div
          class="h-full rounded-full transition-none"
          style="width: {progress(toast.createdAt) * 100}%; background: {progressColor(toast.type)};"
        ></div>
      </div>
    </div>
  {/each}
</div>
