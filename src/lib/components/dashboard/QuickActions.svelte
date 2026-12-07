<!-- src/lib/components/dashboard/QuickActions.svelte -->
<script lang="ts">
  import { Send, QrCode, Repeat, CreditCard, Building2, ShieldCheck, CircleQuestionMark, ArrowLeftRight } from 'lucide-svelte';

  const actions = [
    { label: 'Send', icon: Send, href: '/wallet' },
    { label: 'Receive', icon: QrCode, href: '/wallet' },
    { label: 'Swap', icon: Repeat, href: '/swap' },
    { label: 'Buy Crypto', icon: CreditCard, href: '/buy-crypto' },
    { label: 'Bank Withdrawal', icon: Building2, href: '/bank-withdrawals' },
    { label: 'KYC', icon: ShieldCheck, href: '/kyc' },
    { label: 'Support', icon: CircleQuestionMark, href: '/support' },
    { label: 'Transactions', icon: ArrowLeftRight, href: '/transactions' }
  ];
</script>

<div class="glass-card p-4 sm:p-5 h-full flex flex-col justify-center">
  <div class="grid grid-cols-4 gap-2 sm:gap-3">
    {#each actions as action}
      <a href={action.href} class="quick-action p-2! sm:p-3!">
        <div class="quick-action-icon w-9! h-9! sm:w-10! sm:h-10!">
          <action.icon size={18} />
        </div>
        <span class="text-[0.625rem] sm:text-xs font-medium text-center leading-tight px-1">{action.label}</span>
      </a>
    {/each}
  </div>
</div>
