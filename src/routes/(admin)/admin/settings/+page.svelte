<!-- src/routes/(admin)/admin/settings/+page.svelte -->
<script lang="ts">
  import { addToast } from '$lib/stores/toastStore';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import { Plus, Trash2, Settings2, AlertTriangle, X } from 'lucide-svelte';
  import CreateApprovalRuleModal from '$lib/components/admin/CreateApprovalRuleModal.svelte';

  let { data } = $props();

  let showCreateRule = $state(false);
  let deleteTarget = $state<{ id: string; name: string } | null>(null);
  let deleting = $state(false);

  async function callAction(action: string, payload: Record<string, string>) {
    const body = new FormData();
    for (const [k, v] of Object.entries(payload)) body.set(k, v);
    const response = await fetch(`/admin/settings?/${action}`, { method: 'POST', body });
    const result = deserialize(await response.text());
    if (result.type === 'success') {
      await invalidateAll();
      return { ok: true, error: null };
    }
    const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
    return { ok: false, error: data?.error ?? 'Action failed' };
  }

  // ============ Feature Toggles ============
  let savingFeature = $state<string | null>(null);

  async function toggleFeature(key: string, currentValue: string) {
    savingFeature = key;
    const newValue = currentValue === 'true' ? 'false' : 'true';
    const result = await callAction('toggleAppSetting', { key, value: newValue });
    savingFeature = null;
    if (result.ok) {
      addToast(`${key} ${newValue === 'true' ? 'enabled' : 'disabled'}`, 'success');
    } else {
      addToast(result.error ?? 'Failed to update setting', 'error');
    }
  }

  // ============ Escrow Providers ============
  let newProviderName = $state('');
  let savingProvider = $state(false);
  const escrowProviders = $derived<string[]>(JSON.parse(data.appSettings['escrow_providers'] ?? '[]'));

  async function addEscrowProvider() {
    const name = newProviderName.trim();
    if (!name) return;
    savingProvider = true;
    const result = await callAction('addEscrowProvider', { name });
    savingProvider = false;
    if (result.ok) {
      addToast(`Provider "${name}" added`, 'success');
      newProviderName = '';
    } else {
      addToast(result.error ?? 'Failed to add provider', 'error');
    }
  }

  async function removeEscrowProvider(name: string) {
    const result = await callAction('removeEscrowProvider', { name });
    if (result.ok) {
      addToast(`Provider "${name}" removed`, 'info');
    } else {
      addToast(result.error ?? 'Failed to remove', 'error');
    }
  }

  async function toggleRule(id: string, nextEnabled: boolean, name: string) {
    const result = await callAction('toggleApprovalRule', {
      id,
      enabled: String(nextEnabled)
    });
    if (result.ok) {
      addToast(`${name} ${nextEnabled ? 'enabled' : 'disabled'}`, 'success');
    } else {
      addToast(result.error ?? 'Failed to update rule', 'error');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    deleting = true;
    const result = await callAction('deleteApprovalRule', { id: deleteTarget.id });
    deleting = false;
    if (result.ok) {
      addToast(`${deleteTarget.name} deleted`, 'info');
      deleteTarget = null;
    } else {
      addToast(result.error ?? 'Failed to delete rule', 'error');
    }
  }

  type FeeRow = typeof data.feeSchedules[number];
  let feeDrafts = $state<Record<string, { percent: string; minUSD: string; maxUSD: string; enabled: boolean }>>({});
  let savingFee = $state<string | null>(null);

  $effect(() => {
    for (const row of data.feeSchedules) {
      if (!feeDrafts[row.type]) {
        feeDrafts[row.type] = {
          percent: row.percent,
          minUSD: row.minUSD,
          maxUSD: row.maxUSD,
          enabled: row.enabled
        };
      }
    }
  });

  async function saveFee(type: string) {
    const draft = feeDrafts[type];
    if (!draft) return;
    savingFee = type;
    const result = await callAction('updateFee', {
      type,
      percent: draft.percent,
      minUSD: draft.minUSD,
      maxUSD: draft.maxUSD,
      enabled: String(draft.enabled)
    });
    savingFee = null;
    if (result.ok) {
      addToast(`${type} fee updated`, 'success');
      delete feeDrafts[type];
    } else {
      addToast(result.error ?? 'Failed to update fee', 'error');
    }
  }

  function describeConditions(rule: typeof data.approvalRules[number]): string {
    const parts: string[] = [];
    if (rule.txType) parts.push(`Type: ${rule.txType}`);
    if (rule.minAmountUSD) parts.push(`≥ $${Number(rule.minAmountUSD).toLocaleString()}`);
    if (rule.kycTierBelow !== null) parts.push(`KYC < Tier ${rule.kycTierBelow}`);
    if (rule.newUserDays !== null) parts.push(`Account < ${rule.newUserDays}d old`);
    return parts.join(' · ') || 'No conditions';
  }

  // ============ Staking ============
  type StakeRow = typeof data.stakeOptions[number];
  let stakeDrafts = $state<Record<string, { grossAPY: string; commission: string; minStake: string; lockPeriod: string; available: boolean }>>({});
  let savingStake = $state<string | null>(null);
  let deletingStake = $state<string | null>(null);
  let stakeDeleteTarget = $state<{ id: string; token: string } | null>(null);
  let showAddStake = $state(false);
  let newStake = $state({ token: '', grossAPY: '', commission: '20', minStake: '', lockPeriod: 'Flexible' });
  let addingStake = $state(false);

  $effect(() => {
    for (const opt of data.stakeOptions) {
      if (!stakeDrafts[opt.id]) {
        stakeDrafts[opt.id] = {
          grossAPY: opt.grossAPY ?? '',
          commission: opt.commission,
          minStake: opt.minStake,
          lockPeriod: opt.lockPeriod,
          available: opt.available
        };
      }
    }
  });

  function netAPY(grossAPY: string, commission: string): string {
    const g = parseFloat(grossAPY);
    const c = parseFloat(commission);
    if (!Number.isFinite(g) || !Number.isFinite(c)) return '—';
    return (g * (1 - c / 100)).toFixed(2) + '%';
  }

  function totalsFor(token: string) {
    return data.stakedTotals.find((t) => t.token === token);
  }

  async function saveStake(id: string) {
    const draft = stakeDrafts[id];
    if (!draft) return;
    savingStake = id;
    const result = await callAction('updateStakeOption', {
      id,
      grossAPY: draft.grossAPY,
      commission: draft.commission,
      minStake: draft.minStake,
      lockPeriod: draft.lockPeriod,
      available: String(draft.available)
    });
    savingStake = null;
    if (result.ok) {
      addToast('Stake option updated', 'success');
      delete stakeDrafts[id];
    } else {
      addToast(result.error ?? 'Failed to update', 'error');
    }
  }

  async function confirmDeleteStake() {
    if (!stakeDeleteTarget) return;
    deletingStake = stakeDeleteTarget.id;
    const result = await callAction('deleteStakeOption', { id: stakeDeleteTarget.id });
    deletingStake = null;
    if (result.ok) {
      addToast(`${stakeDeleteTarget.token} stake option deleted`, 'info');
      stakeDeleteTarget = null;
    } else {
      addToast(result.error ?? 'Failed to delete', 'error');
    }
  }

  async function submitNewStake() {
    if (!newStake.token || !newStake.grossAPY || !newStake.minStake) {
      addToast('Token, APY, and min stake required', 'error');
      return;
    }
    addingStake = true;
    const result = await callAction('addStakeOption', {
      token: newStake.token,
      grossAPY: newStake.grossAPY,
      commission: newStake.commission,
      minStake: newStake.minStake,
      lockPeriod: newStake.lockPeriod
    });
    addingStake = false;
    if (result.ok) {
      addToast(`${newStake.token} stake option added`, 'success');
      showAddStake = false;
      newStake = { token: '', grossAPY: '', commission: '20', minStake: '', lockPeriod: 'Flexible' };
    } else {
      addToast(result.error ?? 'Failed to add option', 'error');
    }
  }
</script>

<div class="space-y-6">
  <!-- Header -->
  <div class="flex items-center justify-between gap-3">
    <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Settings</h1>
    <p class="text-sm text-muted hide-mobile-block">{data.approvalRules.length} approval rules</p>
  </div>

  <!-- Section 0: Platform Features -->
  <section class="glass-card-static p-6 space-y-4">
    <div>
      <h2 class="text-base font-semibold text-primary">Platform Features</h2>
      <p class="text-sm text-muted mt-1">Global feature toggles that control what users can access.</p>
    </div>

    <div class="space-y-3">
      <!-- Buy Crypto Toggle -->
      <div class="flex items-center justify-between py-3 px-4 rounded-lg bg-white-2 border border-white-4">
        <div>
          <p class="text-sm font-medium text-primary">Buy Crypto</p>
          <p class="text-xs text-muted mt-0.5">Allow eligible users to purchase crypto with fiat. Requires per-user activation.</p>
        </div>
        <button
          type="button"
          disabled={savingFeature === 'buyCryptoEnabled'}
          aria-label="{data.appSettings.buyCryptoEnabled === 'true' ? 'Disable' : 'Enable'} Buy Crypto"
          class="relative inline-flex h-6 w-12 items-center rounded-full transition-colors {data.appSettings.buyCryptoEnabled === 'true' ? 'bg-success' : 'bg-muted-15'}"
          onclick={() => toggleFeature('buyCryptoEnabled', data.appSettings.buyCryptoEnabled ?? 'false')}
        >
          <span class="inline-block h-5 w-5 transform rounded-full bg-inverted transition-transform {data.appSettings.buyCryptoEnabled === 'true' ? 'translate-x-6' : 'translate-x-0.5'}"></span>
        </button>
      </div>

      <!-- KYC Tier 3 Toggle -->
      <div class="flex items-center justify-between py-3 px-4 rounded-lg bg-white-2 border border-white-4">
        <div>
          <p class="text-sm font-medium text-primary">KYC Tier 3 (Payment Method)</p>
          <p class="text-xs text-muted mt-0.5">Enable the highest KYC tier requiring payment method verification.</p>
        </div>
        <button
          type="button"
          disabled={savingFeature === 'kyc_tier3_enabled'}
          aria-label="{data.appSettings.kyc_tier3_enabled === 'true' ? 'Disable' : 'Enable'} KYC Tier 3"
          class="relative inline-flex h-6 w-12 items-center rounded-full transition-colors {data.appSettings.kyc_tier3_enabled === 'true' ? 'bg-success' : 'bg-muted-15'}"
          onclick={() => toggleFeature('kyc_tier3_enabled', data.appSettings.kyc_tier3_enabled ?? 'false')}
        >
          <span class="inline-block h-5 w-5 transform rounded-full bg-inverted transition-transform {data.appSettings.kyc_tier3_enabled === 'true' ? 'translate-x-6' : 'translate-x-0.5'}"></span>
        </button>
      </div>
    </div>

    <p class="text-xs text-dim">
      {#if data.appSettings.buyCryptoEnabled === 'true'}
        Feature is <span class="text-success font-medium">active</span>. Users with Buy Crypto enabled on their profile can submit orders.
      {:else}
        Feature is <span class="text-danger font-medium">disabled</span>. No users can access Buy Crypto regardless of their profile settings.
      {/if}
    </p>
  </section>

  <!-- Section 1: Approval Rules -->
  <section class="glass-card-static p-6 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-semibold text-primary">Transaction Approval Rules</h2>
        <p class="text-sm text-muted mt-1">Rules that flag transactions for manual review before execution.</p>
      </div>
      <button type="button" class="btn-gold text-sm inline-flex items-center gap-2" onclick={() => (showCreateRule = true)}>
        <Plus size={16} />
        Add Rule
      </button>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-white-5">
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Name</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Description</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Conditions</th>
            <th class="text-center px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Enabled</th>
            <th class="text-right px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider w-10"></th>
          </tr>
        </thead>
        <tbody>
          {#each data.approvalRules as rule (rule.id)}
            <tr class="border-b border-white-3">
              <td class="px-3 py-3 text-sm text-primary">{rule.name}</td>
              <td class="px-3 py-3 text-sm text-muted">{rule.description || '—'}</td>
              <td class="px-3 py-3 text-xs font-mono text-muted">{describeConditions(rule)}</td>
              <td class="px-3 py-3 text-center">
                <button
                  type="button"
                  aria-label="{rule.enabled ? 'Disable' : 'Enable'} {rule.name}"
                  class="relative inline-flex h-5 w-10 items-center rounded-full transition-colors {rule.enabled ? 'bg-success' : 'bg-muted-15'}"
                  onclick={() => toggleRule(rule.id, !rule.enabled, rule.name)}
                >
                  <span class="inline-block h-4 w-4 transform rounded-full bg-inverted transition-transform {rule.enabled ? 'translate-x-5' : 'translate-x-0.5'}"></span>
                </button>
              </td>
              <td class="px-3 py-3 text-right">
                <button
                  type="button"
                  aria-label="Delete {rule.name}"
                  class="p-1.5 rounded-md text-danger hover:bg-danger-10 transition-colors"
                  onclick={() => (deleteTarget = { id: rule.id, name: rule.name })}
                >
                  <Trash2 size={14} />
                </button>
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="5" class="p-8 text-center text-sm text-dim">No approval rules configured</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- Section: Escrow Providers -->
  <section class="glass-card-static p-6 space-y-4">
    <div>
      <h2 class="text-base font-semibold text-primary">Escrow Providers</h2>
      <p class="text-sm text-muted mt-1">Source addresses shown in the "From" field when creating admin transactions.</p>
    </div>

    <!-- Add new provider -->
    <div class="flex gap-2">
      <input
        type="text"
        class="input-dark text-sm flex-1"
        placeholder="Provider name (e.g. Escrow Multichain, Cold Storage, Treasury)"
        bind:value={newProviderName}
        onkeydown={(e) => { if (e.key === 'Enter') addEscrowProvider(); }}
      />
      <button
        type="button"
        class="btn-gold text-sm inline-flex items-center gap-2"
        disabled={savingProvider || !newProviderName.trim()}
        onclick={addEscrowProvider}
      >
        <Plus size={16} />
        Add
      </button>
    </div>

    <!-- Provider list -->
    {#if escrowProviders.length === 0}
      <p class="text-sm text-dim py-4 text-center">No providers configured. Add one above.</p>
    {:else}
      <div class="space-y-1.5">
        {#each escrowProviders as provider (provider)}
          <div class="flex items-center justify-between py-2.5 px-4 rounded-lg bg-white-2 border border-white-4">
            <span class="text-sm text-primary font-mono">{provider}</span>
            <button
              type="button"
              aria-label="Remove {provider}"
              class="p-1.5 rounded-md text-danger hover:bg-danger-10 transition-colors"
              title="Remove provider"
              onclick={() => removeEscrowProvider(provider)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </section>

  <!-- Section 2: Fee Schedule -->
  <section class="glass-card-static p-6 space-y-4">
    <div>
      <h2 class="text-base font-semibold text-primary">Platform Fee Schedule</h2>
      <p class="text-sm text-muted mt-1">Platform fees charged on top of network fees. Changes take effect immediately.</p>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-white-5">
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Type</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Rate %</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Min USD</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Max USD</th>
            <th class="text-center px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Active</th>
            <th class="text-right px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider w-24"></th>
          </tr>
        </thead>
        <tbody>
          {#each data.feeSchedules as row (row.type)}
            {@const d = feeDrafts[row.type]}
            {#if d}
            <tr class="border-b border-white-3">
              <td class="px-3 py-3 text-sm text-primary capitalize">{row.type}</td>
              <td class="px-3 py-3">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  class="input-dark input-mono w-24 !py-1 text-right"
                  bind:value={d.percent}
                  aria-label="{row.type} percent"
                />
              </td>
              <td class="px-3 py-3">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  class="input-dark input-mono w-24 !py-1 text-right"
                  bind:value={d.minUSD}
                  aria-label="{row.type} min USD"
                />
              </td>
              <td class="px-3 py-3">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  class="input-dark input-mono w-24 !py-1 text-right"
                  bind:value={d.maxUSD}
                  aria-label="{row.type} max USD"
                />
              </td>
              <td class="px-3 py-3 text-center">
                <button
                  type="button"
                  aria-label="Toggle {row.type} enabled"
                  class="relative inline-flex h-5 w-10 items-center rounded-full transition-colors {d.enabled ? 'bg-success' : 'bg-muted-15'}"
                  onclick={() => (d.enabled = !d.enabled)}
                >
                  <span class="inline-block h-4 w-4 transform rounded-full bg-inverted transition-transform {d.enabled ? 'translate-x-5' : 'translate-x-0.5'}"></span>
                </button>
              </td>
              <td class="px-3 py-3 text-right">
                <button
                  type="button"
                  class="btn-ghost text-xs !px-3 !py-1.5"
                  disabled={savingFee === row.type}
                  onclick={() => saveFee(row.type)}
                >
                  {savingFee === row.type ? 'Saving…' : 'Save'}
                </button>
              </td>
            </tr>
            {/if}
          {:else}
            <tr>
              <td colspan="6" class="p-8 text-center text-sm text-dim">No fee schedule configured</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- Section 3: Staking Options -->
  <section class="glass-card-static p-6 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-semibold text-primary">Staking Options</h2>
        <p class="text-sm text-muted mt-1">Net APY shown to users = gross APY × (1 − commission). Commission is the platform's cut of staking rewards.</p>
      </div>
      <button type="button" class="btn-gold text-sm inline-flex items-center gap-2" onclick={() => (showAddStake = true)}>
        <Plus size={16} />
        Add Staking Option
      </button>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-white-5">
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Token</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Gross APY %</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Commission %</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Net APY</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Min Stake</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Lock</th>
            <th class="text-left px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Total Staked</th>
            <th class="text-center px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider">Active</th>
            <th class="text-right px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider w-24"></th>
            <th class="text-right px-3 py-3 text-xs font-medium text-dim uppercase tracking-wider w-10"></th>
          </tr>
        </thead>
        <tbody>
          {#each data.stakeOptions as opt (opt.id)}
            {@const d = stakeDrafts[opt.id]}
            {@const totals = totalsFor(opt.token)}
            {#if d}
            <tr class="border-b border-white-3">
              <td class="px-3 py-3 text-sm text-primary font-medium">{opt.token}</td>
              <td class="px-3 py-3">
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  class="input-dark input-mono w-24 !py-1 text-right"
                  bind:value={d.grossAPY}
                  aria-label="{opt.token} gross APY"
                />
              </td>
              <td class="px-3 py-3">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="99"
                  class="input-dark input-mono w-20 !py-1 text-right"
                  bind:value={d.commission}
                  aria-label="{opt.token} commission"
                />
              </td>
              <td class="px-3 py-3 text-sm text-accent font-mono">{netAPY(d.grossAPY, d.commission)}</td>
              <td class="px-3 py-3">
                <input
                  type="text"
                  class="input-dark w-32 !py-1"
                  bind:value={d.minStake}
                  aria-label="{opt.token} min stake"
                />
              </td>
              <td class="px-3 py-3">
                <input
                  type="text"
                  class="input-dark w-28 !py-1"
                  bind:value={d.lockPeriod}
                  aria-label="{opt.token} lock period"
                />
              </td>
              <td class="px-3 py-3 text-xs text-muted font-mono">
                {#if totals}
                  {parseFloat(totals.totalAmount).toFixed(4)} {opt.token}<br />
                  <span class="text-dim">${Number(totals.totalUSD).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {totals.positionCount}</span>
                {:else}
                  <span class="text-dim">—</span>
                {/if}
              </td>
              <td class="px-3 py-3 text-center">
                <button
                  type="button"
                  aria-label="Toggle {opt.token} availability"
                  class="relative inline-flex h-5 w-10 items-center rounded-full transition-colors {d.available ? 'bg-success' : 'bg-muted-15'}"
                  onclick={() => (d.available = !d.available)}
                >
                  <span class="inline-block h-4 w-4 transform rounded-full bg-inverted transition-transform {d.available ? 'translate-x-5' : 'translate-x-0.5'}"></span>
                </button>
              </td>
              <td class="px-3 py-3 text-right">
                <button
                  type="button"
                  class="btn-ghost text-xs !px-3 !py-1.5"
                  disabled={savingStake === opt.id}
                  onclick={() => saveStake(opt.id)}
                >
                  {savingStake === opt.id ? 'Saving…' : 'Save'}
                </button>
              </td>
              <td class="px-3 py-3 text-right">
                <button
                  type="button"
                  aria-label="Delete {opt.token} stake option"
                  class="p-1.5 rounded-md text-danger hover:bg-danger-10 transition-colors"
                  onclick={() => (stakeDeleteTarget = { id: opt.id, token: opt.token })}
                >
                  <Trash2 size={14} />
                </button>
              </td>
            </tr>
            {/if}
          {:else}
            <tr>
              <td colspan="10" class="p-8 text-center text-sm text-dim">No staking options configured</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- Section 4: Platform Preferences (placeholder) -->
  <section class="glass-card-static p-6 space-y-4">
    <div class="flex items-center gap-3">
      <Settings2 size={18} class="text-accent" />
      <div>
        <h2 class="text-base font-semibold text-primary">Platform Preferences</h2>
        <p class="text-sm text-muted mt-0.5">Global platform configuration. Coming soon.</p>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="rounded-lg border border-white-5 p-4 opacity-60">
        <p class="stat-label">Default KYC Tier</p>
        <p class="text-sm text-primary mt-1">Tier 1 (Basic)</p>
        <p class="text-xs text-dim mt-1">Required before first transaction</p>
      </div>
      <div class="rounded-lg border border-white-5 p-4 opacity-60">
        <p class="stat-label">Max Daily Transactions</p>
        <p class="text-sm text-primary mt-1">—</p>
        <p class="text-xs text-dim mt-1">Per-user throttling</p>
      </div>
      <div class="rounded-lg border border-white-5 p-4 opacity-60">
        <p class="stat-label">Maintenance Mode</p>
        <p class="text-sm text-primary mt-1">Off</p>
        <p class="text-xs text-dim mt-1">Freezes all user-initiated writes</p>
      </div>
    </div>
  </section>
</div>

{#if showCreateRule}
  <CreateApprovalRuleModal onClose={() => (showCreateRule = false)} />
{/if}

{#if deleteTarget}
  <!-- Backdrop -->
  <button
    type="button"
    class="fixed inset-0 z-40 bg-black-60"
    onclick={() => (deleteTarget = null)}
    tabindex="-1"
    aria-label="Close"
  ></button>

  <!-- Modal Panel -->
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
    <div class="modal-panel p-6 w-full max-w-sm pointer-events-auto">
      <div class="flex items-center justify-between mb-4">
        <h2 class="font-display text-lg font-bold text-primary">Delete Approval Rule</h2>
        <button
          type="button"
          onclick={() => (deleteTarget = null)}
          class="text-dim hover:text-muted transition-colors"
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div class="rounded-lg p-3 bg-danger-5 border-l-[3px] border-l-danger flex items-start gap-2">
        <AlertTriangle size={16} class="text-danger shrink-0 mt-0.5" />
        <p class="text-sm text-secondary">
          Delete <span class="font-semibold">{deleteTarget.name}</span>? This cannot be undone.
        </p>
      </div>

      <div class="flex gap-3 pt-6">
        <button type="button" class="btn-ghost flex-1" onclick={() => (deleteTarget = null)}>Cancel</button>
        <button type="button" class="btn-ghost flex-1 text-danger" disabled={deleting} onclick={confirmDelete}>
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </div>
  </div>
{/if}

{#if stakeDeleteTarget}
  <button
    type="button"
    class="fixed inset-0 z-40 bg-black-60"
    onclick={() => (stakeDeleteTarget = null)}
    tabindex="-1"
    aria-label="Close"
  ></button>

  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
    <div class="modal-panel p-6 w-full max-w-sm pointer-events-auto">
      <div class="flex items-center justify-between mb-4">
        <h2 class="font-display text-lg font-bold text-primary">Delete Stake Option</h2>
        <button
          type="button"
          onclick={() => (stakeDeleteTarget = null)}
          class="text-dim hover:text-muted transition-colors"
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div class="rounded-lg p-3 bg-danger-5 border-l-[3px] border-l-danger flex items-start gap-2">
        <AlertTriangle size={16} class="text-danger shrink-0 mt-0.5" />
        <p class="text-sm text-secondary">
          Delete <span class="font-semibold">{stakeDeleteTarget.token}</span> staking option? Existing positions are unaffected.
        </p>
      </div>

      <div class="flex gap-3 pt-6">
        <button type="button" class="btn-ghost flex-1" onclick={() => (stakeDeleteTarget = null)}>Cancel</button>
        <button type="button" class="btn-ghost flex-1 text-danger" disabled={deletingStake !== null} onclick={confirmDeleteStake}>
          {deletingStake !== null ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </div>
  </div>
{/if}

{#if showAddStake}
  <button
    type="button"
    class="fixed inset-0 z-40 bg-black-60"
    onclick={() => (showAddStake = false)}
    tabindex="-1"
    aria-label="Close"
  ></button>

  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
    <div class="modal-panel p-6 w-full max-w-md pointer-events-auto">
      <div class="flex items-center justify-between mb-4">
        <h2 class="font-display text-lg font-bold text-primary">Add Staking Option</h2>
        <button
          type="button"
          onclick={() => (showAddStake = false)}
          class="text-dim hover:text-muted transition-colors"
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div class="space-y-3">
        <div>
          <label for="new-stake-token" class="stat-label mb-1 block">Token</label>
          <select id="new-stake-token" class="input-dark w-full" bind:value={newStake.token}>
            <option value="">Select a token…</option>
            {#each data.tokenSymbols as sym}
              <option value={sym}>{sym}</option>
            {/each}
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="new-stake-gross" class="stat-label mb-1 block">Gross APY %</label>
            <input id="new-stake-gross" type="number" step="0.0001" min="0" class="input-dark input-mono w-full" bind:value={newStake.grossAPY} />
          </div>
          <div>
            <label for="new-stake-commission" class="stat-label mb-1 block">Commission %</label>
            <input id="new-stake-commission" type="number" step="0.01" min="0" max="99" class="input-dark input-mono w-full" bind:value={newStake.commission} />
          </div>
        </div>
        <p class="text-xs text-muted">Net APY shown to users: <span class="text-accent font-mono">{netAPY(newStake.grossAPY, newStake.commission)}</span></p>
        <div>
          <label for="new-stake-min" class="stat-label mb-1 block">Minimum Stake</label>
          <input id="new-stake-min" type="text" placeholder="e.g. 0.01 ETH" class="input-dark w-full" bind:value={newStake.minStake} />
        </div>
        <div>
          <label for="new-stake-lock" class="stat-label mb-1 block">Lock Period</label>
          <input id="new-stake-lock" type="text" placeholder="Flexible, 30 Days, 90 Days" class="input-dark w-full" bind:value={newStake.lockPeriod} />
        </div>
      </div>

      <div class="flex gap-3 pt-6">
        <button type="button" class="btn-ghost flex-1" onclick={() => (showAddStake = false)}>Cancel</button>
        <button type="button" class="btn-gold flex-1" disabled={addingStake} onclick={submitNewStake}>
          {addingStake ? 'Adding…' : 'Add Option'}
        </button>
      </div>
    </div>
  </div>
{/if}
