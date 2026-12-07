<!-- src/routes/(app)/account/+page.svelte -->
<script lang="ts">
  let { data } = $props();

  let editing = $state(false);
  let nameInput = $state(data.user.name);
  let countryInput = $state(data.profile?.country ?? '');

  const memberSince = $derived(data.profile
    ? new Date(data.profile.memberSince).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : '');
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">My Profile</h1>

  <div class="max-w-2xl glass-card p-6 space-y-5">
    <div class="flex items-center gap-4">
      <div class="w-16 h-16 rounded-full bg-elevated flex items-center justify-center text-primary text-xl font-bold">
        {data.profile?.avatar ?? ''}
      </div>
      <div>
        <p class="text-lg font-semibold text-primary">{data.user.name}</p>
        <p class="text-sm text-muted">{data.user.email}</p>
        {#if memberSince}
          <p class="text-xs text-dim mt-1">Member since {memberSince}</p>
        {/if}
      </div>
    </div>

    <div class="divider"></div>

    {#if editing}
      <form method="POST" action="?/updateProfile" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="sm:col-span-2">
          <label for="prof-name" class="stat-label block mb-1.5">Full Name</label>
          <input id="prof-name" name="name" type="text" class="input-dark text-sm w-full" bind:value={nameInput} required />
        </div>
        <div class="sm:col-span-2">
          <label for="prof-country" class="stat-label block mb-1.5">Country</label>
          <input id="prof-country" name="country" type="text" class="input-dark text-sm w-full" bind:value={countryInput} />
        </div>
        <div class="sm:col-span-2 flex gap-2">
          <button type="button" class="btn-ghost text-sm" onclick={() => { editing = false; nameInput = data.user.name; countryInput = data.profile?.country ?? ''; }}>Cancel</button>
          <button type="submit" class="btn-gold text-sm">Save</button>
        </div>
      </form>
    {:else}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p class="stat-label mb-1">Full Name</p>
          <p class="text-sm text-primary">{data.user.name}</p>
        </div>
        <div>
          <p class="stat-label mb-1">Email</p>
          <p class="text-sm text-primary">{data.user.email}</p>
        </div>
        <div>
          <p class="stat-label mb-1">Country</p>
          <p class="text-sm text-primary">{data.profile?.country ?? '—'}</p>
        </div>
        <div>
          <p class="stat-label mb-1">Verification</p>
          {#if data.kyc.verified}
            <span class="badge-sage text-xs">Tier {data.kyc.tier} — Verified</span>
          {:else}
            <span class="text-xs text-warn">Tier {data.kyc.tier}</span>
          {/if}
        </div>
      </div>

      <button type="button" class="btn-gold-outline text-sm" onclick={() => editing = true}>Edit Profile</button>
    {/if}
  </div>
</div>
