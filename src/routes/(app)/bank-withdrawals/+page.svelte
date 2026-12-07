<!-- src/routes/(app)/bank-withdrawals/+page.svelte -->
<script lang="ts">
  import { addToast } from '$lib/stores/toastStore';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import OtpInput from '$lib/components/shared/OtpInput.svelte';
  import WithdrawalHistory from '$lib/components/withdrawals/WithdrawalHistory.svelte';
  import { Building2, Shield, AlertTriangle, ArrowLeft } from 'lucide-svelte';
  import { fly } from 'svelte/transition';
  import { formatIban, normalizeIban, validateIban, maskIban, maskAccountNumber } from '$lib/utils/bankUtils';

  let { data } = $props();

  let step = $state<'form' | 'otp' | 'processing' | 'review'>('form');
  let submitting = $state(false);

  let bankName = $state('');
  let accountName = $state('');
  let iban = $state('');
  let accountNumber = $state('');
  let selectedCurrency = $state(data.fiatWallets[0]?.symbol ?? 'USD');
  let amount = $state('');

  const selectedWallet = $derived(data.fiatWallets.find((w) => w.symbol === selectedCurrency));
  const walletBalance = $derived(parseFloat(selectedWallet?.amount ?? '0'));
  const numericAmount = $derived(parseFloat(amount) || 0);
  const hasFiatBalance = $derived(data.fiatWallets.some((w) => parseFloat(w.amount) > 0));
  const ibanValid = $derived(iban.length > 4 ? validateIban(iban).valid : false);
  const formValid = $derived(
    bankName.trim() && accountName.trim() && iban.trim() && accountNumber.trim() &&
    ibanValid && numericAmount > 0 && numericAmount <= walletBalance
  );

  function formatCurrency(value: number, currency: string): string {
    const symbol = currency === 'EUR' ? '€' : '$';
    return `${symbol}${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async function sendOtp() {
    submitting = true;
    const body = new FormData();
    body.set('amount', amount);
    body.set('currency', selectedCurrency);

    try {
      const response = await fetch('/bank-withdrawals?/sendOtp', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        step = 'otp';
        addToast('Verification code sent to your email', 'info');
      } else {
        const err = result.type === 'failure' ? (result.data as { error?: string })?.error : null;
        addToast(err ?? 'Failed to send verification code', 'error');
      }
    } catch {
      addToast('Network error', 'error');
    } finally {
      submitting = false;
    }
  }

  async function submitWithdrawal(code: string) {
    if (submitting) return;
    submitting = true;
    const body = new FormData();
    body.set('bankName', bankName);
    body.set('accountName', accountName);
    body.set('iban', normalizeIban(iban));
    body.set('accountNumber', accountNumber);
    body.set('currency', selectedCurrency);
    body.set('amount', amount);
    body.set('otp', code);

    try {
      const response = await fetch('/bank-withdrawals?/createWithdrawal', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const resData = result.data as { holdReason?: string } | undefined;
        if (resData?.holdReason === 'compliance') {
          step = 'review';
        } else {
          step = 'processing';
        }
        await invalidateAll();
      } else {
        const err = result.type === 'failure' ? (result.data as { error?: string })?.error : null;
        addToast(err ?? 'Withdrawal failed', 'error');
      }
    } catch {
      addToast('Network error', 'error');
    } finally {
      submitting = false;
    }
  }

  function resetForm() {
    step = 'form';
    bankName = '';
    accountName = '';
    iban = '';
    accountNumber = '';
    amount = '';
    submitting = false;
  }
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Bank Withdrawals</h1>

  {#if step === 'form'}
    <div class="max-w-lg">
      {#if !hasFiatBalance}
        <div class="glass-card p-6 text-center space-y-3">
          <div class="w-14 h-14 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
            <AlertTriangle size={28} class="text-warn" />
          </div>
          <h3 class="font-display text-lg text-primary">No Fiat Balance</h3>
          <p class="text-sm text-muted">
            You need EUR or USD in your wallet to withdraw. Swap your crypto to EUR or USD first, then come back to withdraw.
          </p>
          <a href="/swap" class="btn-gold inline-flex items-center gap-2 text-sm">
            Go to Swap
          </a>
        </div>
      {:else}
        <div class="glass-card p-6 space-y-5">
          <div class="flex items-center gap-3 mb-1">
            <Building2 size={20} class="text-accent" />
            <h2 class="text-lg font-semibold text-primary">Bank Details</h2>
          </div>

          <div class="space-y-4">
            <div>
              <label for="bank-name" class="stat-label block mb-1.5">Bank Name</label>
              <input id="bank-name" type="text" class="input-dark w-full text-sm" bind:value={bankName} />
            </div>
            <div>
              <label for="account-name" class="stat-label block mb-1.5">Account Holder Name</label>
              <input id="account-name" type="text" class="input-dark w-full text-sm" bind:value={accountName} />
            </div>
            <div>
              <label for="iban" class="stat-label block mb-1.5">IBAN</label>
              <input
                id="iban"
                type="text"
                class="input-dark w-full text-sm font-mono uppercase tracking-wider"
                value={formatIban(iban)}
                oninput={(e) => {
                  const input = e.target as HTMLInputElement;
                  iban = normalizeIban(input.value);
                }}
                maxlength="42"
              />
              {#if iban.length > 4}
                {@const check = validateIban(iban)}
                {#if !check.valid}
                  <p class="text-xs text-danger mt-1">{check.error}</p>
                {:else}
                  <p class="text-xs text-success mt-1">Valid format</p>
                {/if}
              {/if}
            </div>
            <div>
              <label for="account-number" class="stat-label block mb-1.5">BIC</label>
              <input id="account-number" type="text" class="input-dark w-full text-sm font-mono" bind:value={accountNumber} />
            </div>
          </div>

          <div class="border-t border-white-6 pt-5">
            <p class="stat-label block mb-1.5">Withdraw From</p>
            <div class="space-y-2">
              {#each data.fiatWallets as wallet}
                {@const balance = parseFloat(wallet.amount)}
                {@const isSelected = selectedCurrency === wallet.symbol}
                <button
                  type="button"
                  class="w-full flex items-center justify-between p-3 rounded-lg border transition-colors {isSelected ? 'border-accent-30 bg-accent-6' : 'border-white-6 bg-white-2 hover:border-white-12'}"
                  onclick={() => selectedCurrency = wallet.symbol}
                  disabled={balance <= 0}
                >
                  <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-accent-10 flex items-center justify-center text-sm font-bold text-accent">
                      {wallet.symbol === 'EUR' ? '€' : '$'}
                    </div>
                    <div class="text-left">
                      <p class="text-sm font-medium text-primary">{wallet.name}</p>
                      <p class="text-xs text-dim">{wallet.symbol}</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="text-sm font-mono {balance > 0 ? 'text-primary' : 'text-dim'}">
                      {formatCurrency(balance, wallet.symbol)}
                    </p>
                    {#if balance <= 0}
                      <p class="text-[0.625rem] text-dim">Empty</p>
                    {/if}
                  </div>
                </button>
              {/each}
            </div>
          </div>

          <div>
            <label for="amount" class="stat-label block mb-1.5">Amount</label>
            <div class="relative">
              <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim font-mono text-sm">
                {selectedCurrency === 'EUR' ? '€' : '$'}
              </span>
              <input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                max={walletBalance}
                class="input-dark search-field-padding w-full text-sm font-mono pl-8"
                bind:value={amount}
              />
            </div>
            <div class="flex justify-between mt-1.5">
              <span class="text-xs text-dim">
                Available: {formatCurrency(walletBalance, selectedCurrency)}
              </span>
              {#if walletBalance > 0}
                <button type="button" class="text-xs text-accent hover:text-accent-light"
                        onclick={() => amount = String(walletBalance)}>
                  Max
                </button>
              {/if}
            </div>
          </div>

          {#if numericAmount > walletBalance}
            <p class="text-sm text-danger">Amount exceeds available balance</p>
          {/if}

          <button
            type="button"
            class="btn-gold w-full py-3 text-sm"
            disabled={!formValid || submitting}
            onclick={sendOtp}
          >
            {submitting ? 'Sending code…' : 'Continue'}
          </button>
        </div>
      {/if}
    </div>

  {:else if step === 'otp'}
    <div class="max-w-lg" in:fly={{ y: 16, duration: 400 }}>
      <div class="glass-card p-6 space-y-5">
        <button type="button" class="flex items-center gap-2 text-sm text-accent hover:text-accent-light"
                onclick={() => step = 'form'}>
          <ArrowLeft size={16} />
          Back
        </button>

        <div class="text-center space-y-3">
          <div class="w-14 h-14 rounded-full bg-accent-10 flex items-center justify-center mx-auto">
            <Shield size={28} class="text-accent" />
          </div>
          <h2 class="text-lg font-semibold text-primary">Verify Withdrawal</h2>
          <p class="text-sm text-muted">
            Enter the 6-digit code sent to your email to confirm the withdrawal of
            <strong class="text-primary">{formatCurrency(numericAmount, selectedCurrency)}</strong>
          </p>
        </div>

        <div class="glass-card-static p-3 space-y-2 text-sm">
          <div class="flex justify-between">
            <span class="text-dim">Bank</span>
            <span class="text-primary">{bankName}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">IBAN</span>
            <span class="text-primary font-mono text-xs">{maskIban(iban)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">Account</span>
            <span class="text-primary font-mono text-xs">{maskAccountNumber(accountNumber)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">Amount</span>
            <span class="text-primary font-mono">{formatCurrency(numericAmount, selectedCurrency)}</span>
          </div>
        </div>

        <OtpInput digits={6} disabled={submitting} onComplete={submitWithdrawal} />

        {#if submitting}
          <p class="text-sm text-muted text-center">Submitting…</p>
        {/if}
      </div>
    </div>

  {:else if step === 'processing'}
    <div class="max-w-lg" in:fly={{ y: 16, duration: 400 }}>
      <div class="glass-card p-8 text-center space-y-4">
        <div class="w-14 h-14 rounded-full bg-success-12 flex items-center justify-center mx-auto">
          <div class="w-6 h-6 border-2 border-success border-t-transparent rounded-full animate-spin"></div>
        </div>
        <h3 class="font-display text-xl text-primary">Withdrawal Processing</h3>
        <p class="text-sm text-muted">
          Your withdrawal has been submitted and is being processed. Funds will be transferred to your bank account within 1-3 business days.
        </p>
        <div class="glass-card-static p-3 text-left space-y-2 text-sm">
          <div class="flex justify-between">
            <span class="text-dim">Amount</span>
            <span class="text-primary font-mono">{formatCurrency(numericAmount, selectedCurrency)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">Bank</span>
            <span class="text-primary">{bankName}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">Status</span>
            <span class="text-success">Processing</span>
          </div>
          <div class="flex justify-between">
            <span class="text-dim">Estimated Arrival</span>
            <span class="text-primary">1-3 business days</span>
          </div>
        </div>
        <button type="button" class="btn-gold-outline text-sm" onclick={resetForm}>
          New Withdrawal
        </button>
      </div>
    </div>

  {:else if step === 'review'}
    <div class="max-w-lg" in:fly={{ y: 16, duration: 400 }}>
      <div class="glass-card p-8 text-center space-y-4">
        <div class="w-14 h-14 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
          <AlertTriangle size={28} class="text-warn" />
        </div>
        <h3 class="font-display text-xl text-primary">Under Review</h3>
        <p class="text-sm text-muted">
          This withdrawal requires additional verification. Our team will review it and you'll be notified once it's processed.
        </p>
        <button type="button" class="btn-gold-outline text-sm" onclick={resetForm}>
          New Withdrawal
        </button>
      </div>
    </div>
  {/if}

  {#if data.withdrawals.length > 0}
    <div class="max-w-lg">
      <WithdrawalHistory withdrawals={data.withdrawals} />
    </div>
  {/if}
</div>
