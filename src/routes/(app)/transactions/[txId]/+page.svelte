<!-- src/routes/(app)/transactions/[txId]/+page.svelte -->
<script lang="ts">
  import {
    ArrowLeft, ArrowUpRight, ArrowDownLeft, ArrowLeftRight,
    Landmark, Coins, Copy, Check, ExternalLink,
    Shield, Clock, XCircle, Flag, Hash, Blocks
  } from 'lucide-svelte';
  import { formatTokenAmount, formatTxUSD } from '$lib/utils/format';
  import { getAssetClassColor, getAssetClassLabel } from '$lib/utils/status';

  let { data } = $props();

  const tx = $derived(data.tx);
  const network = $derived(data.network);
  const confirmationsRequired = $derived(data.confirmationsRequired);

  const TYPE_LABELS: Record<string, string> = {
    send: 'Send',
    receive: 'Receive',
    swap: 'Swap',
    stake: 'Stake',
    unstake: 'Unstake',
    withdrawal: 'Withdrawal',
    deposit: 'Buy Crypto'
  };

  function getTypeLabel(type: string): string {
    return TYPE_LABELS[type] ?? type;
  }

  function getExplorerUrl(txHash: string | null, net: string | null): string | null {
    if (!txHash || !net) return null;
    const map: Record<string, string> = {
      ethereum: `https://etherscan.io/tx/${txHash}`,
      bsc: `https://bscscan.com/tx/${txHash}`,
      bitcoin: `https://mempool.space/tx/${txHash}`,
      solana: `https://solscan.io/tx/${txHash}`,
      tron: `https://tronscan.org/#/transaction/${txHash}`,
      polygon: `https://polygonscan.com/tx/${txHash}`,
      avalanche: `https://snowtrace.io/tx/${txHash}`,
      cardano: `https://cardanoscan.io/transaction/${txHash}`,
      litecoin: `https://litecoinspace.org/tx/${txHash}`
    };
    return map[net] ?? null;
  }

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case 'confirmed':
      case 'completed':
      case 'approved':
        return { label: status === 'approved' ? 'Approved' : status === 'completed' ? 'Completed' : 'Confirmed',
                 bg: 'bg-success-12', text: 'text-success', icon: Shield };
      case 'pending':
      case 'pending-review':
        return { label: status === 'pending-review' ? 'Pending Review' : 'Pending',
                 bg: 'bg-accent-10', text: 'text-accent', icon: Clock };
      case 'failed':
      case 'rejected':
        return { label: status === 'rejected' ? 'Rejected' : 'Failed',
                 bg: 'bg-danger-8', text: 'text-danger', icon: XCircle };
      case 'flagged':
        return { label: 'Flagged', bg: 'bg-warning-8', text: 'text-warn', icon: Flag };
      default:
        return { label: status, bg: 'bg-white-4', text: 'text-muted', icon: Shield };
    }
  }

  function getTypeIcon(type: string) {
    switch (type) {
      case 'receive': return ArrowDownLeft;
      case 'swap': return ArrowLeftRight;
      case 'stake':
      case 'unstake': return Coins;
      case 'deposit':
      case 'withdrawal': return Landmark;
      default: return ArrowUpRight;
    }
  }

  const statusBadge = $derived(getStatusBadge(tx.status));
  const StatusIcon = $derived(statusBadge.icon);
  const TypeIcon = $derived(getTypeIcon(tx.type));
  const explorerUrl = $derived(getExplorerUrl(tx.txHash, network));
  const confirmed = $derived(
    confirmationsRequired !== null && tx.confirmations >= confirmationsRequired
  );
  const confirmationProgress = $derived(
    confirmationsRequired ? Math.min(100, (tx.confirmations / confirmationsRequired) * 100) : 0
  );

  let copiedField = $state('');
  async function copyToClipboard(text: string, field: string) {
    try {
      await navigator.clipboard.writeText(text);
      copiedField = field;
      setTimeout(() => copiedField = '', 2000);
    } catch { /* ignore */ }
  }

  const usd = $derived(formatTxUSD(tx.amountUSD, tx.type));
</script>

