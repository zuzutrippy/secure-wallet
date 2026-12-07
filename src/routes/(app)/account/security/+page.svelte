<!-- src/routes/(app)/account/security/+page.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { deserialize } from '$app/forms';
  import { authClient } from '$lib/auth-client';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import OtpInput from '$lib/components/shared/OtpInput.svelte';
  import { addToast } from '$lib/stores/toastStore';
  import { toString as qrToSvg } from 'qrcode';
  import { Copy, Check, Link, Unlink, Wallet } from 'lucide-svelte';
  import { parseUserAgent, formatSessionDate } from '$lib/utils/sessionUtils';

  let { data } = $props();

  let changingPassword = $state(false);
  let currentPw = $state('');
  let newPw = $state('');
  let confirmPw = $state('');
  let pwError = $state('');
  let pwSubmitting = $state(false);

  // ===== 2FA Setup state =====
  let setupStep = $state<'idle' | 'password' | 'qr' | 'backup' | 'disable'>('idle');
  let setupPassword = $state('');
  let totpURI = $state('');
  let qrSvg = $state('');
  let backupCodes = $state<string[]>([]);
  let backupConfirmed = $state(false);
  let setupError = $state('');
  let setupSubmitting = $state(false);
  let copiedURI = $state(false);

  // ===== Connected Accounts =====
  let linkingProvider = $state<string | null>(null);
  let linkError = $state('');
  let ethLinking = $state(false);

  // ===== Backup Codes =====
  let showBackupCodes = $state(false);
  let regeneratingCodes = $state(false);
  let regeneratedCodes = $state<string[]>([]);
  let backupPassword = $state('');
  let backupError = $state('');

  // ===== Active Sessions =====
  let sessions = $state<Array<{
    id: string;
    token: string;
    userAgent: string;
    ipAddress: string;
    createdAt: string;
    expiresAt: string;
    isCurrent: boolean;
  }>>([]);
  let sessionsLoading = $state(true);
  let revokingSession = $state<string | null>(null);
  let revokingAll = $state(false);

  async function linkSocial(provider: 'google' | 'apple') {
    linkingProvider = provider;
    linkError = '';
    try {
      await authClient.linkSocial({
        provider,
        callbackURL: '/account/security'
      });
    } catch (err) {
      linkError = `Failed to link ${provider === 'google' ? 'Google' : 'Apple'} account`;
      console.error(`[security] link ${provider} failed`, err);
    } finally {
      linkingProvider = null;
    }
  }

  async function unlinkAccount(provider: 'google' | 'apple') {
    linkError = '';
    try {
      const result = await authClient.unlinkAccount({ providerId: provider });
      if (result?.error) {
        linkError = result.error.message ?? 'Failed to unlink account';
      } else {
        await invalidateAll();
        addToast(`${provider === 'google' ? 'Google' : 'Apple'} account unlinked`, 'success');
      }
    } catch {
      linkError = 'Failed to unlink account';
    }
  }

  async function linkEthereumWallet() {
    ethLinking = true;
    linkError = '';

    try {
      if (typeof window === 'undefined' || !window.ethereum) {
        linkError = 'No Ethereum wallet detected. Install MetaMask to continue.';
        return;
      }

      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts'
      })) as string[];

      if (!accounts || accounts.length === 0) {
        linkError = 'Wallet connection was rejected';
        return;
      }

      const walletAddr = accounts[0];
      const chainIdHex = (await window.ethereum.request({ method: 'eth_chainId' })) as string;
      const chainId = parseInt(chainIdHex, 16);

      const nonceResult = await authClient.siwe.nonce({ walletAddress: walletAddr, chainId });
      if (nonceResult.error || !nonceResult.data) {
        linkError = 'Failed to generate verification challenge';
        return;
      }

      const domain = window.location.host;
      const origin = window.location.origin;
      const nonce = nonceResult.data.nonce;
      const issuedAt = new Date().toISOString();

      const message = [
        `${domain} wants you to sign in with your Ethereum account:`,
        walletAddr,
        '',
        `Link wallet to ${PUBLIC_APP_NAME || 'App Name'}.`,
        '',
        `URI: ${origin}`,
        `Version: 1`,
        `Chain ID: ${chainId}`,
        `Nonce: ${nonce}`,
        `Issued At: ${issuedAt}`
      ].join('\n');

      const signature = (await window.ethereum.request({
        method: 'personal_sign',
        params: [message, walletAddr]
      })) as string;

      const verifyResult = await authClient.siwe.verify({
        message,
        signature,
        walletAddress: walletAddr,
        chainId
      });

      if (verifyResult.error) {
        linkError = verifyResult.error.message ?? 'Wallet verification failed';
        return;
      }

      await invalidateAll();
      addToast('Ethereum wallet connected', 'success');
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code === 4001) {
        linkError = 'Signature request was rejected';
      } else {
        linkError = 'Wallet connection failed. Please try again.';
        console.error('[security] linkEthereumWallet error:', err);
      }
    } finally {
      ethLinking = false;
    }
  }

  async function startEnabling2FA() {
    setupStep = 'password';
    setupError = '';
    setupPassword = '';
  }

  async function startDisabling2FA() {
    setupStep = 'disable';
    setupError = '';
    setupPassword = '';
  }

  async function enableWithPassword() {
    if (!setupPassword) {
      setupError = 'Password is required';
      return;
    }
    setupSubmitting = true;
    setupError = '';

    try {
      const result = await authClient.twoFactor.enable({ password: setupPassword });

      if (result.error) {
        setupError = result.error.message ?? 'Failed to enable 2FA';
        return;
      }

      totpURI = result.data?.totpURI ?? '';
      backupCodes = result.data?.backupCodes ?? [];
      backupConfirmed = false;

      if (totpURI) {
        try {
          // qrToSvg requires literal colors; dark → --text-primary, light → --surface-body
          qrSvg = await qrToSvg(totpURI, { type: 'svg', margin: 1, width: 200, color: { dark: '#F7F3F1', light: '#0F1A2E' } });
        } catch {
          qrSvg = '';
        }
      }
      setupStep = 'qr';
    } catch {
      setupError = 'An error occurred';
    } finally {
      setupSubmitting = false;
    }
  }

  async function verifyAndCompleteSetup(code: string) {
    setupSubmitting = true;
    setupError = '';

    try {
      const result = await authClient.twoFactor.verifyTotp({ code });
      if (result.error) {
        setupError = 'Invalid code. Please try again.';
      } else {
        await invalidateAll();
        setupStep = 'backup';
        addToast('Two-factor authentication enabled', 'success');
      }
    } catch {
      setupError = 'Verification failed';
    } finally {
      setupSubmitting = false;
    }
  }

  async function finishBackupStep() {
    setupStep = 'idle';
    backupCodes = [];
    setupPassword = '';
    totpURI = '';
    qrSvg = '';
    backupConfirmed = false;
  }

  async function disable2FA() {
    if (!setupPassword) {
      setupError = 'Password is required';
      return;
    }
    setupSubmitting = true;
    setupError = '';

    try {
      const result = await authClient.twoFactor.disable({ password: setupPassword });
      if (result.error) {
        setupError = result.error.message ?? 'Failed to disable 2FA';
      } else {
        await invalidateAll();
        setupStep = 'idle';
        setupPassword = '';
        addToast('Two-factor authentication disabled', 'success');
      }
    } catch {
      setupError = 'An error occurred';
    } finally {
      setupSubmitting = false;
    }
  }

  function copyURI() {
    if (!totpURI) return;
    navigator.clipboard.writeText(totpURI).then(() => {
      copiedURI = true;
      setTimeout(() => (copiedURI = false), 2000);
    });
  }

  function cancelSetup() {
    setupStep = 'idle';
    setupPassword = '';
    setupError = '';
    backupCodes = [];
    totpURI = '';
    qrSvg = '';
  }

  // ===== Backup Code Functions =====
  async function regenerateBackupCodes() {
    if (!backupPassword) {
      backupError = 'Password is required';
      return;
    }
    regeneratingCodes = true;
    backupError = '';
    try {
      const result = await authClient.twoFactor.generateBackupCodes({ password: backupPassword });
      if (result.error) {
        backupError = result.error.message ?? 'Failed to generate backup codes';
      } else {
        regeneratedCodes = result.data?.backupCodes ?? [];
        backupPassword = '';
      }
    } catch {
      backupError = 'An error occurred';
    } finally {
      regeneratingCodes = false;
    }
  }

  function closeBackupCodes() {
    showBackupCodes = false;
    regeneratedCodes = [];
    backupPassword = '';
    backupError = '';
  }

  // ===== Session Functions =====
  async function loadSessions() {
      sessionsLoading = true;
      try {
        const result = await authClient.listSessions();
        if (result.data) {
          const deviceMap = new Map<string, typeof sessions[0]>();
          for (const s of result.data as any[]) {
            const ua = s.userAgent ?? 'Unknown';
            const ip = s.ipAddress ?? 'Unknown';
            const key = `${ip}::${ua}`;
            const existing = deviceMap.get(key);
            if (!existing || s.isCurrent || new Date(s.createdAt) > new Date(existing.createdAt)) {
              deviceMap.set(key, {
                id: s.id, token: s.token, userAgent: ua, ipAddress: ip,
                createdAt: s.createdAt, expiresAt: s.expiresAt, isCurrent: s.isCurrent ?? false
              });
            }
          }
          sessions = [...deviceMap.values()].sort((a, b) =>
            a.isCurrent ? -1 : b.isCurrent ? 1 : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
      } catch { sessions = []; }
      finally { sessionsLoading = false; }
    }

  async function revokeSession(token: string) {
    revokingSession = token;
    try {
      await authClient.revokeSession({ token });
      sessions = sessions.filter((s) => s.token !== token);
      addToast('Session revoked', 'success');
    } catch {
      addToast('Failed to revoke session', 'error');
    } finally {
      revokingSession = null;
    }
  }

  async function revokeAllOtherSessions() {
    revokingAll = true;
    try {
      await authClient.revokeSessions();
      sessions = sessions.filter((s) => s.isCurrent);
      addToast('All other sessions revoked', 'success');
    } catch {
      addToast('Failed to revoke sessions', 'error');
    } finally {
      revokingAll = false;
    }
  }

  onMount(() => {
    loadSessions();
  });

  async function submitPasswordChange(e: Event) {
    e.preventDefault();
    pwError = '';
    pwSubmitting = true;
    const body = new FormData();
    body.set('currentPassword', currentPw);
    body.set('newPassword', newPw);
    body.set('confirmPassword', confirmPw);
    try {
      const response = await fetch('/account/security?/changePassword', { method: 'POST', body });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        addToast('Password changed successfully', 'success');
        changingPassword = false;
        currentPw = newPw = confirmPw = '';
      } else {
        const data = result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
        pwError = data?.error ?? 'Failed to change password';
      }
    } catch {
      pwError = 'Network error';
    } finally {
      pwSubmitting = false;
    }
  }
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Security & Privacy</h1>

  <div class="max-w-2xl space-y-4">
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-medium text-primary">Password</p>
          <p class="text-xs text-dim mt-0.5">Change your account password</p>
        </div>
        {#if !changingPassword}
          <button type="button" class="btn-gold-outline text-xs !py-1.5 !px-3" onclick={() => changingPassword = true}>Change</button>
        {/if}
      </div>

      {#if changingPassword}
        <form class="mt-4 space-y-3 fade-section" onsubmit={submitPasswordChange}>
          <div>
            <label for="cur-pw" class="stat-label block mb-1.5">Current Password</label>
            <input id="cur-pw" type="password" class="input-dark text-sm w-full" bind:value={currentPw} required />
          </div>
          <div>
            <label for="new-pw" class="stat-label block mb-1.5">New Password</label>
            <input id="new-pw" type="password" class="input-dark search-field-padding text-sm w-full" bind:value={newPw} required minlength="6" />
          </div>
          <div>
            <label for="conf-pw" class="stat-label block mb-1.5">Confirm New Password</label>
            <input id="conf-pw" type="password" class="input-dark search-field-padding text-sm w-full" bind:value={confirmPw} required minlength="6" />
          </div>
          {#if pwError}
            <p class="text-sm text-danger">{pwError}</p>
          {/if}
          <div class="flex gap-2">
            <button type="button" class="btn-ghost text-sm" disabled={pwSubmitting} onclick={() => { changingPassword = false; currentPw = newPw = confirmPw = ''; pwError = ''; }}>Cancel</button>
            <button type="submit" class="btn-gold text-sm" disabled={pwSubmitting || !currentPw || !newPw || !confirmPw}>
              {pwSubmitting ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      {/if}
    </div>

    <!-- ===== Two-Factor Authentication ===== -->
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-medium text-primary">Two-Factor Authentication</p>
          <p class="text-xs text-dim mt-0.5">{data.security.twoFactorEnabled ? 'Currently enabled' : 'Currently disabled'}</p>
        </div>
        {#if setupStep === 'idle'}
          {#if data.security.twoFactorEnabled}
            <button type="button" class="btn-gold-outline text-xs !py-1.5 !px-3" onclick={startDisabling2FA}>Disable</button>
          {:else}
            <button type="button" class="btn-gold-outline text-xs !py-1.5 !px-3" onclick={startEnabling2FA}>Enable</button>
          {/if}
        {/if}
      </div>

      {#if setupStep === 'password'}
        <div class="mt-4 space-y-3 fade-section">
          <p class="text-xs text-muted">Confirm your password to enable two-factor authentication.</p>
          <input type="password" class="input-dark text-sm w-full" placeholder="Current password"
                 bind:value={setupPassword}
                 onkeydown={(e) => e.key === 'Enter' && enableWithPassword()} />
          {#if setupError}
            <p class="text-sm text-danger">{setupError}</p>
          {/if}
          <div class="flex gap-2">
            <button type="button" class="btn-ghost text-sm" disabled={setupSubmitting} onclick={cancelSetup}>Cancel</button>
            <button type="button" class="btn-gold text-sm" disabled={setupSubmitting || !setupPassword} onclick={enableWithPassword}>
              {setupSubmitting ? 'Continuing…' : 'Continue'}
            </button>
          </div>
        </div>
      {:else if setupStep === 'qr'}
        <div class="mt-4 space-y-4 fade-section">
          <p class="text-xs text-muted">Scan the QR code below with your authenticator app (Google Authenticator, Authy, 1Password, etc.) and enter the 6-digit code it generates to verify.</p>

          {#if qrSvg}
            <div class="flex justify-center">
              <div class="p-3 bg-navy-800-80 border border-accent-15 rounded-lg">
                {@html qrSvg}
              </div>
            </div>
          {/if}

          <div class="space-y-1">
            <p class="text-[11px] text-dim">Can't scan? Copy this URI manually:</p>
            <div class="flex gap-2">
              <input type="text" readonly class="input-dark text-xs w-full font-mono" value={totpURI} />
              <button type="button" class="btn-gold-outline text-xs !py-1.5 !px-3" onclick={copyURI} aria-label="Copy URI">
                {#if copiedURI}<Check size={14} />{:else}<Copy size={14} />{/if}
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <p class="text-xs text-primary">Enter the code from your authenticator app:</p>
            <OtpInput digits={6} disabled={setupSubmitting} onComplete={verifyAndCompleteSetup} />
          </div>

          {#if setupError}
            <p class="text-sm text-danger text-center">{setupError}</p>
          {/if}

          <div class="flex justify-center">
            <button type="button" class="btn-ghost text-sm" disabled={setupSubmitting} onclick={cancelSetup}>Cancel</button>
          </div>
        </div>
      {:else if setupStep === 'backup'}
        <div class="mt-4 space-y-4 fade-section">
          <div>
            <p class="text-sm font-medium text-primary">Save your backup codes</p>
            <p class="text-xs text-muted mt-0.5">Store these codes somewhere safe. Each can be used once if you lose access to your authenticator.</p>
          </div>

          {#if backupCodes.length > 0}
            <div class="grid grid-cols-2 gap-2 p-3 bg-navy-800-80 border border-accent-15 rounded-lg">
              {#each backupCodes as code}
                <code class="text-xs font-mono text-accent tracking-wider">{code}</code>
              {/each}
            </div>
          {/if}

          <label class="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input type="checkbox" bind:checked={backupConfirmed} />
            I've saved these backup codes in a safe place
          </label>

          <div class="flex justify-end">
            <button type="button" class="btn-gold text-sm" disabled={!backupConfirmed} onclick={finishBackupStep}>Done</button>
          </div>
        </div>
      {:else if setupStep === 'disable'}
        <div class="mt-4 space-y-3 fade-section">
          <p class="text-xs text-muted">Confirm your password to disable two-factor authentication.</p>
          <input type="password" class="input-dark text-sm w-full" placeholder="Current password"
                 bind:value={setupPassword}
                 onkeydown={(e) => e.key === 'Enter' && disable2FA()} />
          {#if setupError}
            <p class="text-sm text-danger">{setupError}</p>
          {/if}
          <div class="flex gap-2">
            <button type="button" class="btn-ghost text-sm" disabled={setupSubmitting} onclick={cancelSetup}>Cancel</button>
            <button type="button" class="btn-gold text-sm" disabled={setupSubmitting || !setupPassword} onclick={disable2FA}>
              {setupSubmitting ? 'Disabling…' : 'Disable 2FA'}
            </button>
          </div>
        </div>
      {/if}
    </div>

    <!-- ===== Connected Accounts ===== -->
    <div class="glass-card p-4 space-y-3">
      <div>
        <p class="text-sm font-medium text-primary">Connected Accounts</p>
        <p class="text-xs text-dim mt-0.5">Link external accounts for faster sign-in</p>
      </div>

      {#if linkError}
        <div class="rounded-lg px-3 py-2 bg-danger-8 border border-danger-20">
          <p class="text-xs text-danger">{linkError}</p>
        </div>
      {/if}

      <!-- Google -->
      <div class="flex items-center justify-between py-2.5 border-b border-white-3">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-white-3 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
          </div>
          <div>
            <p class="text-sm text-primary">Google</p>
            <p class="text-xs text-dim">{data.connectedAccounts.google ? 'Connected' : 'Not connected'}</p>
          </div>
        </div>
        {#if data.connectedAccounts.google}
          <button type="button"
                  class="btn-ghost text-xs !py-1.5 !px-3 flex items-center gap-1.5 text-danger hover:text-danger-light"
                  onclick={() => unlinkAccount('google')}>
            <Unlink size={12} />
            Unlink
          </button>
        {:else}
          <button type="button"
                  class="btn-gold-outline text-xs !py-1.5 !px-3 flex items-center gap-1.5"
                  disabled={linkingProvider === 'google'}
                  onclick={() => linkSocial('google')}>
            <Link size={12} />
            {linkingProvider === 'google' ? 'Linking…' : 'Link'}
          </button>
        {/if}
      </div>

      <!-- Apple -->
      <div class="flex items-center justify-between py-2.5 border-b border-white-3">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-white-3 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24"  fill="currentColor">
              <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.32 2.32-2.14 4.45-3.74 4.25z"/>
            </svg>
          </div>
          <div>
            <p class="text-sm text-primary">Apple</p>
            <p class="text-xs text-dim">{data.connectedAccounts.apple ? 'Connected' : 'Not connected'}</p>
          </div>
        </div>
        {#if data.connectedAccounts.apple}
          <button type="button"
                  class="btn-ghost text-xs !py-1.5 !px-3 flex items-center gap-1.5 text-danger hover:text-danger-light"
                  onclick={() => unlinkAccount('apple')}>
            <Unlink size={12} />
            Unlink
          </button>
        {:else}
          <button type="button"
                  class="btn-gold-outline text-xs !py-1.5 !px-3 flex items-center gap-1.5"
                  disabled={linkingProvider === 'apple'}
                  onclick={() => linkSocial('apple')}>
            <Link size={12} />
            {linkingProvider === 'apple' ? 'Linking…' : 'Link'}
          </button>
        {/if}
      </div>

      <!-- Ethereum -->
      <div class="flex items-center justify-between py-2.5">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-white-3 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M12 1.5L5.5 12.25L12 16.5L18.5 12.25L12 1.5Z" fill="#627EEA" opacity="0.6"/>
              <path d="M12 1.5L5.5 12.25L12 9.75L12 1.5Z" fill="#627EEA"/>
              <path d="M12 9.75L5.5 12.25L12 16.5L12 9.75Z" fill="#3C5CD4"/>
              <path d="M12 17.75L5.5 13.5L12 22.5L18.5 13.5L12 17.75Z" fill="#627EEA"/>
              <path d="M12 17.75L5.5 13.5L12 22.5L12 17.75Z" fill="#627EEA" opacity="0.8"/>
              <path d="M12 17.75L18.5 13.5L12 22.5L12 17.75Z" fill="#3C5CD4" opacity="0.8"/>
            </svg>
          </div>
          <div>
            <p class="text-sm text-primary">Ethereum Wallet</p>
            {#if data.connectedAccounts.ethereum}
              <p class="text-xs text-dim font-mono">
                {data.connectedAccounts.ethereumAddress?.slice(0, 6)}…{data.connectedAccounts.ethereumAddress?.slice(-4)}
              </p>
            {:else}
              <p class="text-xs text-dim">Not connected</p>
            {/if}
          </div>
        </div>
        {#if data.connectedAccounts.ethereum}
          <div class="flex items-center gap-1.5">
            <Wallet size={12} class="text-success" />
            <span class="text-xs text-success font-medium">Connected</span>
          </div>
        {:else}
          <button type="button"
                  class="btn-gold-outline text-xs !py-1.5 !px-3 flex items-center gap-1.5"
                  disabled={ethLinking}
                  onclick={linkEthereumWallet}>
            <Wallet size={12} />
            {ethLinking ? 'Connecting…' : 'Connect'}
          </button>
        {/if}
      </div>
    </div>

    <!-- ===== Backup Codes ===== -->
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-medium text-primary">Backup Codes</p>
          <p class="text-xs text-dim mt-0.5">
            {#if data.security.twoFactorEnabled}
              Recovery codes for account access if you lose your authenticator
            {:else}
              Enable two-factor authentication to generate backup codes
            {/if}
          </p>
        </div>
        {#if data.security.twoFactorEnabled && !showBackupCodes}
          <button type="button" class="btn-gold-outline text-xs !py-1.5 !px-3" onclick={() => (showBackupCodes = true)}>
            Regenerate
          </button>
        {/if}
      </div>

      {#if showBackupCodes}
        <div class="mt-4 space-y-3 fade-section">
          {#if regeneratedCodes.length > 0}
            <div>
              <p class="text-xs text-muted mb-2">Save these codes somewhere safe. Each can be used once.</p>
              <div class="grid grid-cols-2 gap-2 p-3 bg-navy-800-80 border border-accent-15 rounded-lg">
                {#each regeneratedCodes as code}
                  <code class="text-xs font-mono text-accent tracking-wider">{code}</code>
                {/each}
              </div>
            </div>
            <div class="flex justify-end">
              <button type="button" class="btn-gold text-sm" onclick={closeBackupCodes}>Done</button>
            </div>
          {:else}
            <p class="text-xs text-muted">Confirm your password to generate new backup codes. This will invalidate any previously generated codes.</p>
            <input type="password" class="input-dark text-sm w-full" placeholder="Current password"
                   bind:value={backupPassword}
                   onkeydown={(e) => e.key === 'Enter' && regenerateBackupCodes()} />
            {#if backupError}
              <p class="text-sm text-danger">{backupError}</p>
            {/if}
            <div class="flex gap-2">
              <button type="button" class="btn-ghost text-sm" onclick={closeBackupCodes}>Cancel</button>
              <button type="button" class="btn-gold text-sm" disabled={regeneratingCodes || !backupPassword} onclick={regenerateBackupCodes}>
                {regeneratingCodes ? 'Generating…' : 'Generate Codes'}
              </button>
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- ===== Active Sessions ===== -->
    <div class="glass-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-medium text-primary">Active Sessions</p>
          <p class="text-xs text-dim mt-0.5">Devices currently signed into your account</p>
        </div>
        {#if sessions.length > 1}
          <button type="button"
                  class="btn-ghost text-xs !py-1.5 !px-3 text-danger hover:text-danger-light"
                  disabled={revokingAll}
                  onclick={revokeAllOtherSessions}>
            {revokingAll ? 'Revoking…' : 'Revoke All Others'}
          </button>
        {/if}
      </div>

      {#if sessionsLoading}
        <div class="flex items-center justify-center py-4 gap-2">
          <div class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
          <span class="text-xs text-dim">Loading sessions…</span>
        </div>
      {:else if sessions.length === 0}
        <p class="text-xs text-dim py-2">No active sessions found</p>
      {:else}
        <div class="space-y-2">
          {#each sessions as session (session.id)}
            <div class="flex items-center justify-between py-2.5 px-3 rounded-lg {session.isCurrent ? 'bg-success-6 border border-success-15' : 'bg-white-2 border border-white-4'}">
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <p class="text-sm text-primary">{parseUserAgent(session.userAgent)}</p>
                  {#if session.isCurrent}
                    <span class="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-success-15 text-success">
                      This device
                    </span>
                  {/if}
                </div>
                <p class="text-xs text-dim mt-0.5">
                  {session.ipAddress} &middot; {formatSessionDate(session.createdAt)}
                </p>
              </div>
              {#if !session.isCurrent}
                <button type="button"
                        class="btn-ghost text-xs !py-1 !px-2.5 text-danger hover:text-danger-light flex-shrink-0"
                        disabled={revokingSession === session.token}
                        onclick={() => revokeSession(session.token)}>
                  {revokingSession === session.token ? '…' : 'Revoke'}
                </button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
