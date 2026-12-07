<!-- src/routes/(admin)/admin/users/[userId]/+page.svelte -->
<script lang="ts">
  import { page } from '$app/stores';
  import { getStatusColor, getStatusLabel, getKYCTierLabel } from '$lib/utils/status';
  import { addToast } from '$lib/stores/toastStore';
  import { deserialize } from '$app/forms';
  import { invalidateAll, goto } from '$app/navigation';
  import { ArrowLeft, Ban, CheckCircle, Key, ArrowLeftRight, Wallet, ShieldCheck, Users } from 'lucide-svelte';

  let { data } = $props();

  const user = $derived(data.user);
  const isSuperAdmin = $derived($page.data?.profile?.role === 'super_admin');

  async function callAction(action: string, payload: Record<string, string> = {}) {
    const body = new FormData();
    for (const [k, v] of Object.entries(payload)) body.set(k, v);
    const response = await fetch(`/admin/users/${user.id}?/${action}`, { method: 'POST', body });
    const result = deserialize(await response.text());
    if (result.type === 'success') {
      await invalidateAll();
      return true;
    }
    const res = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
    addToast(res?.error ?? 'Action failed', 'error');
    return false;
  }

  // Literal hex required: callers do `${getTierColor(...)}15` to suffix an 8-digit alpha.
  // Theme-equivalents: --danger, --warning, --accent, --success, --text-muted.
  function getTierColor(tier: number): string {
    switch (tier) {
      case 0: return '#C75B5B';
      case 1: return '#D4A94B';
      case 2: return '#C9B398';
      case 3: return '#5B8A72';
      default: return '#8B9BB4';
    }
  }

  async function suspendUser() {
    if (await callAction('suspendUser')) {
      addToast(`${user.name} has been suspended`, 'info');
    }
  }

  async function banUser() {
    if (await callAction('banUser')) {
      addToast(`${user.name} has been banned`, 'info');
    }
  }

  async function activateUser() {
    if (await callAction('activateUser')) {
      addToast(`${user.name} has been activated`, 'success');
    }
  }

  async function resetPassword() {
    if (await callAction('resetPassword')) {
      addToast(`Password reset email sent to ${user.email}`, 'success');
    }
  }

  function viewTransactions() {
    goto(`/admin/transactions?userId=${user.id}`);
  }

  async function approveKYC() {
    if (await callAction('approveKyc')) {
      addToast(`KYC approved for ${user.name}`, 'success');
    }
  }

  async function rejectKYC() {
    if (await callAction('rejectKyc')) {
      addToast(`KYC rejected for ${user.name}`, 'error');
    }
  }
</script>