<div class="space-y-6 max-w-3xl mx-auto">
  <!-- Back -->
  <a href="/transactions" class="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors">
    <ArrowLeft size={16} />
    Back to Transactions
  </a>

  <!-- Header -->
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 class="font-display text-2xl font-bold text-primary">Transaction Detail</h1>
      <div class="flex items-center gap-2 flex-wrap mt-2">
        <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full {statusBadge.bg} {statusBadge.text}">
          <StatusIcon size={12} />
          {statusBadge.label}
        </span>
        <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-white-4 text-muted">
          <TypeIcon size={12} />
          {getTypeLabel(tx.type)}
        </span>
        <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full"
              style="background: {getAssetClassColor(tx.token)}15; color: {getAssetClassColor(tx.token)};">
          {getAssetClassLabel(tx.token)}
        </span>
      </div>
    </div>
  </div>

  <!-- Confirmation Progress (if applicable) -->
  {#if confirmationsRequired !== null && tx.block && (tx.status === 'pending' || tx.status === 'approved' || tx.status === 'confirmed')}
    <div class="glass-card p-5 space-y-3">
      <div class="flex items-center justify-between">
        <p class="text-sm text-muted">
          {confirmed ? 'Confirmed' : 'Confirming…'}
        </p>
        <p class="text-sm font-mono {confirmed ? 'text-success' : 'text-accent'}">
          {tx.confirmations} / {confirmationsRequired}
        </p>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width: {confirmationProgress}%;"></div>
      </div>
    </div>
  {/if}

  <!-- Overview -->
  <div class="glass-card p-5 space-y-1">
    <h3 class="stat-label mb-3">Overview</h3>

    {#if tx.txHash}
      <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
        <span class="text-sm text-muted min-w-[140px] flex-shrink-0 inline-flex items-center gap-1.5">
          <Hash size={12} />
          Transaction Hash
        </span>
        <div class="flex items-center gap-2 min-w-0 flex-1 justify-end">
          <span class="text-sm text-primary font-mono break-all text-right">{tx.txHash}</span>
          <button type="button"
                  class="p-1 rounded text-dim hover:text-accent transition-colors flex-shrink-0"
                  onclick={() => copyToClipboard(tx.txHash!, 'hash')}
                  aria-label="Copy hash">
            {#if copiedField === 'hash'}
              <Check size={14} class="text-success" />
            {:else}
              <Copy size={14} />
            {/if}
          </button>
          {#if explorerUrl}
            <a href={explorerUrl} target="_blank" rel="noopener noreferrer"
               class="p-1 rounded text-dim hover:text-accent transition-colors flex-shrink-0"
               aria-label="View on explorer">
              <ExternalLink size={14} />
            </a>
          {/if}
        </div>
      </div>
    {/if}

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Status</span>
      <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full {statusBadge.bg} {statusBadge.text}">
        <StatusIcon size={12} />
        {statusBadge.label}
      </span>
    </div>

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Type</span>
      <span class="text-sm text-primary inline-flex items-center gap-1.5">
        <TypeIcon size={14} />
        {getTypeLabel(tx.type)}
      </span>
    </div>

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Date</span>
      <span class="text-sm text-primary text-right">{formatDate(tx.date)}</span>
    </div>

    {#if tx.block}
      <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
        <span class="text-sm text-muted min-w-[140px] flex-shrink-0 inline-flex items-center gap-1.5">
          <Blocks size={12} />
          Block
        </span>
        <span class="text-sm text-primary font-mono">{tx.block.toLocaleString()}</span>
      </div>

      <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
        <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Confirmations</span>
        <span class="text-sm text-primary font-mono">
          {tx.confirmations}{#if confirmationsRequired} / {confirmationsRequired}{/if}
        </span>
      </div>
    {/if}

    {#if network}
      <div class="flex items-start justify-between py-3.5 border-b border-white-3 last:border-b-0 gap-3">
        <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Network</span>
        <span class="text-sm text-primary capitalize">{network}</span>
      </div>
    {/if}

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 last:border-b-0 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Transaction ID</span>
      <span class="text-xs text-muted font-mono break-all text-right">{tx.id}</span>
    </div>
  </div>

  <!-- Transfer Details -->
  <div class="glass-card p-5 space-y-1">
    <h3 class="stat-label mb-3">Transfer Details</h3>

    {#if tx.fromAddress}
      <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
        <span class="text-sm text-muted min-w-[140px] flex-shrink-0">From</span>
        <div class="flex items-center gap-2 min-w-0 flex-1 justify-end">
          <span class="text-sm text-primary font-mono break-all text-right">{tx.fromAddress}</span>
          <button type="button"
                  class="p-1 rounded text-dim hover:text-accent transition-colors flex-shrink-0"
                  onclick={() => copyToClipboard(tx.fromAddress, 'from')}
                  aria-label="Copy from address">
            {#if copiedField === 'from'}
              <Check size={14} class="text-success" />
            {:else}
              <Copy size={14} />
            {/if}
          </button>
        </div>
      </div>
    {/if}

    {#if tx.toAddress}
      <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
        <span class="text-sm text-muted min-w-[140px] flex-shrink-0">To</span>
        <div class="flex items-center gap-2 min-w-0 flex-1 justify-end">
          <span class="text-sm text-primary font-mono break-all text-right">{tx.toAddress}</span>
          <button type="button"
                  class="p-1 rounded text-dim hover:text-accent transition-colors flex-shrink-0"
                  onclick={() => copyToClipboard(tx.toAddress, 'to')}
                  aria-label="Copy to address">
            {#if copiedField === 'to'}
              <Check size={14} class="text-success" />
            {:else}
              <Copy size={14} />
            {/if}
          </button>
        </div>
      </div>
    {/if}

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Amount</span>
      <span class="text-sm text-primary font-mono text-right">
        {formatTokenAmount(tx.amount, tx.token)} {tx.token}
        {#if tx.type === 'swap' && tx.amountTo && tx.tokenTo}
          <span class="text-dim mx-1">→</span>
          {formatTokenAmount(tx.amountTo, tx.tokenTo)} {tx.tokenTo}
        {/if}
      </span>
    </div>

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Value (USD)</span>
      <span class="text-sm font-mono text-right {usd.class}">{usd.text}</span>
    </div>

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Fee</span>
      <span class="text-sm text-primary font-mono text-right">{formatTokenAmount(tx.fee, tx.token)} {tx.token}</span>
    </div>

    <div class="flex items-start justify-between py-3.5 border-b border-white-3 last:border-b-0 gap-3">
      <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Fee (USD)</span>
      <span class="text-sm text-primary font-mono text-right">${tx.feeUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    </div>
  </div>

  <!-- Additional Info (swap detail / flag / reject) -->
  {#if (tx.type === 'swap' && tx.tokenTo) || tx.flagReason || tx.rejectedReason}
    <div class="glass-card p-5 space-y-1">
      <h3 class="stat-label mb-3">Additional Info</h3>

      {#if tx.type === 'swap' && tx.tokenTo && tx.amountTo}
        <div class="flex items-start justify-between py-3.5 border-b border-white-3 gap-3">
          <span class="text-sm text-muted min-w-[140px] flex-shrink-0">Swap To</span>
          <span class="text-sm text-primary font-mono text-right">
            {formatTokenAmount(tx.amountTo, tx.tokenTo)} {tx.tokenTo}
          </span>
        </div>
      {/if}

      {#if tx.flagReason}
        <div class="rounded-lg p-3 bg-warning-8 border-l-[3px] border-l-warning mt-3">
          <p class="stat-label mb-0.5">Flag Reason</p>
          <p class="text-sm text-warn">{tx.flagReason}</p>
        </div>
      {/if}

      {#if tx.rejectedReason}
        <div class="rounded-lg p-3 bg-danger-8 border-l-[3px] border-l-danger mt-3">
          <p class="stat-label mb-0.5">Rejection Reason</p>
          <p class="text-sm text-danger">{tx.rejectedReason}</p>
        </div>
      {/if}
    </div>
  {/if}

  <!-- External link button -->
  {#if explorerUrl}
    <div class="flex justify-end">
      <a href={explorerUrl} target="_blank" rel="noopener noreferrer"
         class="btn-ghost text-sm inline-flex items-center gap-2">
        View on Explorer
        <ExternalLink size={14} />
      </a>
    </div>
  {/if}
</div>
