<!-- src/lib/components/shared/Skeleton.svelte -->
<script lang="ts">
  let {
    width = '100%',
    height = '1rem',
    rounded = '0.5rem'
  }: {
    width?: string;
    height?: string;
    rounded?: string;
  } = $props();
</script>

<div
  class="skeleton"
  style="width: {width}; height: {height}; border-radius: {rounded};"
></div>
