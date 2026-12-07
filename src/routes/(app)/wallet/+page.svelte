<!-- src/routes/(app)/wallet/+page.svelte -->
<script lang="ts">
  import { deserialize } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import { addToast } from '$lib/stores/toastStore';
  import { toString as qrToSvg } from 'qrcode';
  import { Lock } from 'lucide-svelte';
  import Skeleton from '$lib/components/shared/Skeleton.svelte';
  import SendConfirmation from '$lib/components/wallet/SendConfirmation.svelte';
  import type { FeeEstimate } from '$lib/types/providers/gasFees';
  import type { PageData } from './$types';
  import { isFiatToken } from '$lib/utils/status';

  type Tier = 'slow' | 'standard' | 'fast';
  type Coin = {
    symbol: string;
    name: string;
    amount: string;
    amountUSD: number;
    price: number;
    change24h: number;
    color: string;
    icon: string;
    address: string;
    sortOrder: number;
    isLive: boolean;
    held: number;
    heldUSD: number;
    available: number;
    availableUSD: number;
  };

  function formatTokenAmount(n: number): string {
    if (!Number.isFinite(n)) return '0';
    return n.toFixed(n < 1 ? 8 : 2);
  }

  let { data }: { data: PageData } = $props();

  const coins = $derived(data.wallets as unknown as Coin[]);
  const heldCoins = $derived(data.heldCoins as unknown as Coin[]);
  const allCoins = $derived(data.allCoins as unknown as Coin[]);

  // Action state
  let action = $state<'send' | 'receive'>('send');
  let selectedToken = $state<Coin | null>(null);
  let step = $state<'select' | 'form' | 'confirm'>('select');

  // Dropdown state
  let dropdownOpen = $state(false);
  let searchQuery = $state('');

  // Loading state
  let loadingToken = $state(false);
  let feesLoading = $state(false);

  // Send form state
  let recipientAddress = $state('');
  let amount = $state('');
  let selectedNetwork = $state('');
  let selectedTier = $state<Tier>('standard');
  let submitting = $state(false);

  // Receive state
  let qrSvg = $state('');
  let copied = $state(false);

  // Fee state
  let fees = $state<FeeEstimate | null>(null);
  let platformFee = $state<{
    percent: number;
    enabled: boolean;
    feeNative: string;
    feeUSD: string;
  } | null>(null);

  const networkMap: Record<string, string[]> = {
    ETH: [
      'ETH Ethereum (ERC20)',
      'ARBITRUM Arbitrum One',
      'OPTIMISM Optimism',
      'BASE Base',
      'BSC BNB Smart Chain (BEP20)'
    ],

    BTC: [
      'BTC Bitcoin',
      'SEGWITBTC BTC (SegWit)',
      'LIGHTNING Bitcoin Lightning Network',
      'BSC BNB Smart Chain (BEP20)'
    ],

    BNB: [
      'BSC BNB Smart Chain (BEP20)'
    ],

    SOL: [
      'SOL Solana',
      'BSC BNB Smart Chain (BEP20)'
    ],

    USDT: [
      'ETH Ethereum (ERC20)',
      'TRX Tron (TRC20)',
      'BSC BNB Smart Chain (BEP20)',
      'SOL Solana',
      'ARBITRUM Arbitrum One',
      'OPTIMISM Optimism',
      'AVAXC AVAX C-Chain',
      'MATIC Polygon',
      'TON Toncoin'
    ],

    USDC: [
      'ETH Ethereum (ERC20)',
      'BASE Base',
      'SOL Solana',
      'BSC BNB Smart Chain (BEP20)',
      'ARBITRUM Arbitrum One',
      'OPTIMISM Optimism',
      'AVAXC AVAX C-Chain',
      'MATIC Polygon'
    ],

    XRP: [
      'XRP XRP Ledger',
      'BSC BNB Smart Chain (BEP20)'
    ],

    ADA: [
      'ADA Cardano',
      'BSC BNB Smart Chain (BEP20)'
    ],

    DOGE: [
      'DOGE Dogecoin',
      'BSC BNB Smart Chain (BEP20)'
    ],

    LTC: [
      'LTC Litecoin',
      'BSC BNB Smart Chain (BEP20)'
    ],

    MATIC: [
      'MATIC Polygon',
      'ETH Ethereum (ERC20)',
      'BSC BNB Smart Chain (BEP20)'
    ],

    AVAX: [
      'AVAXC AVAX C-Chain',
      'BSC BNB Smart Chain (BEP20)'
    ],

    TRX: [
      'TRX Tron (TRC20)',
      'BSC BNB Smart Chain (BEP20)'
    ]
  };

  const tokenList = $derived<Coin[]>(
    (action === 'send' ? heldCoins : allCoins).filter((t) => !isFiatToken(t.symbol))
  );

  const filteredTokens = $derived(
    searchQuery.trim()
      ? tokenList.filter(
          (t) =>
            t.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : tokenList
  );

  const networks = $derived(
    selectedToken ? networkMap[selectedToken.symbol] ?? [selectedToken.name] : []
  );

  const estimatedUSD = $derived.by(() => {
    if (!selectedToken) return '0.00';
    const num = parseFloat(amount) || 0;
    return (num * selectedToken.price).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  });

  $effect(() => {
    if (selectedToken && networks.length > 0 && !networks.includes(selectedNetwork)) {
      selectedNetwork = networks[0];
    }
  });

  function switchAction(newAction: 'send' | 'receive') {
    action = newAction;
    selectedToken = null;
    step = 'select';
    dropdownOpen = false;
    searchQuery = '';
    recipientAddress = '';
    amount = '';
    selectedNetwork = '';
    fees = null;
    platformFee = null;
    qrSvg = '';
    copied = false;
  }

  async function selectToken(token: Coin) {
    selectedToken = token;
    dropdownOpen = false;
    searchQuery = '';
    step = 'form';
    amount = '';
    recipientAddress = '';
    fees = null;
    platformFee = null;
    qrSvg = '';

    loadingToken = true;
    if (action === 'send') {
      await fetchFees(token.symbol, '0');
    } else {
      // Render QR code for the address
      try {
        qrSvg = await qrToSvg(token.address, {
          type: 'svg',
          // qrToSvg requires literal colors; dark → --color-navy-900, light → transparent
          color: { dark: '#0B1321', light: '#FFFFFF00' },
          margin: 1,
          width: 180
        });
      } catch {
        qrSvg = '';
      }
      // Brief delay so the skeleton is visible while wallet "loads"
      await new Promise((r) => setTimeout(r, 400));
    }
    loadingToken = false;
  }

  async function fetchFees(symbol: string, amt: string) {
    feesLoading = true;
    fees = null;
    platformFee = null;
    try {
      const res = await fetch(
        `/api/fees?token=${symbol}&type=send&amount=${amt || '0'}`
      );
      if (res.ok) {
        const json = await res.json();
        fees = json.network ?? null;
        platformFee = json.platform ?? null;
      }
    } catch {
      // graceful fallback — fees stays null
    } finally {
      feesLoading = false;
    }
  }

  function setMax() {
    if (selectedToken) amount = String(selectedToken.available ?? selectedToken.amount);
  }

  function proceedToConfirmation() {
    if (!selectedToken || !recipientAddress || !amount || parseFloat(amount) <= 0) return;
    step = 'confirm';
  }

  async function confirmSend() {
    if (!selectedToken) return;
    submitting = true;

    const body = new FormData();
    body.set('token', selectedToken.symbol);
    body.set('to', recipientAddress);
    body.set('amount', amount);

    const feeNativeStr = fees?.[selectedTier]?.estimatedFeeNative ?? '0';
    const feeRate = parseFloat(feeNativeStr.split(' ')[0]).toString();
    body.set('networkFee', feeRate);

    try {
      const response = await fetch('/wallet?/send', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const respData = result.data as { status?: string } | undefined;
        const status = respData?.status ?? 'pending';
        if (status === 'pending-review') {
          addToast('Transaction submitted for review', 'info');
        } else {
          addToast('Transaction sent successfully', 'success');
        }
        await invalidateAll();
        // Reset back to select after success
        switchAction('send');
      } else {
        const respData =
          result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        addToast(respData?.error ?? 'Failed to send', 'error');
        step = 'form';
      }
    } catch {
      addToast('Network error sending transaction', 'error');
      step = 'form';
    } finally {
      submitting = false;
    }
  }

  async function copyAddress() {
    if (!selectedToken) return;
    try {
      await navigator.clipboard.writeText(selectedToken.address);
      copied = true;
      addToast('Address copied to clipboard', 'success');
      setTimeout(() => (copied = false), 2000);
    } catch {
      /* clipboard not available */
    }
  }

  // Refetch fees when amount or network changes
  let feeRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  $effect(() => {
    if (action !== 'send' || !selectedToken || step !== 'form') return;
    const amt = amount;
    if (feeRefreshTimer) clearTimeout(feeRefreshTimer);
    feeRefreshTimer = setTimeout(() => {
      if (selectedToken) fetchFees(selectedToken.symbol, amt);
    }, 350);
  });
</script>

<div class="wallet-page">
  <div class="page-header hide-mobile-block">
    <h1 class="font-display">Wallet</h1>
  </div>

  <!-- Summary Bar -->
  <div class="summary-bar">
    <div class="summary-item">
      <div class="summary-label">Total Balance</div>
      <div class="summary-value">
        ${data.totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>
    <div class="summary-item">
      <div class="summary-label">Available</div>
      <div class="summary-value green">
        ${data.availableUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>
    <div class="summary-item">
      <div class="summary-label">Staked</div>
      <div class="summary-value">
        ${data.stakedUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>
    <div class="summary-item">
      <div class="summary-label">Pending</div>
      <div class="summary-value gold">
        ${data.pendingUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>
  </div>

  <div class="wallet-grid">
    <!-- LEFT: Action Card -->
    <div class="action-card">
      <div class="action-card-header">
        <h2 class="font-display">Initiate Transaction</h2>
        <p>Select send or receive to begin the transation process</p>
      </div>

      <!-- Action Chooser -->
      <div class="action-chooser">
        <button
          type="button"
          class="action-choice"
          class:active={action === 'send'}
          onclick={() => switchAction('send')}
        >
          <div class="choice-text">
            <div class="choice-label">Send</div>
            <div class="choice-desc">Transfer to an address</div>
          </div>
        </button>
        <button
          type="button"
          class="action-choice"
          class:active={action === 'receive'}
          onclick={() => switchAction('receive')}
        >
          <div class="choice-text">
            <div class="choice-label">Receive</div>
            <div class="choice-desc">Get your deposit address</div>
          </div>
        </button>
      </div>

      <div class="section-divider"></div>

      <!-- Token Dropdown -->
      <div class="form-section">
        <div class="token-dropdown">
          <span class="token-dropdown-label">
            {action === 'send' ? 'Choose Coin to Send' : 'Choose Coin to Receive'}
          </span>

          <button
            type="button"
            class="token-dropdown-trigger"
            class:open={dropdownOpen}
            onclick={() => (dropdownOpen = !dropdownOpen)}
          >
            {#if selectedToken}
              <img
                src="/crypto-icons/{selectedToken.symbol.toLowerCase()}.svg"
                alt={selectedToken.symbol}
                class="dropdown-icon-img"
              />
              <div class="dropdown-token-info">
                <div class="dropdown-token-name">{selectedToken.symbol}</div>
                <div class="dropdown-token-full">{selectedToken.name}</div>
              </div>
              <div class="dropdown-balance">
                <div class="dropdown-balance-amount font-mono">
                  {parseFloat(selectedToken.amount).toFixed(8)}
                </div>
                <div class="dropdown-balance-usd">
                  ${selectedToken.amountUSD.toLocaleString('en-US', {
                    minimumFractionDigits: 2
                  })}
                </div>
                {#if selectedToken.held > 0}
                  <div class="dropdown-balance-held">
                    <Lock size={10} class="held-icon" />
                    {formatTokenAmount(selectedToken.available)} available
                  </div>
                {/if}
              </div>
            {:else}
              <span class="dropdown-placeholder">Select a coin...</span>
            {/if}
            <span class="dropdown-chevron" class:open={dropdownOpen}>▼</span>
          </button>

          {#if dropdownOpen}
            <button
              class="dropdown-backdrop"
              onclick={() => (dropdownOpen = false)}
              tabindex="-1"
              aria-label="Close dropdown"
            ></button>

            <div class="token-dropdown-list">
              <div class="dropdown-search">
                <input
                  type="text"
                  placeholder={action === 'send' ? 'Search your coins...' : 'Search coins...'}
                  bind:value={searchQuery}
                />
              </div>
              <div class="dropdown-items">
                {#if filteredTokens.length === 0}
                  <div class="dropdown-empty">
                    {action === 'send' ? 'No coins available to send' : 'No coins match your search'}
                  </div>
                {:else}
                  {#each filteredTokens as token (token.symbol)}
                    <button
                      type="button"
                      class="dropdown-item"
                      class:selected={selectedToken?.symbol === token.symbol}
                      onclick={() => selectToken(token)}
                    >
                      <img
                        src="/crypto-icons/{token.symbol.toLowerCase()}.svg"
                        alt={token.symbol}
                        class="d-icon-img"
                      />
                      <div class="d-info">
                        <div class="d-name">{token.symbol}</div>
                        <div class="d-full">{token.name}</div>
                      </div>
                      <div class="d-bal">
                        <div class="d-amount font-mono">
                          {parseFloat(token.amount).toFixed(8)}
                        </div>
                        <div class="d-usd">
                          ${token.amountUSD.toLocaleString('en-US', {
                            minimumFractionDigits: 2
                          })}
                        </div>
                        {#if token.held > 0}
                          <div class="d-held"><Lock size={10} class="held-icon" /> {formatTokenAmount(token.available)} available</div>
                        {/if}
                      </div>
                    </button>
                  {/each}
                {/if}
              </div>
            </div>
          {/if}
        </div>
      </div>

      <!-- ============ SEND FLOW (form/confirm) ============ -->
      {#if action === 'send' && selectedToken && step === 'form'}
        <div class="form-section">
          {#if loadingToken}
            <div class="space-y-4">
              <Skeleton height="48px" rounded="10px" />
              <Skeleton height="44px" rounded="12px" />
              <Skeleton height="40px" rounded="8px" />
              <Skeleton height="60px" rounded="12px" />
              <Skeleton height="120px" rounded="12px" />
              <Skeleton height="52px" rounded="12px" />
            </div>
          {:else}
            <!-- Available balance indicator -->
            <div class="available-balance">
              <span class="available-label">Available Balance</span>
              <span class="available-value font-mono">
                {selectedToken.available.toFixed(8)} {selectedToken.symbol}
                <span class="available-usd">
                  (${selectedToken.availableUSD.toLocaleString('en-US', {
                    minimumFractionDigits: 2
                  })})
                </span>
              </span>
            </div>

            {#if selectedToken.held > 0}
              <div class="held-note">
                <Lock size={12} class="held-icon" />
                {formatTokenAmount(selectedToken.held)} {selectedToken.symbol} held in pending transactions
              </div>
            {/if}

            <!-- Recipient -->
            <div class="form-group">
              <label class="form-label" for="wallet-recipient">Recipient Address</label>
              <input
                id="wallet-recipient"
                type="text"
                class="form-input mono"
                placeholder="Enter wallet address (0x...)"
                bind:value={recipientAddress}
              />
            </div>

            <!-- Network -->
            {#if networks.length > 0}
              <div class="form-group">
                <span class="form-label">Network</span>
                <div class="network-selector">
                  {#each networks as net (net)}
                    <button
                      type="button"
                      class="network-chip"
                      class:active={selectedNetwork === net}
                      onclick={() => (selectedNetwork = net)}
                    >
                      {net}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}

            <!-- Amount -->
            <div class="form-group">
              <label class="form-label" for="wallet-amount">Amount</label>
              <div class="amount-row">
                <div class="amount-input-wrapper">
                  <input
                    id="wallet-amount"
                    type="text"
                    placeholder="0.00"
                    bind:value={amount}
                  />
                </div>
                <div class="token-badge">
                  <img
                    src="/crypto-icons/{selectedToken.symbol.toLowerCase()}.svg"
                    alt={selectedToken.symbol}
                    class="tb-icon-img"
                  />
                  {selectedToken.symbol}
                </div>
              </div>
              <div class="amount-meta">
                <span class="amount-usd">≈ ${estimatedUSD} USD</span>
                <button type="button" class="max-btn" onclick={setMax}>MAX</button>
              </div>
            </div>

            <!-- Fee Summary -->
            <div class="form-group">
              <span class="form-label">Transaction Summary</span>
              <div class="fee-box">
                {#if feesLoading}
                  <div class="fee-row">
                    <span class="fee-label">Network Fee</span>
                    <Skeleton width="120px" height="16px" />
                  </div>
                  <div class="fee-row">
                    <span class="fee-label">Platform Fee</span>
                    <Skeleton width="100px" height="16px" />
                  </div>
                  <div class="fee-row total">
                    <span class="fee-label">Total Debit</span>
                    <Skeleton width="140px" height="18px" />
                  </div>
                {:else}
                  <div class="fee-row">
                    <span class="fee-label">Send Amount</span>
                    <span class="fee-value font-mono">
                      {amount || '0'} {selectedToken.symbol}
                    </span>
                  </div>
                  <div class="fee-row">
                    <span class="fee-label">Network Fee</span>
                    <span class="fee-value font-mono">
                      {fees?.[selectedTier]?.estimatedFeeNative ?? '—'}
                    </span>
                  </div>
                  {#if platformFee?.enabled}
                    <div class="fee-row">
                      <span class="fee-label">
                        Platform Fee ({platformFee.percent}%)
                      </span>
                      <span class="fee-value font-mono">{platformFee.feeNative}</span>
                    </div>
                  {/if}
                  <div class="fee-row total">
                    <span class="fee-label">Total Debit</span>
                    <span class="fee-value font-mono">
                      {#if fees}
                        {(
                          (parseFloat(amount) || 0) +
                          (parseFloat(
                            fees[selectedTier].estimatedFeeNative.split(' ')[0]
                          ) || 0) +
                          (platformFee?.enabled
                            ? parseFloat(platformFee.feeNative.split(' ')[0]) || 0
                            : 0)
                        ).toFixed(8)} {selectedToken.symbol}
                      {:else}
                        {amount || '0'} {selectedToken.symbol}
                      {/if}
                    </span>
                  </div>
                {/if}
              </div>
            </div>

            <button
              type="button"
              class="btn-gold w-full"
              disabled={!recipientAddress || !amount || parseFloat(amount) <= 0}
              onclick={proceedToConfirmation}
            >
              Review & Send {amount || ''} {selectedToken.symbol}
            </button>
          {/if}
        </div>
      {/if}

      {#if action === 'send' && selectedToken && step === 'confirm'}
        <div class="form-section confirm-section">
          <SendConfirmation
            token={selectedToken.symbol}
            {amount}
            amountUSD={`$${estimatedUSD} USD`}
            fromAddress={selectedToken.address}
            toAddress={recipientAddress}
            network={selectedNetwork || selectedToken.name}
            {fees}
            {feesLoading}
            {selectedTier}
            {platformFee}
            {submitting}
            onSelectTier={(tier) => (selectedTier = tier)}
            onConfirm={confirmSend}
            onCancel={() => (step = 'form')}
          />
        </div>
      {/if}

      <!-- ============ RECEIVE FLOW ============ -->
      {#if action === 'receive' && selectedToken}
        <div class="form-section">
          {#if loadingToken}
            <div class="receive-content">
              <Skeleton width="180px" height="180px" rounded="14px" />
              <Skeleton width="100%" height="52px" rounded="12px" />
              <Skeleton width="100%" height="60px" rounded="10px" />
            </div>
          {:else}
            <div class="receive-content">
              <div class="qr-box">
                {#if qrSvg}
                  {@html qrSvg}
                {/if}
              </div>

              <div class="address-bar">
                <div class="address-text">{selectedToken.address}</div>
                <button type="button" class="copy-btn" onclick={copyAddress}>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>

              <div class="warning-box">
                <span class="warning-icon">⚠</span>
                <p>
                  Only send <strong>{selectedToken.symbol}</strong> to this address.
                  Sending other tokens or using the wrong network may result in permanent
                  loss of funds.
                </p>
              </div>
            </div>
          {/if}
        </div>
      {/if}

      <!-- Empty prompt when nothing selected -->
      {#if !selectedToken}
        <div class="form-section">
          <div class="empty-prompt">
            <p>
              {action === 'send'
                ? 'Choose a coin from your portfolio to begin a transfer.'
                : 'Choose a coin to view its deposit address and QR code.'}
            </p>
          </div>
        </div>
      {/if}
    </div>

    <!-- RIGHT: Portfolio Panel -->
    <div class="portfolio-panel">
      <div class="portfolio-header">
        <div class="portfolio-title">Your Portfolio</div>
      </div>

      {#if heldCoins.length > 0}
        <div class="allocation-bar">
          {#each heldCoins as coin (coin.symbol)}
            <div
              class="alloc-seg"
              style="width: {(
                (coin.amountUSD / data.totalUSD) *
                100
              ).toFixed(2)}%; background: {coin.color};"
            ></div>
          {/each}
        </div>
      {/if}

      <div class="portfolio-list">
        {#each heldCoins as coin (coin.symbol)}
          <div class="portfolio-row">
            <img
              src="/crypto-icons/{coin.symbol.toLowerCase()}.svg"
              alt={coin.symbol}
              class="p-icon-img"
            />
            <div class="p-info">
              <div class="p-name">{coin.symbol}</div>
              <div class="p-full">{coin.name}</div>
            </div>
            <div class="p-balance">
              <div class="p-amount font-mono">
                {parseFloat(coin.amount).toFixed(8)}
              </div>
              <div class="p-usd">
                ${coin.amountUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              {#if coin.held > 0}
                <div class="p-held">
                  <Lock size={10} class="held-icon" />
                  {formatTokenAmount(coin.held)} held · {formatTokenAmount(coin.available)} available
                </div>
              {/if}
              <div
                class="p-change"
                class:up={coin.change24h > 0}
                class:down={coin.change24h < 0}
              >
                {coin.change24h > 0 ? '+' : ''}{coin.change24h.toFixed(2)}%
              </div>
            </div>
          </div>
        {/each}

        {#if coins.length > heldCoins.length}
          <div class="p-empty">
            {coins
              .filter((w) => parseFloat(w.amount) === 0)
              .map((w) => w.symbol)
              .join(', ')} — no balance
          </div>
        {/if}

        {#if heldCoins.length === 0}
          <div class="p-empty">
            No coins in your portfolio yet. Choose Receive to fund your wallet.
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .wallet-page {
    max-width: 1200px;
    margin: 0 auto;
  }

  .page-header {
    margin-bottom: 28px;
  }

  .page-header h1 {
    font-size: 28px;
    font-weight: 700;
    color: var(--text-primary);
  }

  /* Summary Bar */
  .summary-bar {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1px;
    background: var(--color-navy-700-60);
    border-radius: 14px;
    overflow: hidden;
    margin-bottom: 28px;
    border: 1px solid var(--color-white-6);
  }

  .summary-item {
    background: var(--color-navy-700-60);
    padding: 18px 22px;
    backdrop-filter: blur(12px);
  }

  .summary-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--text-dim);
    margin-bottom: 5px;
  }

  .summary-value {
    font-family: 'JetBrains Mono', monospace;
    font-size: 20px;
    font-weight: 500;
    color: var(--text-primary);
  }

  .summary-value.green {
    color: var(--success);
  }

  .summary-value.gold {
    color: var(--warning);
  }

  /* Main grid */
  .wallet-grid {
    display: grid;
    grid-template-columns: 1fr 340px;
    gap: 24px;
    align-items: start;
  }

  /* Action Card */
  .action-card {
    background: var(--color-navy-700-60);
    border: 1px solid var(--color-white-6);
    border-radius: 16px;
    backdrop-filter: blur(12px);
  }

  .action-card-header {
    padding: 24px 24px 0;
  }

  .action-card-header h2 {
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 4px;
    color: var(--text-primary);
  }

  .action-card-header p {
    font-size: 13px;
    color: var(--text-muted);
    margin-bottom: 20px;
  }

  /* Action Chooser */
  .action-chooser {
    display: flex;
    gap: 12px;
    padding: 0 24px 24px;
  }

  .action-choice {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 18px;
    border-radius: 14px;
    border: 2px solid var(--color-white-6);
    background: var(--surface-body);
    cursor: pointer;
    transition: all 0.25s ease;
    font-family: 'Inter', sans-serif;
  }

  .action-choice:hover {
    border-color: var(--color-gold-25);
    background: var(--color-gold-4);
  }

  .action-choice.active {
    border-color: var(--accent);
    background: var(--color-gold-8);
    box-shadow: 0 0 0 1px var(--color-gold-10);
  }

  .choice-text {
    text-align: center;
  }

  .choice-label {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .choice-desc {
    font-size: 11px;
    color: var(--text-dim);
    margin-top: 2px;
  }

  .action-choice.active .choice-label {
    color: var(--accent);
  }

  .section-divider {
    height: 1px;
    background: var(--color-white-6);
    margin: 0 24px 24px;
  }

  .form-section {
    padding: 0 24px 24px;
    animation: fadeSlideIn 0.3s ease-out;
  }

  .confirm-section {
    padding-top: 8px;
  }

  @keyframes fadeSlideIn {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  /* Token Dropdown */
  .token-dropdown {
    position: relative;
  }

  .token-dropdown-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--text-dim);
    margin-bottom: 8px;
    display: block;
  }

  .token-dropdown-trigger {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 14px 16px;
    background: var(--surface-body);
    border: 1px solid var(--color-white-6);
    border-radius: 14px;
    cursor: pointer;
    transition: border-color 0.2s;
    font-family: 'Inter', sans-serif;
    text-align: left;
  }

  .token-dropdown-trigger:hover,
  .token-dropdown-trigger.open {
    border-color: var(--color-gold-30);
  }

  .dropdown-icon-img {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .dropdown-token-info {
    flex: 1;
    min-width: 0;
  }

  .dropdown-token-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .dropdown-token-full {
    font-size: 12px;
    color: var(--text-dim);
    margin-top: 1px;
  }

  .dropdown-balance {
    text-align: right;
  }

  .dropdown-balance-amount {
    font-size: 14px;
    font-weight: 500;
    color: var(--text-primary);
  }

  .dropdown-balance-usd {
    font-size: 12px;
    color: var(--text-muted);
    margin-top: 1px;
  }

  .dropdown-chevron {
    color: var(--text-dim);
    transition: transform 0.2s;
    font-size: 12px;
  }

  .dropdown-chevron.open {
    transform: rotate(180deg);
  }

  .dropdown-placeholder {
    flex: 1;
    font-size: 14px;
    color: var(--text-dim);
  }

  .dropdown-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: transparent;
    border: none;
    cursor: default;
  }

  .token-dropdown-list {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    background: var(--color-navy-700);
    border: 1px solid var(--color-gold-12);
    border-radius: 14px;
    z-index: 50;
    overflow: hidden;
    box-shadow: 0 16px 48px var(--color-black-40);
    animation: dropdownOpen 0.2s ease-out;
  }

  @keyframes dropdownOpen {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .dropdown-search {
    padding: 12px;
    border-bottom: 1px solid var(--color-white-6);
  }

  .dropdown-search input {
    width: 100%;
    background: var(--color-gold-5);
    border: 1px solid var(--color-white-6);
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 13px;
    color: var(--text-primary);
    outline: none;
    font-family: 'Inter', sans-serif;
  }

  .dropdown-search input::placeholder {
    color: var(--text-dim);
  }

  .dropdown-items {
    max-height: 240px;
    overflow-y: auto;
  }

  .dropdown-items::-webkit-scrollbar {
    width: 4px;
  }

  .dropdown-items::-webkit-scrollbar-thumb {
    background: var(--color-white-10);
    border-radius: 2px;
  }

  .dropdown-item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 16px;
    cursor: pointer;
    transition: background 0.12s;
    border: none;
    border-bottom: 1px solid var(--color-white-2);
    background: transparent;
    text-align: left;
    font-family: 'Inter', sans-serif;
  }

  .dropdown-item:hover {
    background: var(--color-white-4);
  }

  .dropdown-item.selected {
    background: var(--color-gold-8);
  }

  .d-icon-img {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .d-info {
    flex: 1;
    min-width: 0;
  }

  .d-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .d-full {
    font-size: 11px;
    color: var(--text-dim);
  }

  .d-bal {
    text-align: right;
  }

  .d-amount {
    font-size: 13px;
    color: var(--text-primary);
  }

  .d-usd {
    font-size: 11px;
    color: var(--text-muted);
  }

  .dropdown-empty {
    padding: 24px 16px;
    text-align: center;
    font-size: 13px;
    color: var(--text-dim);
  }

  /* Available balance pill */
  .available-balance {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    padding: 12px 16px;
    background: var(--surface-body);
    border-radius: 10px;
    border: 1px solid var(--color-white-6);
    flex-wrap: wrap;
    gap: 8px;
  }

  .available-label {
    font-size: 12px;
    color: var(--text-dim);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-weight: 600;
  }

  .available-value {
    font-size: 15px;
    color: var(--success);
    font-weight: 600;
  }

  .available-usd {
    color: var(--text-muted);
    font-weight: 400;
  }

  .held-note {
    margin: -12px 0 16px;
    padding: 8px 14px;
    border-radius: 8px;
    background: var(--color-warning-6);
    border: 1px solid var(--color-warning-15);
    font-size: 12px;
    color: var(--warning);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .p-held {
    font-size: 10px;
    color: var(--warning);
    margin-top: 2px;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    justify-content: flex-end;
  }

  .dropdown-balance-held,
  .d-held {
    font-size: 10px;
    color: var(--warning);
    margin-top: 2px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  :global(.held-icon) {
    color: var(--warning);
    flex-shrink: 0;
  }

  /* Form */
  .form-group {
    margin-bottom: 20px;
  }

  .form-label {
    display: block;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--text-dim);
    margin-bottom: 8px;
  }

  .form-input {
    width: 100%;
    background: var(--surface-body);
    border: 1px solid var(--color-white-6);
    border-radius: 12px;
    padding: 14px 16px;
    font-size: 14px;
    color: var(--text-primary);
    outline: none;
    transition: border-color 0.2s;
    font-family: 'Inter', sans-serif;
  }

  .form-input:focus {
    border-color: var(--color-gold-30);
  }

  .form-input::placeholder {
    color: var(--text-dim);
  }

  .form-input.mono {
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
  }

  /* Network selector */
  .network-selector {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .network-chip {
    padding: 8px 14px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid var(--color-white-6);
    background: var(--surface-body);
    color: var(--text-muted);
    cursor: pointer;
    transition: all 0.15s;
    font-family: 'Inter', sans-serif;
  }

  .network-chip:hover {
    border-color: var(--color-gold-30);
    color: var(--text-primary);
  }

  .network-chip.active {
    background: var(--color-gold-10);
    border-color: var(--color-gold-30);
    color: var(--accent);
  }

  /* Amount */
  .amount-row {
    display: flex;
    gap: 8px;
  }

  .amount-input-wrapper {
    flex: 1;
  }

  .amount-input-wrapper input {
    width: 100%;
    background: var(--surface-body);
    border: 1px solid var(--color-white-6);
    border-radius: 12px;
    padding: 14px 16px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 22px;
    font-weight: 500;
    color: var(--text-primary);
    outline: none;
    transition: border-color 0.2s;
  }

  .amount-input-wrapper input:focus {
    border-color: var(--color-gold-30);
  }

  .amount-input-wrapper input::placeholder {
    color: var(--text-dim);
    font-size: 16px;
  }

  .token-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 18px;
    background: var(--surface-modal);
    border: 1px solid var(--color-white-6);
    border-radius: 12px;
    font-weight: 600;
    font-size: 14px;
    color: var(--text-primary);
  }

  .tb-icon-img {
    width: 22px;
    height: 22px;
    border-radius: 50%;
  }

  .amount-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 8px;
  }

  .amount-usd {
    font-size: 13px;
    color: var(--text-muted);
  }

  .max-btn {
    font-size: 12px;
    font-weight: 700;
    color: var(--accent);
    background: none;
    border: none;
    cursor: pointer;
    letter-spacing: 0.05em;
    padding: 3px 8px;
    border-radius: 4px;
    transition: background 0.15s;
    font-family: 'Inter', sans-serif;
  }

  .max-btn:hover {
    background: var(--color-gold-10);
  }

  /* Fee box */
  .fee-box {
    background: var(--surface-body);
    border: 1px solid var(--color-white-6);
    border-radius: 12px;
    padding: 16px;
    animation: fadeSlideIn 0.2s ease-out;
  }

  .fee-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 5px 0;
  }

  .fee-row + .fee-row {
    border-top: 1px solid var(--color-white-4);
    margin-top: 5px;
    padding-top: 10px;
  }

  .fee-label {
    font-size: 13px;
    color: var(--text-muted);
  }

  .fee-value {
    font-size: 13px;
    color: var(--text-primary);
  }

  .fee-row.total .fee-label {
    font-weight: 600;
    color: var(--text-primary);
  }

  .fee-row.total .fee-value {
    font-weight: 600;
    color: var(--accent);
    font-size: 14px;
  }

  /* Receive */
  .receive-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    padding: 4px 0;
    animation: fadeSlideIn 0.3s ease-out;
  }

  .qr-box {
    width: 200px;
    height: 200px;
    background: white;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px;
  }

  .qr-box :global(svg) {
    width: 100%;
    height: 100%;
  }

  .address-bar {
    width: 100%;
    background: var(--surface-body);
    border: 1px solid var(--color-white-6);
    border-radius: 12px;
    padding: 14px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .address-text {
    flex: 1;
    font-family: 'JetBrains Mono', monospace;
    font-size: 12px;
    color: var(--text-primary);
    word-break: break-all;
    line-height: 1.6;
  }

  .copy-btn {
    padding: 8px 16px;
    background: var(--color-gold-10);
    border: 1px solid var(--color-gold-20);
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
    cursor: pointer;
    transition: background 0.15s;
    white-space: nowrap;
    font-family: 'Inter', sans-serif;
  }

  .copy-btn:hover {
    background: var(--color-gold-18);
  }

  .warning-box {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    background: var(--color-warning-6);
    border: 1px solid var(--color-warning-15);
    border-radius: 10px;
    padding: 14px 16px;
    width: 100%;
  }

  .warning-icon {
    color: var(--warning);
    font-size: 16px;
    flex-shrink: 0;
    margin-top: 1px;
  }

  .warning-box p {
    font-size: 13px;
    color: var(--color-cream-200);
    line-height: 1.5;
  }

  .warning-box strong {
    color: var(--warning);
  }

  /* Empty prompt */
  .empty-prompt {
    padding: 28px 24px;
    text-align: center;
    background: var(--surface-body);
    border: 1px dashed var(--color-white-6);
    border-radius: 12px;
  }

  .empty-prompt p {
    font-size: 13px;
    color: var(--text-muted);
    line-height: 1.5;
  }

  /* Portfolio */
  .portfolio-panel {
    background: var(--color-navy-700-60);
    border: 1px solid var(--color-white-6);
    border-radius: 16px;
    overflow: hidden;
    position: sticky;
    top: 24px;
  }

  .portfolio-header {
    padding: 20px 20px 16px;
    border-bottom: 1px solid var(--color-white-6);
  }

  .portfolio-title {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--text-dim);
  }

  .allocation-bar {
    display: flex;
    height: 6px;
    border-radius: 3px;
    overflow: hidden;
    margin: 16px 20px;
    background: var(--color-white-4);
  }

  .alloc-seg {
    height: 100%;
    transition: width 0.5s ease;
  }

  .portfolio-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--color-white-2);
    transition: background 0.12s;
  }

  .portfolio-row:hover {
    background: var(--color-white-2);
  }

  .p-icon-img {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .p-info {
    flex: 1;
    min-width: 0;
  }

  .p-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .p-full {
    font-size: 11px;
    color: var(--text-dim);
  }

  .p-balance {
    text-align: right;
  }

  .p-amount {
    font-size: 12px;
    color: var(--text-primary);
  }

  .p-usd {
    font-size: 11px;
    color: var(--text-muted);
    margin-top: 1px;
  }

  .p-change {
    font-size: 11px;
    margin-top: 1px;
    color: var(--text-muted);
  }

  .p-change.up {
    color: var(--success);
  }

  .p-change.down {
    color: var(--danger);
  }

  .p-empty {
    padding: 12px 20px;
    font-size: 12px;
    color: var(--text-dim);
    font-style: italic;
  }

  .space-y-4 > :global(* + *) {
    margin-top: 16px;
  }

  .w-full {
    width: 100%;
  }

  /* Responsive */
  @media (max-width: 900px) {
    .wallet-grid {
      grid-template-columns: 1fr;
    }
    .portfolio-panel {
      order: 2;
      position: static;
    }
    .action-card {
      order: 1;
    }
    .summary-bar {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (max-width: 480px) {
    .summary-bar {
      grid-template-columns: 1fr;
    }
    .action-chooser {
      flex-direction: column;
      gap: 10px;
    }
    .amount-row {
      flex-direction: column;
    }
    .token-badge {
      padding: 12px 16px;
      border-radius: 12px;
      justify-content: center;
    }
  }
</style>