<div class="space-y-6">
  <!-- Back Button -->
  <a href="/admin/users" class="flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors">
    <ArrowLeft size={16} />
    Back to Users
  </a>

  <!-- User Header -->
  <div class="glass-card p-6">
    <div class="flex flex-wrap items-start gap-4">
      <div class="w-12 h-12 rounded-full bg-elevated flex items-center justify-center text-primary text-base font-semibold flex-shrink-0">
        {user.avatar}
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2 mb-1">
          <h2 class="text-xl font-semibold text-primary">{user.name}</h2>
          <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full" style="background: {getStatusColor(user.status)}15; color: {getStatusColor(user.status)};">
            <span class="w-2 h-2 rounded-full" style="background: {getStatusColor(user.status)};"></span>
            {getStatusLabel(user.status, 'admin')}
          </span>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full" style="background: {getTierColor(user.kycTier)}15; color: {getTierColor(user.kycTier)};">
            Tier {user.kycTier} — {getKYCTierLabel(user.kycTier)}
          </span>
        </div>
        <p class="text-sm text-muted">{user.email}</p>
        <p class="text-xs text-dim mt-1">Member since {user.joinDate} &bull; Last active {user.lastActive} &bull; {user.country}</p>
      </div>
    </div>
  </div>

  <!-- Info Grid -->
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
    <!-- Account Details -->
    <div class="glass-card p-5">
      <h3 class="text-base font-semibold text-primary mb-4">Account Details</h3>
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">User ID</span>
          <span class="font-mono text-xs text-primary">{user.id}</span>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">KYC Status</span>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full" style="background: {getStatusColor(user.kycStatus)}15; color: {getStatusColor(user.kycStatus)};">
            {getStatusLabel(user.kycStatus, 'admin')}
          </span>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">KYC Tier</span>
          <span class="text-sm text-primary">Tier {user.kycTier} — {getKYCTierLabel(user.kycTier)}</span>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">Total Balance</span>
          <span class="font-mono text-sm text-primary">${user.balanceUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">Transactions</span>
          <span class="font-mono text-sm text-primary">{user.transactionCount}</span>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">Join Date</span>
          <span class="text-sm text-primary">{user.joinDate}</span>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span class="text-sm text-muted">Last Active</span>
          <span class="text-sm text-primary">{user.lastActive}</span>
        </div>
        <div class="divider"></div>
        <!-- Buy Crypto Access -->
        <div class="flex items-center justify-between py-2">
          <div>
            <p class="text-xs text-dim">Buy Crypto</p>
            <p class="text-sm text-primary">{user.buyCryptoEnabled ? 'Enabled' : 'Disabled'}</p>
          </div>
          <button
            type="button"
            aria-label="{user.buyCryptoEnabled ? 'Disable' : 'Enable'} Buy Crypto for {user.name}"
            class="relative inline-flex h-5 w-10 items-center rounded-full transition-colors {user.buyCryptoEnabled ? 'bg-success' : 'bg-muted-15'}"
            onclick={async () => {
              const ok = await callAction('toggleBuyCrypto', { enabled: String(!user.buyCryptoEnabled) });
              if (ok) addToast(`Buy Crypto ${user.buyCryptoEnabled ? 'disabled' : 'enabled'} for ${user.name}`, 'success');
            }}
          >
            <span class="inline-block h-4 w-4 transform rounded-full bg-inverted transition-transform {user.buyCryptoEnabled ? 'translate-x-5' : 'translate-x-0.5'}"></span>
          </button>
        </div>
        <div class="divider"></div>
        <div class="flex items-center justify-between py-2">
          <span class="text-sm text-muted">Role</span>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full {
            user.role === 'super_admin' ? 'bg-accent-15 text-accent' :
            user.role === 'admin' ? 'bg-success-15 text-success' :
            'bg-muted-15 text-muted'
          }">
            {user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : 'User'}
          </span>
        </div>
      </div>
    </div>

    <!-- Admin Actions -->
    <div class="glass-card p-5">
      <h3 class="text-base font-semibold text-primary mb-4">Admin Actions</h3>
      <div class="space-y-3">
        {#if user.status === 'active'}
          <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={suspendUser}>
            <Ban size={16} class="text-warn" />
            <span>Suspend Account</span>
          </button>
        {:else if user.status === 'suspended'}
          <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={activateUser}>
            <CheckCircle size={16} class="text-success" />
            <span>Reactivate Account</span>
          </button>
        {:else if user.status === 'pending'}
          <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={activateUser}>
            <CheckCircle size={16} class="text-success" />
            <span>Approve Account</span>
          </button>
        {:else if user.status === 'banned'}
          <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={activateUser}>
            <CheckCircle size={16} class="text-success" />
            <span>Unban Account</span>
          </button>
        {/if}

        {#if user.status !== 'banned'}
          <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={banUser}>
            <Ban size={16} class="text-danger" />
            <span>Ban Account</span>
          </button>
        {/if}

        <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={resetPassword}>
          <Key size={16} class="text-muted" />
          <span>Reset Password</span>
        </button>

        <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={viewTransactions}>
          <ArrowLeftRight size={16} class="text-muted" />
          <span>View Transactions</span>
        </button>

        <a href="/admin/users/{user.id}/wallets" class="btn-ghost w-full text-left flex items-center gap-3 text-sm">
          <Wallet size={16} class="text-accent" />
          <span>View Wallets</span>
        </a>

        <a href="/admin/users/{user.id}/kyc" class="btn-ghost w-full text-left flex items-center gap-3 text-sm">
          <ShieldCheck size={16} class="text-accent" />
          <span>View KYC</span>
        </a>

        {#if isSuperAdmin && user.id !== $page.data?.profile?.userId && user.role !== 'super_admin'}
          <div class="border-t border-white-6 my-1"></div>
          {#if user.role === 'admin'}
            <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={async () => {
              const ok = await callAction('toggleAdmin', { role: 'user' });
              if (ok) addToast(`${user.name} is no longer an admin`, 'info');
            }}>
              <Users size={16} class="text-danger" />
              <span>Remove Admin</span>
            </button>
          {:else}
            <button class="btn-ghost w-full text-left flex items-center gap-3 text-sm" onclick={async () => {
              const ok = await callAction('toggleAdmin', { role: 'admin' });
              if (ok) addToast(`${user.name} is now an admin`, 'success');
            }}>
              <Users size={16} class="text-success" />
              <span>Make Admin</span>
            </button>
          {/if}
        {/if}

        {#if user.kycStatus === 'pending'}
          <div class="divider"></div>
          <button class="btn-gold w-full text-sm" onclick={approveKYC}>
            Approve KYC
          </button>
          <button class="btn-ghost w-full text-sm text-danger" onclick={rejectKYC}>
            Reject KYC
          </button>
        {/if}
      </div>
    </div>
  </div>
</div>
