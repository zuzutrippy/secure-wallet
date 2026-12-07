<!-- src/lib/components/shared/EmptyState.svelte -->
<script lang="ts">
  import type { Component } from 'svelte';

  let {
    icon,
    heading,
    description,
    ctaLabel = '',
    ctaHref = ''
  }: {
    icon: Component<{ size?: number; class?: string }>;
    heading: string;
    description: string;
    ctaLabel?: string;
    ctaHref?: string;
  } = $props();
</script>

<div class="flex flex-col items-center justify-center py-12 px-4 text-center">
  <div class="text-accent-muted mb-4">
    <icon size={48} />
  </div>
  <h3 class="font-display text-lg font-bold text-primary mb-2">{heading}</h3>
  <p class="text-sm text-muted max-w-sm mb-4">{description}</p>
  {#if ctaLabel}
    <a href={ctaHref} class="btn-gold text-sm">{ctaLabel}</a>
  {/if}
</div>
