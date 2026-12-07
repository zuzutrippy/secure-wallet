<!-- src/routes/(app)/buy-crypto/+page.svelte -->
<script lang="ts">
  import { addToast } from '$lib/stores/toastStore';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import { Check, AlertTriangle } from 'lucide-svelte';

  let { data } = $props();

  let selectedSymbol = $state(data.tokens[0]?.symbol ?? 'BTC');
  let amount = $state('');
  let paymentMethod = $state<'card' | 'bank'>('card');
  let step = $state<'form' | 'confirm' | 'processing' | 'success' | 'review'>('form');
  let holdReason = $state<'processing' | 'compliance'>('processing');

  const selectedToken = $derived(data.tokens.find(t => t.symbol === selectedSymbol) ?? data.tokens[0]);
  const numericAmount = $derived(parseFloat(amount) || 0);
  const estimatedCrypto = $derived(
    numericAmount > 0 && selectedToken ? (numericAmount / selectedToken.price).toFixed(8) : '0.00000000'
  );
  const processingFee = $derived((numericAmount * 0.015).toFixed(2));

  async function submitBuy() {
    step = 'processing';
    const body = new FormData();
    body.set('token', selectedSymbol);
    body.set('usdAmount', String(numericAmount));
    body.set('paymentMethod', paymentMethod);
    try {
      const response = await fetch('/buy-crypto?/buyOrder', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const data = result.data as { status?: string; holdReason?: 'processing' | 'compliance' | null } | undefined;
        const status = data?.status ?? 'pending';
        if (status === 'pending-review') {
          holdReason = data?.holdReason === 'compliance' ? 'compliance' : 'processing';
          addToast(holdReason === 'compliance' ? 'Purchase submitted for review' : 'Purchase is processing', 'info');
          step = 'review';
        } else {
          addToast('Purchase completed successfully', 'success');
          step = 'success';
        }
        await invalidateAll();
      } else {
        const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        addToast(data?.error ?? 'Purchase failed', 'error');
        step = 'form';
      }
    } catch {
      addToast('Network error', 'error');
      step = 'form';
    }
  }
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Buy Crypto</h1>

  {#if !data.featureEnabled}
    <div class="max-w-lg mx-auto">
      <div class="glass-card p-8 text-center space-y-4">
        <div class="w-14 h-14 rounded-full bg-surface-modal flex items-center justify-center mx-auto">
          <svg class="w-7 h-7 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m0 0v2m0-2h2m-2 0H10m-4.343-5.657a8 8 0 1112.686 0" />
          </svg>
        </div>
        <h2 class="font-display text-xl text-primary">Feature Unavailable</h2>
        <p class="text-sm text-muted max-w-sm mx-auto">
          Your current account status does not allow you to buy crypto. Please contact support to unlock this feature.
        </p>
        <a href="/support" class="btn-gold inline-block px-6 py-2.5 text-sm font-medium rounded-lg">
          Contact Support
        </a>
      </div>
    </div>

  {:else if !data.userEligible}
    <div class="max-w-lg mx-auto">
      <div class="glass-card p-8 text-center space-y-4">
        <div class="w-14 h-14 rounded-full bg-surface-modal flex items-center justify-center mx-auto">
          <svg class="w-7 h-7 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
        <h2 class="font-display text-xl text-primary">Verification Required</h2>
        <p class="text-sm text-muted max-w-sm mx-auto">
          Complete your identity verification to unlock Buy Crypto. This helps us keep your account secure.
        </p>
        <a href="/kyc" class="btn-gold inline-block px-6 py-2.5 text-sm font-medium rounded-lg">
          Complete Verification
        </a>
      </div>
    </div>

  {:else}
  <div class="max-w-lg mx-auto">
    {#if step === 'form'}
      <div class="glass-card p-6">
        <div class="space-y-5">
          <div>
            <label for="select-crypto" class="stat-label block mb-2">Select Crypto</label>
            <select id="select-crypto" class="input-dark w-full" bind:value={selectedSymbol}>
              {#each data.tokens as token}
                <option value={token.symbol}>{token.name} ({token.symbol})</option>
              {/each}
            </select>
          </div>

          <div>
            <label for="buy-amount" class="stat-label block mb-2">Amount (USD)</label>
            <div class="relative">
              <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted font-mono text-sm">$</span>
              <input
                id="buy-amount"
                type="number"
                class="input-dark currency-field-padding input-mono w-full"
                placeholder="0.00"
                bind:value={amount}
              />
            </div>
            {#if selectedToken}
              <p class="text-xs text-muted mt-2">
                ≈ <span class="font-mono text-primary">{estimatedCrypto}</span> {selectedToken.symbol} at ${selectedToken.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            {/if}
          </div>

          <div>
            <p id="payment-method-label" class="stat-label block mb-2">Payment Method</p>
            <div class="space-y-1.5" role="group" aria-labelledby="payment-method-label">
              {#each (['card', 'bank'] as const) as method}
                <button
                  type="button"
                  class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-left {paymentMethod === method ? 'border-accent-30 bg-accent-4 border-l-2 border-l-accent' : 'border-white-5 hover:border-white-10'}"
                  onclick={() => paymentMethod = method}
                >
                  <span class="w-3 h-3 rounded-full border-2 flex items-center justify-center flex-shrink-0 {paymentMethod === method ? 'border-accent' : 'border-muted-strong'}">
                    {#if paymentMethod === method}
                      <span class="w-1.5 h-1.5 rounded-full bg-accent"></span>
                    {/if}
                  </span>
                  <span class="flex-1 text-sm text-primary">{method === 'card' ? 'Credit / Debit Card' : 'Bank Transfer'}</span>
                </button>
              {/each}
            </div>
          </div>

          <button
            type="button"
            class="btn-gold w-full py-3 text-base"
            disabled={!amount || numericAmount <= 0}
            onclick={() => step = 'confirm'}
          >
            Buy {selectedToken?.symbol ?? ''}
          </button>

          <p class="text-xs text-dim text-center">
            Processing fee: 1.5% &bull; Estimated delivery: Instant
          </p>
        </div>
      </div>

    {:else if step === 'confirm'}
      <div class="glass-card p-6 space-y-5">
        <h3 class="font-display text-xl text-primary text-center">Confirm Purchase</h3>

        <div class="rounded-lg border border-elevated p-4 space-y-3">
          <div class="flex justify-between text-sm">
            <span class="text-muted">Coin</span>
            <span class="font-medium text-primary">{selectedToken?.name} ({selectedToken?.symbol})</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-muted">Amount (USD)</span>
            <span class="font-mono text-primary">${numericAmount.toFixed(2)}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-muted">Payment Method</span>
            <span class="text-primary">{paymentMethod === 'card' ? 'Credit / Debit Card' : 'Bank Transfer'}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-muted">Estimated Receive</span>
            <span class="font-mono text-primary">{estimatedCrypto} {selectedToken?.symbol}</span>
          </div>
          <div class="divider"></div>
          <div class="flex justify-between text-sm">
            <span class="text-muted">Processing Fee (1.5%)</span>
            <span class="font-mono text-primary">${processingFee}</span>
          </div>
        </div>

        <div class="flex gap-3">
          <button type="button" class="btn-ghost flex-1" onclick={() => step = 'form'}>Back</button>
          <button type="button" class="btn-gold flex-1" onclick={submitBuy}>Confirm Purchase</button>
        </div>
      </div>

    {:else if step === 'processing'}
      <div class="glass-card p-8 text-center space-y-5">
        <div class="w-16 h-16 rounded-full bg-accent-10 flex items-center justify-center mx-auto animate-pulse">
          <div class="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin"></div>
        </div>
        <h3 class="font-display text-xl font-bold text-primary">Processing your purchase...</h3>
        <p class="text-sm text-muted">This will only take a moment.</p>
      </div>

    {:else if step === 'success'}
      <div class="glass-card p-8 text-center space-y-5">
        <div class="w-16 h-16 rounded-full bg-success-12 flex items-center justify-center mx-auto">
          <Check size={32} class="text-success" />
        </div>
        <h3 class="font-display text-xl font-bold text-primary">Purchase Complete</h3>
        <div class="font-mono text-sm text-muted">
          <p>{estimatedCrypto} {selectedToken?.symbol}</p>
          <p class="text-xs text-dim mt-1">for ${numericAmount.toFixed(2)} USD</p>
        </div>
        <p class="text-xs text-dim">Funds have been added to your {selectedToken?.symbol} wallet.</p>
        <a href="/dashboard" class="btn-gold-outline inline-block">Return to Dashboard</a>
      </div>

    {:else if step === 'review'}
      {#if holdReason === 'compliance'}
        <div class="glass-card p-8 text-center space-y-5">
          <div class="w-16 h-16 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
            <AlertTriangle size={32} class="text-warn" />
          </div>
          <h3 class="font-display text-xl font-bold text-primary">Under Review</h3>
          <p class="text-sm text-muted max-w-xs mx-auto">
            This purchase requires additional verification. Our team will review it and you'll be notified once it clears.
          </p>
          <a href="/dashboard" class="btn-gold-outline inline-block">Return to Dashboard</a>
        </div>
      {:else}
        <div class="glass-card p-8 text-center space-y-5">
          <div class="w-14 h-14 rounded-full bg-success-12 flex items-center justify-center mx-auto">
            <div class="w-6 h-6 border-2 border-success border-t-transparent rounded-full animate-spin"></div>
          </div>
          <h3 class="font-display text-xl font-bold text-primary">Purchase Processing</h3>
          <p class="text-sm text-muted max-w-xs mx-auto">
            Your purchase is being processed. Coins will appear in your wallet once confirmed.
          </p>
          <a href="/dashboard" class="btn-gold-outline inline-block">Return to Dashboard</a>
        </div>
      {/if}
    {/if}
  </div>
  {/if}
</div>
