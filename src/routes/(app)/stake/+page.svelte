<!-- src/routes/(app)/stake/+page.svelte -->
<script lang="ts">
  import { fly, fade } from 'svelte/transition';
  import { flip } from 'svelte/animate';
  import StakingSummary from '$lib/components/stake/StakingSummary.svelte';
  import ActiveStakeCard from '$lib/components/stake/ActiveStakeCard.svelte';
  import StakeOptionCard from '$lib/components/stake/StakeOptionCard.svelte';

  let { data } = $props();

  let activeTab = $state('active');
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Stake</h1>

  <StakingSummary positions={data.positions} />

  <div class="flex items-center gap-2 mb-6">
    {#each [['active', 'Active Stakes'], ['available', 'Available'], ['history', 'History']] as [key, label]}
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap
          {activeTab === key
            ? 'bg-accent text-inverse'
            : 'text-muted hover:text-primary hover:bg-white-4'}"
        onclick={() => activeTab = key}
      >
        {label}
      </button>
    {/each}
  </div>

  {#if activeTab === 'active'}
    {@const active = data.positions.filter(p => p.status === 'active' || p.status === 'pending' || p.status === 'unstaking')}
    {#if active.length === 0}
      <div class="glass-card p-8 text-center" in:fade={{ duration: 200 }}>
        <p class="text-dim">No active stakes</p>
      </div>
    {:else}
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {#each active as position (position.id)}
          <div
            in:fly={{ y: 20, duration: 300, delay: 50 }}
            out:fly={{ y: -20, duration: 250 }}
            animate:flip={{ duration: 300 }}
          >
            <ActiveStakeCard {position} />
          </div>
        {/each}
      </div>
    {/if}
  {:else if activeTab === 'available'}
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {#each data.options as option (option.id)}
        <div in:fly={{ y: 20, duration: 300, delay: 50 }}>
          <StakeOptionCard {option} />
        </div>
      {/each}
    </div>
  {:else if activeTab === 'history'}
    {@const history = data.positions}
    {#if history.length === 0}
      <div class="glass-card p-8 text-center" in:fade={{ duration: 200 }}>
        <p class="text-dim">No staking history</p>
      </div>
    {:else}
      <div class="glass-card-static overflow-hidden">
        <table class="w-full">
          <thead>
            <tr class="border-b border-white-5">
              <th class="py-3 px-4 text-xs font-semibold text-muted uppercase tracking-wider text-left">Coin</th>
              <th class="py-3 px-4 text-xs font-semibold text-muted uppercase tracking-wider text-right">Amount</th>
              <th class="py-3 px-4 text-xs font-semibold text-muted uppercase tracking-wider text-right">Rewards</th>
              <th class="py-3 px-4 text-xs font-semibold text-muted uppercase tracking-wider text-right">Since</th>
              <th class="py-3 px-4 text-xs font-semibold text-muted uppercase tracking-wider text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {#each history as p (p.id)}
              <tr class="border-b border-white-3" in:fade={{ duration: 200 }}>
                <td class="py-4 px-4">
                  <div class="flex items-center gap-2.5">
                    {#if p.icon}
                      <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style="background: {p.color}15;">
                        <img src={p.icon} alt={p.token} class="w-5 h-5" />
                      </div>
                    {/if}
                    <span class="text-sm font-medium text-primary">{p.tokenName}</span>
                  </div>
                </td>
                <td class="py-4 px-4 text-sm font-mono text-primary text-right">{p.amount} {p.token}</td>
                <td class="py-4 px-4 text-sm font-mono change-positive text-right">+{p.rewardsEarned} {p.token}</td>
                <td class="py-4 px-4 text-sm text-muted text-right">{new Date(p.stakedSince).toLocaleDateString()}</td>
                <td class="py-4 px-4 text-right">
                  <div class="flex items-center justify-end gap-1.5">
                    <span class="status-dot {p.status === 'active' ? 'status-confirmed' : p.status === 'unstaking' || p.status === 'pending' ? 'status-pending' : 'status-failed'}"></span>
                    <span class="text-sm text-primary">{p.status[0].toUpperCase() + p.status.slice(1)}</span>
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
</div>
