<!-- src/lib/components/shared/SeoHead.svelte -->
<script lang="ts">
  import seo from '$lib/data/seo';

  let {
    title = `${seo.site.name} — Secu`,
    description = seo.site.description,
  }: {
    title?: string;
    description?: string;
  } = $props();

</script>

<svelte:head>
  <title>{title}</title>

</svelte:head>