<!-- src/lib/components/withdrawals/WithdrawalHistory.svelte -->
<script lang="ts">
  import { formatRelativeTime } from '$lib/utils/format';
  import { maskIban, maskAccountNumber } from '$lib/utils/bankUtils';

  interface Withdrawal {
    id: string;
    bankName: string;
    accountName: string;
    iban: string;
    accountNumber: string;
    amount: string;
    currency: string;
    status: string;
    createdAt: string;
  }

  let { withdrawals }: { withdrawals: Withdrawal[] } = $props();

  function formatAmount(amount: string, currency: string): string {
    const symbol = currency === 'EUR' ? '€' : '$';
    const num = parseFloat(amount);
    return `${symbol}${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function statusLabel(s: string): string {
    if (s === 'approved') return 'Completed';
    if (s === 'pending') return 'Processing';
    if (s === 'rejected') return 'Rejected';
    return s;
  }

  function statusClass(s: string): string {
    if (s === 'approved') return 'change-positive';
    if (s === 'pending') return 'text-accent';
    return 'change-negative';
  }

  function statusDotClass(s: string): string {
    if (s === 'approved') return 'status-confirmed';
    if (s === 'pending') return 'status-pending';
    return 'status-failed';
  }
</script>

<div class="glass-card p-6">
  <h3 class="text-base font-semibold text-primary mb-4">Withdrawal History</h3>

  <div>
    {#each withdrawals as wd, i}
      <div class="py-3 {i < withdrawals.length - 1 ? 'border-b border-white-3' : ''} space-y-2">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-2.5 min-w-0">
            <span class="status-dot {statusDotClass(wd.status)} mt-1.5 flex-shrink-0"></span>
            <div class="min-w-0">
              <p class="text-sm font-semibold font-mono text-primary">
                {formatAmount(wd.amount, wd.currency)} {wd.currency}
              </p>
              {#if wd.bankName}
                <p class="text-xs text-dim mt-0.5 truncate">{wd.bankName}</p>
              {/if}
            </div>
          </div>
          <div class="text-right flex-shrink-0">
            <p class="text-sm font-medium {statusClass(wd.status)}">
              {statusLabel(wd.status)}
            </p>
            <p class="text-xs text-dim mt-0.5">{formatRelativeTime(wd.createdAt)}</p>
          </div>
        </div>
        {#if wd.iban || wd.accountNumber}
          <div class="ml-5 space-y-1">
            {#if wd.iban}
              <div class="flex justify-between text-sm">
                <span class="text-dim">IBAN</span>
                <span class="text-primary font-mono text-xs">{maskIban(wd.iban)}</span>
              </div>
            {/if}
            {#if wd.accountNumber}
              <div class="flex justify-between text-sm">
                <span class="text-dim">Account</span>
                <span class="text-primary font-mono text-xs">{maskAccountNumber(wd.accountNumber)}</span>
              </div>
            {/if}
          </div>
        {/if}
      </div>
    {/each}

    {#if withdrawals.length === 0}
      <p class="text-sm text-dim text-center py-4">No withdrawal history</p>
    {/if}
  </div>
</div>
