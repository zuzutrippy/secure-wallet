<!-- src/lib/components/admin/CreateApprovalRuleModal.svelte -->
<script lang="ts">
  import { X } from 'lucide-svelte';
  import { invalidateAll } from '$app/navigation';
  import { addToast } from '$lib/stores/toastStore';

  const TX_TYPES = ['send', 'receive', 'swap', 'stake', 'unstake', 'withdrawal', 'deposit'] as const;

  let { onClose }: { onClose: () => void } = $props();

  let form = $state({
    name: '',
    description: '',
    txType: '',
    minAmountUSD: '',
    kycTierBelow: '',
    newUserDays: '',
    enabled: true
  });
  let submitting = $state(false);

  async function submit() {
    if (!form.name.trim()) { addToast('Name is required', 'error'); return; }

    submitting = true;
    const body = new FormData();
    body.set('name', form.name);
    body.set('description', form.description);
    body.set('txType', form.txType);
    body.set('minAmountUSD', form.minAmountUSD);
    body.set('kycTierBelow', form.kycTierBelow);
    body.set('newUserDays', form.newUserDays);
    body.set('enabled', String(form.enabled));

    const response = await fetch('/admin/settings?/createApprovalRule', { method: 'POST', body });
    const result = await response.json();
    submitting = false;
    if (result.type === 'success') {
      await invalidateAll();
      addToast('Approval rule created', 'success');
      onClose();
    } else {
      const res = result.data ? JSON.parse(result.data) : null;
      addToast(res?.[0]?.error ?? 'Failed to create rule', 'error');
    }
  }
</script>

<button
  type="button"
  class="fixed inset-0 z-40 bg-black-60"
  onclick={onClose}
  tabindex="-1"
  aria-label="Close"
></button>

<div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
  <div class="modal-panel p-6 w-full max-w-xl max-h-[85vh] overflow-y-auto pointer-events-auto">
    <div class="flex items-center justify-between mb-4">
      <div>
        <h2 class="font-display text-xl font-bold text-primary">New Approval Rule</h2>
        <p class="text-sm text-muted mt-0.5">Transactions matching any of these conditions will move to pending-review.</p>
      </div>
      <button
        type="button"
        onclick={onClose}
        class="text-dim hover:text-muted transition-colors"
        aria-label="Close"
      >
        <X size={20} />
      </button>
    </div>

    <div class="space-y-3">
      <div>
        <label for="rule-name" class="stat-label block mb-1">Name <span class="text-danger">*</span></label>
        <input id="rule-name" type="text" class="input-dark" bind:value={form.name} placeholder="e.g. Large withdrawal review" />
      </div>
      <div>
        <label for="rule-description" class="stat-label block mb-1">Description</label>
        <textarea id="rule-description" rows="2" class="input-dark" bind:value={form.description} placeholder="What this rule catches"></textarea>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label for="rule-txType" class="stat-label block mb-1">Transaction Type</label>
          <select id="rule-txType" class="input-dark" bind:value={form.txType}>
            <option value="">Any type</option>
            {#each TX_TYPES as t}
              <option value={t}>{t}</option>
            {/each}
          </select>
        </div>
        <div>
          <label for="rule-minAmount" class="stat-label block mb-1">Min Amount (USD)</label>
          <input id="rule-minAmount" type="text" inputmode="decimal" class="input-dark font-mono" bind:value={form.minAmountUSD} placeholder="e.g. 10000" />
        </div>
        <div>
          <label for="rule-kyc" class="stat-label block mb-1">KYC Below Tier</label>
          <input id="rule-kyc" type="text" inputmode="numeric" class="input-dark font-mono" bind:value={form.kycTierBelow} placeholder="0–3" />
        </div>
        <div>
          <label for="rule-age" class="stat-label block mb-1">Account Age Under (days)</label>
          <input id="rule-age" type="text" inputmode="numeric" class="input-dark font-mono" bind:value={form.newUserDays} placeholder="e.g. 7" />
        </div>
      </div>

      <label class="flex items-center gap-2 text-sm text-primary pt-1">
        <input type="checkbox" class="rounded" bind:checked={form.enabled} />
        Enable immediately
      </label>
    </div>

    <div class="flex gap-3 pt-6">
      <button type="button" class="btn-ghost flex-1" onclick={onClose}>Cancel</button>
      <button type="button" class="btn-gold flex-1" disabled={submitting} onclick={submit}>
        {submitting ? 'Creating…' : 'Create Rule'}
      </button>
    </div>
  </div>
</div>
