<!-- src/lib/components/wallet/ReceiveModal.svelte -->
<script lang="ts">
  import { Copy, AlertTriangle } from 'lucide-svelte';
  import { toString as qrToSvg } from 'qrcode';
  import type { WalletToken } from '$lib/types/wallet';
  import { addToast } from '$lib/stores/toastStore';
  import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter
  } from '$lib/components/ui/dialog/index.js';

  let {
    token,
    open = $bindable(false)
  }: {
    token: WalletToken;
    open: boolean;
  } = $props();

  let qrSvg = $state('');
  let copied = $state(false);

  $effect(() => {
    if (open && token.address) {
      qrToSvg(token.address, {
        type: 'svg',
        color: { dark: '#CCD6F6', light: '#00000000' },
        margin: 1,
        width: 200
      }).then(svg => {
        qrSvg = svg;
      });
    }
  });

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(token.address);
      copied = true;
      addToast('Address copied to clipboard', 'success');
      setTimeout(() => copied = false, 2000);
    } catch { /* clipboard not available */ }
  }

  function getNetwork(symbol: string): string {
    switch (symbol) {
      case 'BTC': return 'Bitcoin';
      case 'ETH': case 'USDT': case 'USDC': return 'Ethereum';
      case 'BNB': return 'BNB Smart Chain';
      case 'SOL': return 'Solana';
      case 'XRP': return 'XRP Ledger';
      default: return symbol;
    }
  }
</script>

<Dialog bind:open>
  <DialogContent class="modal-content border-0 !bg-surface-modal !max-w-md">
    <DialogHeader>
      <DialogTitle class="font-display text-xl text-primary">Receive {token.name}</DialogTitle>
      <DialogDescription class="text-sm text-muted">
        Scan the QR code or copy the address below
      </DialogDescription>
    </DialogHeader>

    <div class="space-y-5">
      <!-- QR Code -->
      <div class="flex justify-center">
        <div class="p-4 rounded-lg border-2 border-accent-20 bg-navy-800/50">
          {#if qrSvg}
            {@html qrSvg}
          {:else}
            <div class="w-[200px] h-[200px] skeleton"></div>
          {/if}
        </div>
      </div>

      <!-- Address -->
      <div>
        <p class="stat-label mb-2">Your {token.symbol} Address</p>
        <div class="rounded-lg border border-elevated p-3">
          <p class="font-mono text-[0.8125rem] text-primary break-all">{token.address}</p>
        </div>
        <button class="btn-gold-outline w-full mt-3" onclick={copyAddress}>
          <Copy size={16} />
          <span>{copied ? 'Copied!' : 'Copy Address'}</span>
        </button>
      </div>

      <!-- Warning -->
      <div class="rounded-lg p-3 bg-warning-5 border-l-[3px] border-l-warning">
        <div class="flex items-start gap-2">
          <AlertTriangle size={16} class="text-warn flex-shrink-0 mt-0.5" />
          <p class="text-sm text-secondary">
            Send only <strong>{token.symbol}</strong> to this address. Sending any other asset may result in permanent loss.
          </p>
        </div>
      </div>

      <!-- Network -->
      <p class="text-sm text-muted text-center">Network: {getNetwork(token.symbol)} Mainnet</p>
    </div>

    <DialogFooter>
      <button class="btn-ghost w-full" onclick={() => open = false}>Done</button>
    </DialogFooter>
  </DialogContent>
</Dialog>
