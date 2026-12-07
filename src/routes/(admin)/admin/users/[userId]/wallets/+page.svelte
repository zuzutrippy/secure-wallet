<!-- src/routes/(admin)/admin/users/[userId]/wallets/+page.svelte -->
<script lang="ts">
  import { ArrowLeft, Wallet, Lock } from 'lucide-svelte';

  let { data } = $props();

  function fmtUSD(n: number): string {
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtAmount(raw: string): string {
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return '0';
    return n > 0 && n < 1 ? n.toFixed(8) : n.toFixed(2);
  }
</script>

<div class="space-y-6">
  <a href="/admin/users/{data.userId}" class="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors">
    <ArrowLeft size={16} />
    Back to User
  </a>

  <div>
    <h1 class="font-display text-2xl font-bold text-primary">Wallets — {data.userName}</h1>
    <p class="text-sm text-muted mt-1">
      Wallets are provisioned automatically when an account is created. This view is read-only.
    </p>
  </div>

  <div class="glass-card-static p-6 space-y-4">
    <div class="flex items-center justify-between mb-2">
      <div class="flex items-center gap-2">
        <Wallet size={18} class="text-accent" />
        <h2 class="text-base font-semibold text-primary">Token Wallets</h2>
      </div>
      <div class="flex items-center gap-1.5 text-xs text-muted">
        <Lock size={12} />
        Read-only
      </div>
    </div>

    {#if data.wallets.length === 0}
      <p class="text-sm text-muted py-4">
        No wallets provisioned for this account. Wallets are created automatically at signup.
      </p>
    {:else}
      <div class="space-y-1">
        {#each data.wallets as w (w.symbol)}
          <div class="flex items-center gap-3 py-3 border-b border-white-3 last:border-0">
            <!-- Literal hex fallbacks required: `${color}20` suffixes an 8-digit alpha. Equivalents: --surface-modal, --accent. -->
            <div class="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0" style="background: {w.color || '#1A2740'}20; color: {w.color || '#C9B398'};">
              {w.symbol.slice(0, 3)}
            </div>

            <div class="w-32 flex-shrink-0">
              <p class="text-sm text-primary font-medium">{w.name}</p>
              <p class="text-xs text-muted">{w.symbol}</p>
            </div>

            <div class="flex-1 min-w-0">
              {#if w.address}
                <p class="font-mono text-xs text-muted truncate">{w.address}</p>
              {:else}
                <p class="text-xs text-dim italic">No deposit address</p>
              {/if}
            </div>

            <div class="text-right flex-shrink-0">
              <p class="font-mono text-sm text-primary">{fmtAmount(w.amount)}</p>
              <p class="font-mono text-xs text-muted">${fmtUSD(w.amountUSD)}</p>
            </div>
          </div>
        {/each}
      </div>

      <div class="flex items-center justify-between pt-3 border-t border-white-6">
        <span class="text-sm text-muted">Total balance</span>
        <span class="font-mono text-base text-primary font-semibold">${fmtUSD(data.totalUSD)}</span>
      </div>
    {/if}
  </div>
</div>
