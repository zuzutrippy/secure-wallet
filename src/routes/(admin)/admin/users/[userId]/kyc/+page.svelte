<!-- src/routes/(admin)/admin/users/[userId]/kyc/+page.svelte -->
<script lang="ts">
  import { ArrowLeft, CheckCircle2, XCircle, Clock } from 'lucide-svelte';
  import { enhance } from '$app/forms';
  import { addToast } from '$lib/stores/toastStore';
  import { getStatusColor, getStatusLabel, getKYCTierLabel, getDocStatusColor, getDocStatusLabel } from '$lib/utils/status';

  type DocStatus = 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';
  type DocKey = 'idFront' | 'idBack' | 'selfie' | 'proofOfAddress' | 'bankStatement';
  type DocKeyKey = 'idFrontKey' | 'idBackKey' | 'selfieKey' | 'proofOfAddressKey' | 'bankStatementKey';

  const DOCUMENT_FIELDS: Array<{ column: 'docIdFront' | 'docIdBack' | 'docSelfie' | 'docProofOfAddress' | 'docBankStatement'; key: DocKey; keyField: DocKeyKey; label: string }> = [
    { column: 'docIdFront', key: 'idFront', keyField: 'idFrontKey', label: 'Government ID (Front)' },
    { column: 'docIdBack', key: 'idBack', keyField: 'idBackKey', label: 'Government ID (Back)' },
    { column: 'docSelfie', key: 'selfie', keyField: 'selfieKey', label: 'Selfie Verification' },
    { column: 'docProofOfAddress', key: 'proofOfAddress', keyField: 'proofOfAddressKey', label: 'Proof of Address' },
    { column: 'docBankStatement', key: 'bankStatement', keyField: 'bankStatementKey', label: 'Bank Statement' }
  ];

  const DOC_STATUS_OPTIONS: DocStatus[] = ['not-uploaded', 'uploaded', 'verified', 'rejected'];

  let { data } = $props();

  let approvingTier = $state('2');
  let rejectionReason = $state('');
  let approving = $state(false);
  let rejecting = $state(false);

  const isPending = $derived(data.kyc?.status === 'pending' || data.kyc?.status === 'not-started');
  const isVerified = $derived(data.kyc?.status === 'verified');
  const isRejected = $derived(data.kyc?.status === 'rejected');

  function formatDate(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }

</script>

