<!-- src/lib/components/wallet/SendModal.svelte -->
<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import { Clipboard, BookOpen, AlertTriangle, Check } from 'lucide-svelte';
  import type { WalletToken } from '$lib/types/wallet';
  import type { FeeEstimate } from '$lib/types/providers/gasFees';
  import { addToast } from '$lib/stores/toastStore';
  import { formatTokenAmount, truncateAddress } from '$lib/utils/format';
  import SendConfirmation from '$lib/components/wallet/SendConfirmation.svelte';
  import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter
  } from '$lib/components/ui/dialog/index.js';

  type Tier = 'slow' | 'standard' | 'fast';

  let {
    token,
    open = $bindable(false)
  }: {
    token: WalletToken;
    open: boolean;
  } = $props();

  let step = $state<'form' | 'confirm' | 'processing' | 'success' | 'review'>('form');
  let recipientAddress = $state('');
  let amount = $state('');
  let submitting = $state(false);
  let holdReason = $state<'processing' | 'compliance'>('processing');

  // Fee state
  let fees = $state<FeeEstimate | null>(null);
  let feesLoading = $state(false);
  let selectedTier = $state<Tier>('standard');
  let networkName = $state('');
  let platformFee = $state<{
    percent: number;
    enabled: boolean;
    feeNative: string;
    feeUSD: string;
  } | null>(null);

  $effect(() => {
    if (!open) {
      step = 'form';
      recipientAddress = '';
      amount = '';
      submitting = false;
      fees = null;
      feesLoading = false;
      selectedTier = 'standard';
      networkName = '';
      platformFee = null;
    }
  });

  function estimatedUSD(): string {
    const num = parseFloat(amount) || 0;
    return (num * token.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function setMax() {
    amount = token.amount;
  }

  async function paste() {
    try {
      recipientAddress = await navigator.clipboard.readText();
    } catch { /* clipboard not available */ }
  }

  async function proceedToConfirmation() {
    step = 'confirm';
    feesLoading = true;
    fees = null;
    platformFee = null;

    try {
      const res = await fetch(
        `/api/fees?token=${token.symbol}&type=send&amount=${amount}`
      );
      if (res.ok) {
        const data = await res.json();
        fees = data.network ?? null;
        platformFee = data.platform ?? null;
        networkName = data.network?.network ?? token.name;
      }
    } catch {
      // fees stays null — component shows graceful fallback
    } finally {
      feesLoading = false;
    }
  }

  async function confirmSend() {
    submitting = true;
    step = 'processing';

    const body = new FormData();
    body.set('token', token.symbol);
    body.set('to', recipientAddress);
    body.set('amount', amount);

    const feeNativeStr = fees?.[selectedTier]?.estimatedFeeNative ?? '0';
    const feeRate = parseFloat(feeNativeStr.split(' ')[0]).toString();
    body.set('networkFee', feeRate);

    try {
      const response = await fetch('/wallet?/send', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const data = result.data as { status?: string; holdReason?: 'processing' | 'compliance' | null } | undefined;
        const status = data?.status ?? 'pending';
        if (status === 'pending-review') {
          holdReason = data?.holdReason === 'compliance' ? 'compliance' : 'processing';
          addToast(holdReason === 'compliance' ? 'Transfer submitted for review' : 'Transfer is processing', 'info');
          step = 'review';
        } else {
          addToast('Transaction sent successfully', 'success');
          step = 'success';
        }
        await invalidateAll();
      } else {
        const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        addToast(data?.error ?? 'Failed to send', 'error');
        step = 'confirm';
      }
    } catch {
      addToast('Network error sending transaction', 'error');
      step = 'confirm';
    } finally {
      submitting = false;
    }
  }
</script>

<Dialog bind:open>
  <DialogContent class="modal-content border-0 !bg-surface-modal !max-w-md">
    {#if step === 'form'}
      <DialogHeader>
        <DialogTitle class="font-display text-xl text-primary">Send {token.name}</DialogTitle>
        <DialogDescription class="font-mono text-sm text-muted">
          Balance: {formatTokenAmount(token.amount, token.symbol)} {token.symbol}
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-5">
        <div>
          <label for="send-recipient" class="stat-label block mb-2">Recipient Address</label>
          <input
            id="send-recipient"
            type="text"
            class="input-dark input-mono"
            placeholder="Enter wallet address"
            bind:value={recipientAddress}
          />
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn-ghost text-xs !px-3 !py-1.5" onclick={paste}><Clipboard size={14} /> Paste</button>
            <button type="button" class="btn-ghost text-xs !px-3 !py-1.5"><BookOpen size={14} /> Address Book</button>
          </div>
        </div>

        <div>
          <label for="send-amount" class="stat-label block mb-2">Amount</label>
          <div class="flex gap-2">
            <input
              id="send-amount"
              type="text"
              class="input-dark input-mono text-right flex-1"
              placeholder="0.00"
              bind:value={amount}
            />
            <div class="flex items-center px-3 rounded-xl bg-navy-800/80 border border-white-5 text-sm font-semibold text-primary">
              {token.symbol}
            </div>
          </div>
          <div class="flex items-center justify-between mt-2">
            <span class="text-sm text-muted">≈ ${estimatedUSD()} USD</span>
            <button type="button" class="text-sm text-accent font-semibold hover:text-accent-light transition-colors" onclick={setMax}>MAX</button>
          </div>
        </div>
      </div>

      <DialogFooter class="flex gap-3 pt-2">
        <button type="button" class="btn-ghost flex-1" onclick={() => open = false}>Cancel</button>
        <button type="button" class="btn-gold flex-1" disabled={!recipientAddress || !amount} onclick={proceedToConfirmation}>Continue</button>
      </DialogFooter>

    {:else if step === 'confirm'}
      <DialogHeader>
        <DialogTitle class="font-display text-xl text-primary">Confirm Send</DialogTitle>
        <DialogDescription class="text-sm text-muted">Please verify the details below</DialogDescription>
      </DialogHeader>

      <SendConfirmation
        token={token.symbol}
        {amount}
        amountUSD={`$${estimatedUSD()} USD`}
        fromAddress={token.address}
        toAddress={recipientAddress}
        network={networkName || token.name}
        {fees}
        {feesLoading}
        {selectedTier}
        {platformFee}
        {submitting}
        onSelectTier={(tier) => (selectedTier = tier)}
        onConfirm={confirmSend}
        onCancel={() => (step = 'form')}
      />

    {:else if step === 'processing'}
      <div class="flex flex-col items-center gap-4 py-12">
        <div class="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full"></div>
        <p class="text-primary font-medium">Processing transaction...</p>
        <p class="text-sm text-muted">This may take a moment</p>
      </div>

    {:else if step === 'success'}
      <div class="text-center space-y-5 py-4">
        <div class="w-16 h-16 rounded-full bg-success-12 flex items-center justify-center mx-auto">
          <Check size={32} class="text-success" />
        </div>
        <h3 class="font-display text-xl font-bold text-primary">Transaction Sent</h3>
        <div class="font-mono text-sm text-muted">
          <p>{amount} {token.symbol}</p>
          <p class="text-xs text-dim mt-1">to {truncateAddress(recipientAddress)}</p>
        </div>
        <p class="text-xs text-dim">Estimated confirmation: ~10 minutes</p>
        <DialogFooter>
          <button type="button" class="btn-gold w-full" onclick={() => open = false}>Done</button>
        </DialogFooter>
      </div>

    {:else if step === 'review'}
      {#if holdReason === 'compliance'}
        <div class="text-center space-y-5 py-4">
          <div class="w-16 h-16 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
            <AlertTriangle size={32} class="text-warn" />
          </div>
          <h3 class="font-display text-xl font-bold text-primary">Under Review</h3>
          <p class="text-sm text-muted max-w-xs mx-auto">
            This transfer requires additional verification. Our team will review it and you'll be notified once it clears.
          </p>
          <DialogFooter>
            <button type="button" class="btn-gold w-full" onclick={() => open = false}>Got it</button>
          </DialogFooter>
        </div>
      {:else}
        <div class="text-center space-y-5 py-4">
          <div class="w-14 h-14 rounded-full bg-success-12 flex items-center justify-center mx-auto">
            <div class="w-6 h-6 border-2 border-success border-t-transparent rounded-full animate-spin"></div>
          </div>
          <h3 class="font-display text-xl font-bold text-primary">Transfer Processing</h3>
          <p class="text-sm text-muted max-w-xs mx-auto">
            Your transfer has been submitted and is being processed. You'll receive a notification when it's confirmed.
          </p>
          <DialogFooter>
            <button type="button" class="btn-gold w-full" onclick={() => open = false}>Got it</button>
          </DialogFooter>
        </div>
      {/if}
    {/if}
  </DialogContent>
</Dialog>
