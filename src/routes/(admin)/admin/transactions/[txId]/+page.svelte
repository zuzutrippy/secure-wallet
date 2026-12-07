<!-- src/routes/(admin)/admin/transactions/[txId]/+page.svelte -->
<script lang="ts">
  import { ArrowLeft, Lock, Pencil, AlertTriangle, Clock } from 'lucide-svelte';
  import { enhance } from '$app/forms';
  import { addToast } from '$lib/stores/toastStore';
  import {
    getStatusLabel,
    getStatusColor,
    getAssetClassColor,
    getAssetClassLabel,
    getTypeLabel,
    getTypeColor
  } from '$lib/utils/status';

  const STATUS_OPTIONS = [
    { value: 'pending', label: 'Pending', desc: 'Auto-approved — debit happened, waiting for blockchain' },
    { value: 'pending-review', label: 'Pending Review', desc: 'Held for admin approval — no money moved yet' },
    { value: 'approved', label: 'Approved', desc: 'Admin approved — balance changed, awaiting confirmation' },
    { value: 'confirmed', label: 'Confirmed', desc: 'Blockchain confirmed — transaction is final' },
    { value: 'completed', label: 'Completed', desc: 'Fully settled — no further action needed' },
    { value: 'rejected', label: 'Rejected', desc: 'Admin rejected — funds returned to user' },
    { value: 'flagged', label: 'Flagged', desc: 'Under investigation — requires manual review' },
    { value: 'failed', label: 'Failed', desc: 'Transaction failed — no balance change occurred' }
  ] as const;

  const FLAG_PRESETS = [
    'Suspicious activity',
    'Unusual transaction amount',
    'Address mismatch',
    'Potential fraud detected',
    'AML/KYC compliance review',
    'Manual verification required'
  ];

  const REJECT_PRESETS = [
    'Insufficient documentation',
    'Failed compliance check',
    'Suspicious activity confirmed',
    'User request',
    'Duplicate transaction',
    'Invalid payment details'
  ];

  let { data } = $props();

  const tx = $derived(data.tx);
  const isEditable = $derived(data.isEditable);

  // Grace period — approved transactions can be undone within data.graceMinutes.
  // Note: this won't tick in real time (Svelte reactivity doesn't follow the clock),
  // but the server re-validates the window on submit anyway.
  const graceDeadline = $derived(
    data.approvedAt ? new Date(data.approvedAt).getTime() + data.graceMinutes * 60_000 : 0
  );
  const isWithinGrace = $derived(tx.status === 'approved' && Date.now() < graceDeadline);

  let editing = $state(false);
  let saving = $state(false);
  let showConfirmModal = $state(false);
  let formEl: HTMLFormElement | undefined = $state();

  let form = $state({
    status: data.tx.status,
    flagReason: data.tx.flagReason ?? '',
    rejectedReason: data.tx.rejectedReason ?? ''
  });

  let flagCustom = $state(false);
  let rejectCustom = $state(false);

  function startEditing() {
    editing = true;
  }

  function cancelEditing() {
    editing = false;
    form = {
      status: data.tx.status,
      flagReason: data.tx.flagReason ?? '',
      rejectedReason: data.tx.rejectedReason ?? ''
    };
    flagCustom = false;
    rejectCustom = false;
  }

  function requestSave() {
    showConfirmModal = true;
  }

  function confirmSave() {
    showConfirmModal = false;
    formEl?.requestSubmit();
  }

  function selectFlagPreset(preset: string) {
    form.flagReason = preset;
    flagCustom = false;
  }

  function selectRejectPreset(preset: string) {
    form.rejectedReason = preset;
    rejectCustom = false;
  }

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleString();
  }

  function getAvailableStatuses(current: string) {
    switch (current) {
      case 'pending-review':
        return STATUS_OPTIONS.filter(s => ['approved', 'rejected', 'flagged'].includes(s.value));
      case 'pending':
        return STATUS_OPTIONS.filter(s => ['confirmed', 'failed', 'flagged'].includes(s.value));
      case 'flagged':
        return STATUS_OPTIONS.filter(s => ['approved', 'rejected', 'pending-review'].includes(s.value));
      default:
        return STATUS_OPTIONS;
    }
  }

  const availableStatuses = $derived(getAvailableStatuses(data.tx.status));
</script>

