<!-- src/routes/(app)/dashboard/+page.svelte -->
<script lang="ts">
  import PortfolioCard from '$lib/components/dashboard/PortfolioCard.svelte';
  import QuickActions from '$lib/components/dashboard/QuickActions.svelte';
  import PortfolioChart from '$lib/components/dashboard/PortfolioChart.svelte';
  import RecentActivity from '$lib/components/dashboard/RecentActivity.svelte';
  import MarketMovers from '$lib/components/dashboard/MarketMovers.svelte';
  import SecurityStatus from '$lib/components/dashboard/SecurityStatus.svelte';

  let { data } = $props();

  const firstName = $derived(data.user.name.split(' ')[0]);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const lastLoginLabel = $derived(data.lastLoginIso
    ? new Date(data.lastLoginIso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'First login');

  const security = $derived({
    twoFactorEnabled: data.profile?.twoFactorEnabled ?? false,
    recoveryConfigured: data.profile?.recoveryConfigured ?? false,
    lastLogin: lastLoginLabel,
    kycVerified: data.kycStatus.verified,
    kycTier: data.kycStatus.tier
  });
</script>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <h1 class="font-display text-2xl font-bold text-primary">
      Welcome back, {firstName}
    </h1>
    <span class="text-sm text-muted hide-mobile-block">{today}</span>
  </div>

  <div class="grid grid-cols-1 lg:grid-cols-4 gap-6">
    <div class="lg:col-span-2">
      <PortfolioCard portfolioTotal={data.portfolioTotal} wallets={data.wallets} />
    </div>
    <div class="lg:col-span-2">
      <QuickActions />
    </div>
  </div>

  <PortfolioChart wallets={data.chartWallets} totalUSD={data.portfolioTotal.totalUSD} />

  <RecentActivity transactions={data.recentTransactions} />

  <div class="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
    <MarketMovers tokens={data.wallets.filter(w => w.symbol !== 'USD' && w.symbol !== 'EUR')} />
    <SecurityStatus {security} />
  </div>
</div>