<div class="space-y-6">
  <div class="flex items-center justify-between gap-3 flex-wrap">
    <a href="/admin/users" class="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors">
      <ArrowLeft size={16} />
      Back to Users
    </a>

    {#if data.kyc && isPending}
      <div class="flex items-center gap-2">
        <form
          method="POST"
          action="?/approveKyc"
          use:enhance={() => {
            approving = true;
            return async ({ result, update }) => {
              approving = false;
              if (result.type === 'success') {
                addToast(`KYC approved for ${data.userName}`, 'success');
              } else if (result.type === 'failure') {
                const err = (result.data as { error?: string } | undefined)?.error;
                addToast(err ?? 'Failed to approve KYC', 'error');
              }
              await update();
            };
          }}
          class="flex items-center gap-2"
        >
          <input type="hidden" name="tier" value={approvingTier} />
          <button type="submit" class="btn-gold-outline text-xs inline-flex items-center gap-1.5" disabled={approving}>
            <CheckCircle2 size={14} />
            {approving ? 'Approving…' : 'Quick Approve'}
          </button>
        </form>
      </div>
    {/if}
  </div>

  <div>
    <h1 class="font-display text-2xl font-bold text-primary">KYC Review — {data.userName}</h1>
    {#if data.kyc}
      <div class="flex flex-wrap items-center gap-3 mt-2 text-sm">
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full" style="background: {getStatusColor(data.kyc.status)}15;">
          <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(data.kyc.status)};"></span>
          <span class="font-medium" style="color: {getStatusColor(data.kyc.status)};">{getStatusLabel(data.kyc.status)}</span>
        </span>
        <span class="text-muted">·</span>
        <span class="text-primary">Tier {data.kyc.currentTier} · {getKYCTierLabel(data.kyc.currentTier)}</span>
        {#if data.kyc.submittedAt}
          <span class="text-muted">·</span>
          <span class="text-muted">Submitted {formatDate(data.kyc.submittedAt)}</span>
        {/if}
      </div>
    {:else}
      <p class="text-sm text-muted mt-2">No KYC record for this user.</p>
    {/if}
  </div>

  {#if data.kyc}
    <!-- Personal Information -->
    <section class="glass-card-static p-6 space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-base font-semibold text-primary">Personal Information</h2>
        {#if data.kyc.personalInfoCompleted}
          <span class="inline-flex items-center gap-1.5 text-xs text-success">
            <CheckCircle2 size={14} />
            Completed
          </span>
        {:else}
          <span class="inline-flex items-center gap-1.5 text-xs text-muted">
            <Clock size={14} />
            Not submitted
          </span>
        {/if}
      </div>

      {#if data.kyc.personalInfoCompleted}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <p class="stat-label mb-1">Full Name</p>
            <p class="text-sm text-primary">{data.kyc.fullName ?? '—'}</p>
          </div>
          <div>
            <p class="stat-label mb-1">Date of Birth</p>
            <p class="text-sm text-primary">{data.kyc.dateOfBirth ?? '—'}</p>
          </div>
          <div>
            <p class="stat-label mb-1">Nationality</p>
            <p class="text-sm text-primary">{data.kyc.nationality ?? '—'}</p>
          </div>
          <div class="sm:col-span-2">
            <p class="stat-label mb-1">Address</p>
            <p class="text-sm text-primary whitespace-pre-line">{data.kyc.address ?? '—'}</p>
          </div>
        </div>
      {:else}
        <p class="text-sm text-muted">Personal information has not been submitted yet.</p>
      {/if}
    </section>

    <!-- Documents -->
    <section class="glass-card-static p-6 space-y-4">
      <h2 class="text-base font-semibold text-primary">Documents</h2>

      <div class="space-y-1">
        {#each DOCUMENT_FIELDS as doc (doc.column)}
          {@const status = data.kyc.documents[doc.key] as DocStatus}
          {@const fileKey = data.kyc.documents[doc.keyField] as string | null}
          <div class="grid grid-cols-[1fr_auto_200px] items-center gap-4 py-3 border-b border-white-4 last:border-b-0">
            <div class="min-w-0">
              <p class="text-sm text-primary">{doc.label}</p>
              {#if fileKey}
                <a href="/api/documents/{fileKey}" target="_blank" class="text-xs text-accent hover:text-accent-dark mt-0.5 inline-block">
                  View Document ↗
                </a>
              {/if}
            </div>

            <span class="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap" style="background: {getDocStatusColor(status)}15; color: {getDocStatusColor(status)};">
              <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background: {getDocStatusColor(status)};"></span>
              {getDocStatusLabel(status)}
            </span>

            <form
              method="POST"
              action="?/updateDocumentStatus"
              use:enhance={() => {
                return async ({ result, update }) => {
                  if (result.type === 'success') {
                    addToast(`${doc.label} updated`, 'success');
                  } else if (result.type === 'failure') {
                    const err = (result.data as { error?: string } | undefined)?.error;
                    addToast(err ?? 'Failed to update document', 'error');
                  }
                  await update();
                };
              }}
            >
              <input type="hidden" name="document" value={doc.column} />
              <select
                name="status"
                class="input-dark text-sm w-[200px]"
                onchange={(e) => (e.currentTarget.form as HTMLFormElement).requestSubmit()}
              >
                {#each DOC_STATUS_OPTIONS as opt}
                  <option value={opt} selected={opt === status}>{getDocStatusLabel(opt)}</option>
                {/each}
              </select>
            </form>
          </div>
        {/each}
      </div>
    </section>

    {#if data.kyc.paymentBankName}
      <section class="glass-card-static p-6 space-y-3">
        <h2 class="text-base font-semibold text-primary">Payment Method (Tier 3)</h2>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p class="stat-label mb-1">Bank Name</p>
            <p class="text-sm text-primary">{data.kyc.paymentBankName}</p>
          </div>
          <div>
            <p class="stat-label mb-1">Card Holder</p>
            <p class="text-sm text-primary">{data.kyc.paymentCardHolder ?? '—'}</p>
          </div>
          <div>
            <p class="stat-label mb-1">Card / Account Number</p>
            <p class="text-sm text-primary font-mono break-all">{data.kyc.paymentCardNumber ?? '—'}</p>
          </div>
        </div>
      </section>
    {/if}

    <!-- Admin Actions -->
    <section class="glass-card-static p-6 space-y-4">
      <h2 class="text-base font-semibold text-primary">Admin Actions</h2>

      {#if isVerified}
        <div class="rounded-lg p-3 bg-success-8 border-l-[3px] border-l-success flex items-start gap-2">
          <CheckCircle2 size={16} class="text-success shrink-0 mt-0.5" />
          <p class="text-sm text-secondary">
            This user's KYC has been verified at Tier {data.kyc.currentTier}.
          </p>
        </div>
      {:else if isRejected}
        <div class="rounded-lg p-3 bg-danger-5 border-l-[3px] border-l-danger flex items-start gap-2">
          <XCircle size={16} class="text-danger shrink-0 mt-0.5" />
          <p class="text-sm text-secondary">
            This user's KYC was rejected. You can re-review and approve below if appropriate.
          </p>
        </div>
      {/if}

      <!-- Approve form -->
      <form
        method="POST"
        action="?/approveKyc"
        use:enhance={() => {
          approving = true;
          return async ({ result, update }) => {
            approving = false;
            if (result.type === 'success') {
              addToast(`KYC approved at Tier ${approvingTier}`, 'success');
            } else if (result.type === 'failure') {
              const err = (result.data as { error?: string } | undefined)?.error;
              addToast(err ?? 'Failed to approve KYC', 'error');
            }
            await update();
          };
        }}
        class="flex items-center gap-3 flex-wrap"
      >
        <label for="approve-tier" class="stat-label">Approve to Tier</label>
        <select id="approve-tier" name="tier" class="input-dark text-sm w-auto" bind:value={approvingTier}>
          {#each data.tiers as t (t.tier)}
            {#if t.tier > 0}
              <option value={t.tier}>Tier {t.tier} — {t.name}</option>
            {/if}
          {/each}
        </select>
        <button type="submit" class="btn-gold text-sm" disabled={approving}>
          {approving ? 'Approving…' : 'Approve KYC'}
        </button>
      </form>

      <!-- Reject form -->
      <form
        method="POST"
        action="?/rejectKyc"
        use:enhance={({ cancel }) => {
          if (!rejectionReason.trim()) {
            addToast('Provide a rejection reason', 'error');
            cancel();
            return;
          }
          rejecting = true;
          return async ({ result, update }) => {
            rejecting = false;
            if (result.type === 'success') {
              addToast('KYC rejected', 'info');
              rejectionReason = '';
            } else if (result.type === 'failure') {
              const err = (result.data as { error?: string } | undefined)?.error;
              addToast(err ?? 'Failed to reject KYC', 'error');
            }
            await update();
          };
        }}
        class="space-y-2"
      >
        <label for="reject-reason" class="stat-label block">Reject with reason</label>
        <textarea
          id="reject-reason"
          name="reason"
          rows="2"
          class="input-dark"
          placeholder="Explain why KYC is being rejected…"
          bind:value={rejectionReason}
        ></textarea>
        <div class="flex justify-end">
          <button type="submit" class="btn-ghost text-sm text-danger" disabled={rejecting || !rejectionReason.trim()}>
            {rejecting ? 'Rejecting…' : 'Reject KYC'}
          </button>
        </div>
      </form>
    </section>

    <!-- Timeline -->
    <section class="glass-card-static p-6 space-y-4">
      <h2 class="text-base font-semibold text-primary">Timeline</h2>
      <div class="space-y-2 text-sm">
        <div class="flex justify-between">
          <span class="text-muted">Created</span>
          <span class="text-primary">{formatDate(data.kyc.createdAt)}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-muted">Submitted</span>
          <span class="text-primary">{formatDate(data.kyc.submittedAt)}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-muted">Verified</span>
          <span class="text-primary">{formatDate(data.kyc.verifiedAt)}</span>
        </div>
      </div>
    </section>
  {/if}
</div>