<div class="space-y-6 max-w-3xl mx-auto">
  <!-- Back -->
  <a href="/admin/transactions" class="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors">
    <ArrowLeft size={16} />
    Back to Transactions
  </a>

  <!-- Header -->
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <div class="flex items-center gap-2 flex-wrap">
        <h1 class="font-display text-2xl font-bold text-primary">Transaction Review</h1>
        <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
              style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
          {getAssetClassLabel(tx.token)}
        </span>
        <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
              style="background: {getStatusColor(tx.status)}15; color: {getStatusColor(tx.status)};">
          <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(tx.status)};"></span>
          {getStatusLabel(tx.status, 'admin')}
        </span>
      </div>
      <p class="font-mono text-xs text-dim mt-1">{tx.id}</p>
      <p class="text-sm text-muted mt-0.5">{data.userName} &middot; {formatDate(tx.date)}</p>
    </div>

    {#if isEditable && !editing}
      <button type="button" class="btn-ghost text-sm flex items-center gap-2" onclick={startEditing}>
        <Pencil size={14} />
        Change Status
      </button>
    {/if}
  </div>

  {#if !isEditable}
    <div class="rounded-lg p-3 bg-success-8 border-l-[3px] border-l-success flex items-start gap-2">
      <Lock size={16} class="text-success shrink-0 mt-0.5" />
      <p class="text-sm text-secondary">
        This transaction has been finalized ({getStatusLabel(tx.status, 'admin')}) and cannot be edited.
      </p>
    </div>
  {/if}

  {#if isWithinGrace}
    <div class="rounded-lg p-3 bg-warning-8 border-l-[3px] border-l-warning flex items-start gap-2">
      <Clock size={16} class="text-warning shrink-0 mt-0.5" />
      <div class="flex-1">
        <p class="text-sm text-secondary">
          Recently approved. You can undo this within {data.graceMinutes} minutes of approval.
        </p>
      </div>
      <form method="POST" action="?/undoApproval" use:enhance={() => {
        return async ({ result, update }) => {
          if (result.type === 'success') {
            addToast('Approval undone — transaction returned to review', 'success');
            await update();
          } else if (result.type === 'failure') {
            const err = (result.data as { error?: string } | undefined)?.error;
            addToast(err ?? 'Failed to undo approval', 'error');
          }
        };
      }}>
        <button type="submit" class="btn-ghost text-xs !py-1 !px-2.5 text-warning hover:text-warning flex-shrink-0">
          Undo Approval
        </button>
      </form>
    </div>
  {/if}

  <!-- Transaction Details (read-only) -->
  <div class="glass-card p-5 space-y-4">
    <h3 class="text-sm font-semibold text-dim uppercase tracking-wider">Transaction Details</h3>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
      <div>
        <p class="stat-label mb-0.5">Type</p>
        <div class="flex items-center gap-2">
          <span class="text-sm font-medium px-2.5 py-0.5 rounded-full capitalize"
            style="color: {getTypeColor(tx.type)}; background: {getTypeColor(tx.type)}15;">
            {getTypeLabel(tx.type)}
          </span>
        </div>
      </div>

      <div>
        <p class="stat-label mb-0.5">User</p>
        <p class="text-sm text-primary">{data.userName}</p>
      </div>

      <div>
        <p class="stat-label mb-0.5">Token</p>
        <div class="flex items-center gap-2">
          <span class="text-sm font-medium text-primary">{tx.token}</span>
          <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
                style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
            {getAssetClassLabel(tx.token)}
          </span>
          {#if tx.tokenTo}
            <span class="text-dim">→</span>
            <span class="text-sm font-medium text-primary">{tx.tokenTo}</span>
          {/if}
        </div>
      </div>

      <div>
        <p class="stat-label mb-0.5">Amount</p>
        <p class="text-sm font-mono text-primary">
          {tx.amount} {tx.token}
          {#if tx.amountTo && tx.tokenTo}
            <span class="text-dim"> → </span>{tx.amountTo} {tx.tokenTo}
          {/if}
        </p>
      </div>

      <div>
        <p class="stat-label mb-0.5">USD Value</p>
        <p class="text-sm font-mono text-primary">${Number(tx.amountUSD).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      </div>

      <div>
        <p class="stat-label mb-0.5">Fee</p>
        <p class="text-sm font-mono text-primary">{tx.fee} {tx.token} · ${Number(tx.feeUSD).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      </div>

      {#if tx.fromAddress}
        <div class="sm:col-span-2">
          <p class="stat-label mb-0.5">From</p>
          <p class="text-sm font-mono text-primary break-all">{tx.fromAddress}</p>
        </div>
      {/if}

      {#if tx.toAddress}
        <div class="sm:col-span-2">
          <p class="stat-label mb-0.5">To</p>
          <p class="text-sm font-mono text-primary break-all">{tx.toAddress}</p>
        </div>
      {/if}

      {#if tx.txHash}
        <div class="sm:col-span-2">
          <p class="stat-label mb-0.5">Transaction Hash</p>
          <p class="text-sm font-mono text-primary break-all">{tx.txHash}</p>
        </div>
      {/if}

      {#if tx.block}
        <div>
          <p class="stat-label mb-0.5">Block</p>
          <p class="text-sm font-mono text-primary">{tx.block.toLocaleString()}</p>
        </div>
        <div>
          <p class="stat-label mb-0.5">Confirmations</p>
          <p class="text-sm font-mono text-primary">{tx.confirmations}</p>
        </div>
      {/if}

      <div>
        <p class="stat-label mb-0.5">Date</p>
        <p class="text-sm text-primary">{formatDate(tx.date)}</p>
      </div>

      <div>
        <p class="stat-label mb-0.5">Transaction ID</p>
        <p class="text-xs font-mono text-muted break-all">{tx.id}</p>
      </div>
    </div>

    {#if tx.flagReason}
      <div class="rounded-lg p-3 bg-warning-6 border-l-[3px] border-l-warning">
        <p class="stat-label mb-0.5">Flag Reason</p>
        <p class="text-sm text-warn">{tx.flagReason}</p>
      </div>
    {/if}

    {#if tx.rejectedReason}
      <div class="rounded-lg p-3 bg-danger-5 border-l-[3px] border-l-danger">
        <p class="stat-label mb-0.5">Rejection Reason</p>
        <p class="text-sm text-danger">{tx.rejectedReason}</p>
      </div>
    {/if}
  </div>

  <form
    bind:this={formEl}
    method="POST"
    action="?/updateStatus"
    class="space-y-6"
    use:enhance={() => {
      saving = true;
      return async ({ result, update }) => {
        saving = false;
        editing = false;
        if (result.type === 'redirect') {
          addToast(`Transaction updated`, 'success');
        } else if (result.type === 'failure') {
          const err = (result.data as { error?: string } | undefined)?.error;
          addToast(err ?? 'Update failed', 'error');
          editing = true;
        }
        await update();
      };
    }}
  >
    <!-- Section 4: Status & Decision -->
    <section class="glass-card p-5 space-y-4">
      <h3 class="text-sm font-semibold text-dim uppercase tracking-wider">Status & Decision</h3>
      <div class="space-y-3">
        <!-- Status -->
        <div class="flex items-center justify-between py-2 gap-4">
          <span class="text-sm text-muted">Status</span>
          {#if editing}
            <select name="status" class="input-dark w-48 text-sm" bind:value={form.status}>
              {#each availableStatuses as opt}
                <option value={opt.value}>{opt.label}</option>
              {/each}
            </select>
          {:else}
            <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                  style="background: {getStatusColor(tx.status)}15; color: {getStatusColor(tx.status)};">
              <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(tx.status)};"></span>
              {getStatusLabel(tx.status, 'admin')}
            </span>
          {/if}
        </div>

        <!-- Flag Reason -->
        {#if editing || tx.flagReason}
          <div class="border-t border-white-4"></div>
          <div class="py-2">
            <span class="text-sm text-muted block mb-2">Flag Reason</span>
            {#if editing}
              {#if flagCustom}
                <div class="space-y-2">
                  <textarea name="flagReason" rows="2" class="input-dark w-full text-sm" bind:value={form.flagReason}></textarea>
                  <button type="button" class="text-xs text-accent hover:text-accent-light" onclick={() => flagCustom = false}>
                    ← Use preset
                  </button>
                </div>
              {:else}
                <div class="flex flex-wrap gap-2">
                  {#each FLAG_PRESETS as preset}
                    <button type="button"
                            class="text-xs px-3 py-1.5 rounded-full transition-colors {form.flagReason === preset ? 'bg-warning-20 text-warn border border-warning-30' : 'bg-white-4 text-muted border border-white-6 hover:border-white-12'}"
                            onclick={() => selectFlagPreset(preset)}>
                      {preset}
                    </button>
                  {/each}
                  <button type="button"
                          class="text-xs px-3 py-1.5 rounded-full bg-white-4 text-accent border border-white-6 hover:border-accent-20"
                          onclick={() => flagCustom = true}>
                    Other…
                  </button>
                </div>
                <input type="hidden" name="flagReason" value={form.flagReason} />
              {/if}
            {:else}
              <p class="text-sm text-primary">{tx.flagReason}</p>
            {/if}
          </div>
        {:else}
          <input type="hidden" name="flagReason" value="" />
        {/if}

        <!-- Rejected Reason -->
        {#if editing || tx.rejectedReason}
          <div class="border-t border-white-4"></div>
          <div class="py-2">
            <span class="text-sm text-muted block mb-2">Rejected Reason</span>
            {#if editing}
              {#if rejectCustom}
                <div class="space-y-2">
                  <textarea name="rejectedReason" rows="2" class="input-dark w-full text-sm" bind:value={form.rejectedReason}></textarea>
                  <button type="button" class="text-xs text-accent hover:text-accent-light" onclick={() => rejectCustom = false}>
                    ← Use preset
                  </button>
                </div>
              {:else}
                <div class="flex flex-wrap gap-2">
                  {#each REJECT_PRESETS as preset}
                    <button type="button"
                            class="text-xs px-3 py-1.5 rounded-full transition-colors {form.rejectedReason === preset ? 'bg-danger-20 text-danger border border-danger-30' : 'bg-white-4 text-muted border border-white-6 hover:border-white-12'}"
                            onclick={() => selectRejectPreset(preset)}>
                      {preset}
                    </button>
                  {/each}
                  <button type="button"
                          class="text-xs px-3 py-1.5 rounded-full bg-white-4 text-accent border border-white-6 hover:border-accent-20"
                          onclick={() => rejectCustom = true}>
                    Other…
                  </button>
                </div>
                <input type="hidden" name="rejectedReason" value={form.rejectedReason} />
              {/if}
            {:else}
              <p class="text-sm text-primary">{tx.rejectedReason}</p>
            {/if}
          </div>
        {:else}
          <input type="hidden" name="rejectedReason" value="" />
        {/if}

        <!-- Approval info (read-only) -->
        {#if tx.approvedBy}
          <div class="border-t border-white-4"></div>
          <div class="flex items-center justify-between py-2 gap-4">
            <span class="text-sm text-muted">Approved By</span>
            <span class="text-xs text-primary font-mono">{tx.approvedBy}</span>
          </div>
          {#if tx.approvedAt}
            <div class="flex items-center justify-between py-2 gap-4">
              <span class="text-sm text-muted">Approved At</span>
              <span class="text-sm text-primary">{formatDate(tx.approvedAt)}</span>
            </div>
          {/if}
        {/if}

        <!-- Timestamps (always visible) -->
        <div class="border-t border-white-4"></div>
        <div class="flex items-center justify-between py-2 gap-4">
          <span class="text-sm text-muted">Created</span>
          <span class="text-sm text-primary">{formatDate(tx.createdAt)}</span>
        </div>
      </div>
    </section>

    <!-- Action Buttons -->
    {#if editing}
      <div class="flex justify-end gap-3">
        <button type="button" class="btn-ghost text-sm" onclick={cancelEditing}>
          Cancel
        </button>
        <button type="button" class="btn-gold text-sm" disabled={saving} onclick={requestSave}>
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    {/if}
  </form>
</div>

<!-- Confirmation Modal -->
{#if showConfirmModal}
  <button
    type="button"
    class="fixed inset-0 z-40 bg-black-60"
    onclick={() => showConfirmModal = false}
    tabindex="-1"
    aria-label="Close"
  ></button>
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
    <div class="modal-panel p-6 w-full max-w-sm pointer-events-auto text-center space-y-4">
      <div class="w-12 h-12 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
        <AlertTriangle size={24} class="text-warn" />
      </div>
      <h3 class="font-display text-lg text-primary">Confirm Changes</h3>
      <p class="text-sm text-muted">
        This action may trigger balance changes and cannot be undone. Are you sure you want to save?
      </p>
      <div class="flex gap-3 pt-2">
        <button type="button" class="btn-ghost flex-1 py-2.5 text-sm" onclick={() => showConfirmModal = false}>
          Cancel
        </button>
        <button type="button" class="btn-gold flex-1 py-2.5 text-sm" onclick={confirmSave}>
          Confirm Save
        </button>
      </div>
    </div>
  </div>
{/if}
