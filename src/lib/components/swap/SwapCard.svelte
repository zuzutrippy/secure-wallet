<!-- src/lib/components/swap/SwapCard.svelte -->
<script lang="ts">
  import { addToast } from '$lib/stores/toastStore';
  import { formatTokenAmount } from '$lib/utils/format';
  import { ArrowDownUp, Settings, AlertTriangle, Check, Lock } from 'lucide-svelte';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import TokenSelector, { type SwapToken } from './TokenSelector.svelte';

  let {
    tokens,
    preselectedFrom = null
  }: {
    tokens: SwapToken[];
    preselectedFrom?: string | null;
  } = $props();

  const initialFrom =
    (preselectedFrom ? tokens.find((t) => t.symbol === preselectedFrom) : null) ??
    tokens.find((t) => t.symbol === 'BTC') ??
    tokens[0];

  // Pick a different token for "to" — avoid same as "from"
  const initialTo =
    tokens.find((t) => t.symbol !== initialFrom.symbol && t.symbol === 'ETH') ??
    tokens.find((t) => t.symbol !== initialFrom.symbol) ??
    tokens[0];

  let fromToken = $state<SwapToken>(initialFrom);
  let toToken = $state<SwapToken>(initialTo);
  let fromAmount = $state('');
  let step = $state<'form' | 'confirm' | 'success' | 'review'>('form');
  let rotated = $state(false);
  let submitting = $state(false);
  let holdReason = $state<'processing' | 'compliance'>('processing');

  const rate = $derived(fromToken.price / toToken.price);
  const toAmountStr = $derived(((parseFloat(fromAmount) || 0) * rate).toFixed(8));
  const fromUSDNum = $derived((parseFloat(fromAmount) || 0) * fromToken.price);
  const fromUSDStr = $derived(fromUSDNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  function swapDirection() {
    const tmp = fromToken;
    fromToken = toToken;
    toToken = tmp;
    fromAmount = '';
    rotated = !rotated;
  }

  async function confirmSwap() {
    submitting = true;
    const body = new FormData();
    body.set('fromToken', fromToken.symbol);
    body.set('toToken', toToken.symbol);
    body.set('fromAmount', fromAmount);

    try {
      const response = await fetch('/swap?/executeSwap', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const data = result.data as { status?: string; holdReason?: 'processing' | 'compliance' | null } | undefined;
        const status = data?.status ?? 'pending';
        if (status === 'pending-review') {
          holdReason = data?.holdReason === 'compliance' ? 'compliance' : 'processing';
          addToast(holdReason === 'compliance' ? 'Swap submitted for review' : 'Swap is processing', 'info');
          step = 'review';
        } else {
          addToast('Swap completed successfully', 'success');
          step = 'success';
        }
        await invalidateAll();
      } else {
        const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        addToast(data?.error ?? 'Swap failed', 'error');
        step = 'form';
      }
    } catch {
      addToast('Network error', 'error');
      step = 'form';
    } finally {
      submitting = false;
    }
  }
</script>

<div class="swap-container">
  {#if step === 'form'}
    <div>
      <p class="stat-label mb-2">You Pay</p>
      <div class="swap-field">
        <div class="flex items-center justify-between gap-3">
          <TokenSelector {tokens} bind:selected={fromToken} exclude={toToken} />
          <input
            type="text"
            class="bg-transparent text-right text-xl font-mono text-primary outline-none flex-1 min-w-0 placeholder:text-faint"
            placeholder="0.00"
            bind:value={fromAmount}
          />
        </div>
        <div class="flex items-center justify-between mt-2 text-xs text-dim">
          <span>
            Balance: {formatTokenAmount(String(fromToken.available), fromToken.symbol)}
            {#if fromToken.held > 0}
              <span class="ml-1 inline-flex items-center gap-1 text-warn">
                <Lock size={10} />
                {formatTokenAmount(String(fromToken.held), fromToken.symbol)} held
              </span>
            {/if}
          </span>
          <span>≈ ${fromUSDStr}</span>
        </div>
      </div>
    </div>

    <div class="flex justify-center -my-3 relative z-10">
      <button
        type="button"
        class="swap-direction-btn"
        style="transform: rotate({rotated ? '180deg' : '0deg'})"
        onclick={swapDirection}
        aria-label="Swap direction"
      >
        <ArrowDownUp size={16} />
      </button>
    </div>

    <div>
      <p class="stat-label mb-2">You Receive</p>
      <div class="swap-field">
        <div class="flex items-center justify-between gap-3">
          <TokenSelector {tokens} bind:selected={toToken} exclude={fromToken} />
          <p class="text-xl font-mono text-primary text-right flex-1">
            {parseFloat(fromAmount) > 0 ? toAmountStr : '0.00'}
          </p>
        </div>
        <div class="flex items-center justify-between mt-2 text-xs text-dim">
          <span>Balance: {formatTokenAmount(toToken.amount, toToken.symbol)}</span>
          <span>≈ ${fromUSDStr}</span>
        </div>
      </div>
    </div>

    <div class="mt-4 space-y-1.5 text-[0.8125rem] text-muted">
      <div class="flex justify-between">
        <span>Rate</span>
        <span>1 {fromToken.symbol} = {rate.toFixed(rate >= 1 ? 2 : 6)} {toToken.symbol}</span>
      </div>
      <div class="flex justify-between">
        <span>Price Impact</span>
        <span class="change-positive">{'< 0.1%'}</span>
      </div>
      <div class="flex justify-between">
        <span class="flex items-center gap-1">Slippage Tolerance <Settings size={12} class="text-dim" /></span>
        <span>0.5%</span>
      </div>
      <div class="flex justify-between">
        <span>Estimated Fee</span>
        <span>$2.40</span>
      </div>
    </div>

    <button
      type="button"
      class="btn-gold w-full mt-6"
      disabled={!fromAmount || parseFloat(fromAmount) <= 0}
      onclick={() => { step = 'confirm'; addToast('Transaction ready for review', 'info'); }}
    >
      Review Swap
    </button>

  {:else if step === 'confirm'}
    <div class="glass-card p-6 space-y-5">
      <h3 class="font-display text-xl text-primary text-center">Confirm Swap</h3>

      <div class="text-center py-4">
        <p class="font-mono text-lg text-primary">
          {fromAmount || '0'} {fromToken.symbol}
        </p>
        <p class="text-dim my-2">→</p>
        <p class="font-mono text-lg text-primary">
          {toAmountStr} {toToken.symbol}
        </p>
      </div>

      <div class="rounded-lg border border-elevated p-3 space-y-2 text-sm">
        <div class="flex justify-between">
          <span class="text-muted">Rate</span>
          <span class="font-mono text-primary">1 {fromToken.symbol} = {rate.toFixed(rate >= 1 ? 2 : 6)} {toToken.symbol}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-muted">Fee</span>
          <span class="font-mono text-primary">$2.40</span>
        </div>
      </div>

      <div class="rounded-lg p-3 bg-warning-5 border-l-[3px] border-l-warning">
        <div class="flex items-start gap-2">
          <AlertTriangle size={16} class="text-warn flex-shrink-0 mt-0.5" />
          <p class="text-sm text-secondary">This action cannot be reversed once confirmed.</p>
        </div>
      </div>

      <div class="flex gap-3">
        <button type="button" class="btn-ghost flex-1" disabled={submitting} onclick={() => step = 'form'}>Cancel</button>
        <button type="button" class="btn-gold flex-1" disabled={submitting} onclick={confirmSwap}>
          {submitting ? 'Swapping…' : 'Confirm Swap'}
        </button>
      </div>
    </div>

  {:else if step === 'success'}
    <div class="glass-card p-8 text-center space-y-5">
      <div class="w-16 h-16 rounded-full bg-success-12 flex items-center justify-center mx-auto">
        <Check size={32} class="text-success" />
      </div>
      <h3 class="font-display text-xl font-bold text-primary">Swap Completed</h3>
      <div class="font-mono text-sm text-muted">
        <p>{fromAmount} {fromToken.symbol} → {toAmountStr} {toToken.symbol}</p>
      </div>
      <p class="text-xs text-dim">Transaction will appear in your history shortly.</p>
      <button type="button" class="btn-gold-outline" onclick={() => { step = 'form'; fromAmount = ''; }}>
        New Swap
      </button>
    </div>

  {:else if step === 'review'}
    {#if holdReason === 'compliance'}
      <div class="glass-card p-8 text-center space-y-5">
        <div class="w-16 h-16 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
          <AlertTriangle size={32} class="text-warn" />
        </div>
        <h3 class="font-display text-xl font-bold text-primary">Under Review</h3>
        <p class="text-sm text-muted max-w-xs mx-auto">
          This swap requires additional verification. Our team will review it and you'll be notified once it's processed.
        </p>
        <button type="button" class="btn-gold-outline" onclick={() => { step = 'form'; fromAmount = ''; }}>
          New Swap
        </button>
      </div>
    {:else}
      <div class="glass-card p-8 text-center space-y-5">
        <div class="w-14 h-14 rounded-full bg-success-12 flex items-center justify-center mx-auto">
          <div class="w-6 h-6 border-2 border-success border-t-transparent rounded-full animate-spin"></div>
        </div>
        <h3 class="font-display text-xl font-bold text-primary">Swap Processing</h3>
        <p class="text-sm text-muted max-w-xs mx-auto">
          Your swap has been submitted and is being processed. You'll receive a notification when your funds are available.
        </p>
        <div class="rounded-lg border border-elevated p-3 text-left space-y-2 text-sm max-w-xs mx-auto">
          <div class="flex justify-between">
            <span class="text-dim">Status</span>
            <span class="text-success">Processing</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">Estimated Time</span>
            <span class="text-primary">1-24 hours</span>
          </div>
        </div>
        <button type="button" class="btn-gold-outline" onclick={() => { step = 'form'; fromAmount = ''; }}>
          New Swap
        </button>
      </div>
    {/if}
  {/if}
</div>
