<!-- src/lib/components/wallet/TokenList.svelte -->
<script lang="ts">
  import { formatTokenAmount } from '$lib/utils/format';
  import { ArrowUpRight, ArrowDownLeft, Repeat, TrendingUp, TrendingDown } from 'lucide-svelte';
  import SendModal from './SendModal.svelte';
  import ReceiveModal from './ReceiveModal.svelte';
  import type { WalletToken } from '$lib/types/wallet';

  let { wallets }: { wallets: WalletToken[] } = $props();

  let sendToken = $state<WalletToken>(wallets[0]);
  let receiveToken = $state<WalletToken>(wallets[0]);
  let sendOpen = $state(false);
  let receiveOpen = $state(false);

  function openSend(token: WalletToken) {
    sendToken = token;
    sendOpen = true;
  }

  function openReceive(token: WalletToken) {
    receiveToken = token;
    receiveOpen = true;
  }
</script>

<div class="space-y-2">
  {#each wallets as token}
    <div class="token-row group {token.amountUSD === 0 ? 'opacity-50' : ''}">
      <div class="flex items-center justify-between w-full">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <div class="token-icon overflow-hidden flex-shrink-0" style="background: {token.color}15;">
            <img src={token.icon} alt={token.symbol} class="w-6 h-6" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-primary truncate">{token.name}</p>
            <p class="text-xs text-muted">{token.symbol}</p>
          </div>
        </div>
        <div class="text-right flex-shrink-0">
          <p class="font-mono text-sm text-primary">{formatTokenAmount(token.amount, token.symbol)}</p>
          <p class="text-xs text-muted">${token.amountUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
      </div>

      <div class="flex items-center justify-between w-full">
        <div class="flex items-center gap-1 {token.change24h >= 0 ? 'change-positive' : 'change-negative'}">
          {#if token.change24h !== 0}
            {#if token.change24h > 0}
              <TrendingUp size={14} />
            {:else}
              <TrendingDown size={14} />
            {/if}
            <span class="text-sm">{token.change24h > 0 ? '+' : ''}{token.change24h}%</span>
          {:else}
            <span class="text-sm text-dim">0.0%</span>
          {/if}
        </div>

        <div class="flex items-center gap-1 sm-action-buttons">
          <button type="button" class="btn-ghost !px-2 !py-1.5 !text-xs !rounded-lg !border-0" onclick={() => openSend(token)} title="Send" aria-label="Send {token.symbol}">
            <ArrowUpRight size={14} />
          </button>
          <button type="button" class="btn-ghost !px-2 !py-1.5 !text-xs !rounded-lg !border-0" onclick={() => openReceive(token)} title="Receive" aria-label="Receive {token.symbol}">
            <ArrowDownLeft size={14} />
          </button>
          <a href="/swap?from={token.symbol}" class="btn-ghost !px-2 !py-1.5 !text-xs !rounded-lg !border-0" title="Swap {token.symbol}" aria-label="Swap {token.symbol}">
            <Repeat size={14} />
          </a>
        </div>
      </div>
    </div>
  {/each}
</div>

<SendModal token={sendToken} bind:open={sendOpen} />
<ReceiveModal token={receiveToken} bind:open={receiveOpen} />
