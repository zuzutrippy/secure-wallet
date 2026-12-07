<!-- src/routes/(app)/swap/+page.svelte -->
<script lang="ts">
  import SwapCard from '$lib/components/swap/SwapCard.svelte';
  import RecentSwaps from '$lib/components/swap/RecentSwaps.svelte';

  let { data } = $props();
</script>

<div class="max-w-2xl mx-auto py-8">
  <SwapCard tokens={data.tokens} preselectedFrom={data.preselectedFrom} />
  <RecentSwaps swaps={data.recentSwaps} />
</div>
