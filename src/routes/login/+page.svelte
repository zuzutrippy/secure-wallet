<!-- src/routes/login/+page.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { enhance } from '$app/forms';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { authClient } from '$lib/auth-client';
  import { PUBLIC_APP_NAME } from '$env/static/public';
  import OtpInput from '$lib/components/shared/OtpInput.svelte';
  import { Mail, Lock, Eye, EyeOff, ArrowRight, Shield, ChevronLeft, Ban } from 'lucide-svelte';
  
  let { form, data } = $props();

  const accountStatus = $derived(
    form && typeof form === 'object' && 'accountStatus' in form
      ? (form.accountStatus as string)
      : null
  );

  const authError = $derived(data.authError);

  let email = $state(form?.email ?? '');
  let password = $state('');
  let showPassword = $state(false);
  let rememberMe = $state(false);
  let isLoading = $state(false);
  let focusedField = $state<string | null>(null);
  let showTransition = $state(false);
  let transitionTarget = $state('/dashboard');

  let mode = $state<'login' | 'forgot'>('login');
  let forgotEmail = $state('');
  let forgotSubmitting = $state(false);
  let forgotSent = $state(false);
  let forgotError = $state('');

  // ===== Reset password (URL-driven) =====
  let resetMode = $derived($page.url.searchParams.get('reset') === 'true');
  let resetToken = $derived($page.url.searchParams.get('token') ?? '');
  let newPassword = $state('');
  let confirmNewPassword = $state('');
  let showNewPassword = $state(false);
  let resetSubmitting = $state(false);
  let resetSuccess = $state(false);
  let resetError = $state('');

  // ===== 2FA =====
  let twoFactorMode = $state(false);
  let twoFactorVerifying = $state(false);
  let twoFactorError = $state('');
  let twoFactorMethods = $state<string[]>([]);
  let useEmailOtp = $state(false);

  // ===== Ethereum / SIWE =====
  let ethConnecting = $state(false);
  let ethError = $state('');

  // ===== Social sign-in (Google / Apple) =====
  let socialError = $state('');

  let mounted = $state(false);
  onMount(() => {
    requestAnimationFrame(() => {
      mounted = true;
    });
  });

  // Detect 2FA challenge after form action returns
  $effect(() => {
    if ((form as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      twoFactorMode = true;
      const methods = ((form as { twoFactorMethods?: string[] } | null)?.twoFactorMethods) ?? [];
      twoFactorMethods = methods;
      isLoading = false;
      // Default to TOTP if available, else OTP. If only OTP available, send it.
      if (methods.includes('totp')) {
        useEmailOtp = false;
      } else if (methods.includes('otp')) {
        useEmailOtp = true;
        authClient.twoFactor.sendOtp().catch(() => {});
      }
    }
  });

  async function submitForgotPassword() {
    if (!forgotEmail.trim()) {
      forgotError = 'Email address is required';
      return;
    }
    forgotSubmitting = true;
    forgotError = '';

    try {
      await authClient.requestPasswordReset({
        email: forgotEmail.trim(),
        redirectTo: '/login?reset=true'
      });
    } catch {
      // Don't reveal whether the email exists — always show success
    } finally {
      forgotSent = true;
      forgotSubmitting = false;
    }
  }

  function backToLogin() {
    mode = 'login';
    forgotEmail = '';
    forgotSent = false;
    forgotError = '';
  }

  async function submitPasswordReset() {
    if (!newPassword || newPassword.length < 6) {
      resetError = 'Password must be at least 6 characters';
      return;
    }
    if (newPassword !== confirmNewPassword) {
      resetError = 'Passwords do not match';
      return;
    }
    resetSubmitting = true;
    resetError = '';

    try {
      const { error } = await authClient.resetPassword({
        newPassword,
        token: resetToken
      });

      if (error) {
        resetError = error.message ?? 'Failed to reset password. The link may have expired.';
      } else {
        resetSuccess = true;
      }
    } catch {
      resetError = 'An error occurred. Please try again.';
    } finally {
      resetSubmitting = false;
    }
  }

  function backToLoginFromReset() {
    goto('/login', { replaceState: true });
  }

  async function verify2FA(code: string) {
    twoFactorVerifying = true;
    twoFactorError = '';

    try {
      const result = useEmailOtp
        ? await authClient.twoFactor.verifyOtp({ code, trustDevice: true })
        : await authClient.twoFactor.verifyTotp({ code, trustDevice: true });

      if (result.error) {
        twoFactorError = result.error.message ?? 'Invalid code. Please try again.';
      } else {
        showTransition = true;
        transitionTarget = '/dashboard';
        setTimeout(() => goto('/dashboard'), 1200);
      }
    } catch {
      twoFactorError = 'Verification failed. Please try again.';
    } finally {
      twoFactorVerifying = false;
    }
  }

  function toggle2FAMethod() {
    useEmailOtp = !useEmailOtp;
    twoFactorError = '';
    if (useEmailOtp) {
      authClient.twoFactor.sendOtp().catch(() => {});
    }
  }

  function backFrom2FA() {
    twoFactorMode = false;
    twoFactorError = '';
    isLoading = false;
  }

  async function signInWithProvider(provider: 'google' | 'apple') {
    socialError = '';
    ethError = '';
    const label = provider === 'google' ? 'Google' : 'Apple';
    try {
      const result = await authClient.signIn.social({ provider, callbackURL: '/dashboard' });
      if (result?.error) {
        socialError = `No ${label} account linked. Sign in with email first, then connect ${label} from your Security settings.`;
      }
    } catch (err) {
      socialError = `No ${label} account linked. Sign in with email first, then connect ${label} from your Security settings.`;
      console.error(`[login] ${provider} sign-in failed`, err);
    }
  }

  async function signInWithEthereum() {
    ethConnecting = true;
    ethError = '';
    socialError = '';

    try {
      if (typeof window === 'undefined' || !window.ethereum) {
        ethError = 'No Ethereum wallet detected. Install MetaMask to continue.';
        return;
      }

      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts'
      })) as string[];

      if (!accounts || accounts.length === 0) {
        ethError = 'Wallet connection was rejected';
        return;
      }

      const walletAddress = accounts[0];
      const chainIdHex = (await window.ethereum.request({ method: 'eth_chainId' })) as string;
      const chainId = parseInt(chainIdHex, 16);

      const nonceResult = await authClient.siwe.nonce({ walletAddress, chainId });
      if (nonceResult.error || !nonceResult.data) {
        ethError = 'Failed to generate verification challenge';
        return;
      }

      const domain = window.location.host;
      const origin = window.location.origin;
      const nonce = nonceResult.data.nonce;
      const issuedAt = new Date().toISOString();

      const message = [
        `${domain} wants you to sign in with your Ethereum account:`,
        walletAddress,
        '',
        `Sign in to ${PUBLIC_APP_NAME || 'App Name'}.`,
        '',
        `URI: ${origin}`,
        `Version: 1`,
        `Chain ID: ${chainId}`,
        `Nonce: ${nonce}`,
        `Issued At: ${issuedAt}`
      ].join('\n');

      const signature = (await window.ethereum.request({
        method: 'personal_sign',
        params: [message, walletAddress]
      })) as string;

      const verifyResult = await authClient.siwe.verify({
        message,
        signature,
        walletAddress,
        chainId
      });

      if (verifyResult.error) {
        const msg = verifyResult.error.message ?? '';
        ethError = msg.toLowerCase().includes('user') || msg.toLowerCase().includes('not found')
          ? 'No wallet linked to any account. Sign in with email first, then connect your wallet from Security settings.'
          : msg || 'Wallet verification failed';
        return;
      }

      transitionTarget = '/dashboard';
      showTransition = true;
      setTimeout(() => goto('/dashboard'), 1200);
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code === 4001) {
        ethError = 'Signature request was rejected';
      } else {
        ethError = 'Wallet connection failed. Please try again.';
        console.error('[siwe] error:', err);
      }
    } finally {
      ethConnecting = false;
    }
  }
</script>

<svelte:head>
  <title>Login — {PUBLIC_APP_NAME || 'App Name'}.</title>
</svelte:head>

<div class="login-page min-h-screen bg-sidebar flex" class:login-visible={mounted}>

  <!-- ===== LEFT PANEL — Desktop Only ===== -->
  <div class="hide-below-lg-block w-[45%] xl:w-[40%] relative overflow-hidden">
    <!-- Background layers -->
    <div class="absolute inset-0 bg-deep"></div>

    <!-- Concentric rings -->
    <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
      <div class="w-[600px] h-[600px] rounded-full border border-accent-3"></div>
    </div>
    <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
      <div class="w-[400px] h-[400px] rounded-full border border-accent-5"></div>
    </div>
    <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
      <div class="w-[200px] h-[200px] rounded-full border border-accent-8"></div>
    </div>

    <!-- Radial glow -->
    <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-accent-2 blur-[100px]"></div>

    <!-- Dot pattern -->
    <div class="absolute inset-0 hero-pattern opacity-50"></div>

    <!-- Content -->
    <div class="relative z-10 h-full flex flex-col justify-between p-12">
      <!-- Logo top-left -->
      <a href="/" class="flex items-center gap-2.5">
        <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
      </a>

      <!-- Center quote / branding message -->
      <div class="max-w-sm">
        <p class="font-display text-3xl xl:text-4xl font-bold text-primary leading-tight">
          Your wealth,<br/>your control.
        </p>
        <p class="text-dim mt-4 text-sm leading-relaxed">
          Bank-grade security meets modern digital asset management. Access your portfolio from anywhere in the world.
        </p>

        <!-- Trust indicators -->
        <div class="flex items-center gap-5 mt-8">
          <div class="flex items-center gap-2">
            <div class="w-5 h-5 rounded-full bg-success-15 flex items-center justify-center">
              <Shield size={11} class="text-success" />
            </div>
            <span class="text-xs text-dim">SOC 2 Certified</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="w-5 h-5 rounded-full bg-success-15 flex items-center justify-center">
              <Shield size={11} class="text-success" />
            </div>
            <span class="text-xs text-dim">256-bit Encryption</span>
          </div>
        </div>
      </div>

      <!-- Bottom -->
      <p class="text-xs text-faint">&copy; 2026 {PUBLIC_APP_NAME || 'App Name'}.</p>
    </div>
  </div>

  <!-- ===== RIGHT PANEL — Login Form ===== -->
  <div class="flex-1 flex flex-col min-h-screen">

    <!-- Top bar -->
    <div class="flex items-center justify-between p-6 lg:p-8">
      <a href="/" class="flex items-center gap-2 text-sm text-dim hover:text-muted transition-colors">
        <ChevronLeft size={16} />
        <span>Back</span>
      </a>

      <!-- Logo (mobile only — desktop has it in the left panel) -->
      <div class="show-below-lg items-center gap-2">
        <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
      </div>

      <!-- Empty spacer to keep Back button left-aligned and logo centered -->
      <div class="w-[52px]"></div>
    </div>

    <!-- Form area — vertically centered -->
    <div class="flex-1 flex items-center justify-center px-6 pb-12">
      <div class="w-full max-w-sm">

        {#if resetMode && resetToken}
          <!-- ===== RESET PASSWORD FORM ===== -->
          <div class="fade-section">
            {#if resetSuccess}
              <div class="text-center space-y-4">
                <div class="w-16 h-16 rounded-full bg-success-10 flex items-center justify-center mx-auto">
                  <Shield size={32} class="text-success" />
                </div>
                <h2 class="font-display text-xl font-semibold text-primary">Password Updated</h2>
                <p class="text-sm text-muted">Your password has been reset successfully. You can now sign in with your new password.</p>
                <button type="button" class="btn-gold w-full py-3" onclick={backToLoginFromReset}>
                  Sign In
                </button>
              </div>
            {:else}
              <div class="space-y-5">
                <div class="text-center mb-6">
                  <h2 class="font-display text-xl font-semibold text-primary">Set New Password</h2>
                  <p class="text-sm text-muted mt-1">Choose a strong password for your account</p>
                </div>

                {#if resetError}
                  <div class="rounded-lg px-4 py-3 bg-danger-8 border border-danger-20">
                    <p class="text-sm text-danger">{resetError}</p>
                  </div>
                {/if}

                <div class="space-y-4">
                  <div>
                    <label for="new-password" class="stat-label block mb-2">New Password</label>
                    <div class="relative">
                      <Lock size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
                      <input
                        id="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        class="input-dark search-field-padding w-full pl-10 pr-10"
                        placeholder="Enter new password"
                        bind:value={newPassword}
                      />
                      <button type="button"
                              class="absolute right-3 top-1/2 -translate-y-1/2 text-dim hover:text-muted"
                              onclick={() => showNewPassword = !showNewPassword}
                              aria-label="Toggle password visibility">
                        {#if showNewPassword}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label for="confirm-new-password" class="stat-label block mb-2">Confirm Password</label>
                    <div class="relative">
                      <Lock size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
                      <input
                        id="confirm-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        class="input-dark search-field-padding w-full pl-10"
                        placeholder="Confirm new password"
                        bind:value={confirmNewPassword}
                      />
                    </div>
                  </div>
                </div>

                <button type="button" class="btn-gold w-full py-3 flex items-center justify-center gap-2"
                        disabled={resetSubmitting}
                        onclick={submitPasswordReset}>
                  {resetSubmitting ? 'Resetting…' : 'Reset Password'}
                  {#if !resetSubmitting}<ArrowRight size={16} />{/if}
                </button>

                <button type="button" class="w-full text-center text-sm text-dim hover:text-muted transition-colors"
                        onclick={backToLoginFromReset}>
                  Back to sign in
                </button>
              </div>
            {/if}
          </div>

        {:else if twoFactorMode}
          <!-- ===== 2FA VERIFICATION ===== -->
          <div class="fade-section space-y-5">
            <div class="text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-accent-10 flex items-center justify-center mx-auto">
                <Shield size={32} class="text-accent" />
              </div>
              <div>
                <h2 class="font-display text-xl font-semibold text-primary">Two-Factor Verification</h2>
                <p class="text-sm text-muted mt-1">
                  {#if useEmailOtp}
                    Enter the code sent to your email
                  {:else}
                    Enter the code from your authenticator app
                  {/if}
                </p>
              </div>
            </div>

            {#if twoFactorError}
              <div class="rounded-lg px-4 py-3 bg-danger-8 border border-danger-20">
                <p class="text-sm text-danger">{twoFactorError}</p>
              </div>
            {/if}

            <OtpInput
              digits={6}
              disabled={twoFactorVerifying}
              onComplete={verify2FA}
            />

            {#if twoFactorVerifying}
              <p class="text-sm text-muted text-center">Verifying…</p>
            {/if}

            {#if twoFactorMethods.includes('otp') && twoFactorMethods.includes('totp')}
              <button type="button"
                      class="w-full text-center text-sm text-accent hover:text-accent-light transition-colors"
                      onclick={toggle2FAMethod}>
                {useEmailOtp ? 'Use authenticator app instead' : 'Send code to email instead'}
              </button>
            {/if}

            <button type="button"
                    class="w-full text-center text-sm text-dim hover:text-muted transition-colors"
                    onclick={backFrom2FA}>
              Back to sign in
            </button>
          </div>

        {:else if mode === 'login'}
          <div class="fade-section">
            <!-- Heading -->
            <div class="text-center mb-8">
              <h1 class="font-display text-3xl font-bold text-primary">Welcome back</h1>
              <p class="text-muted mt-2 text-sm">Enter your credentials to access your account</p>
            </div>

            {#if accountStatus === 'banned' || authError === 'banned'}
              <div in:fly={{ y: -16, duration: 500, delay: 300 }}
                   class="rounded-lg p-5 mb-6 bg-danger-8 border border-danger-20 text-center space-y-3">
                <div class="w-12 h-12 rounded-full bg-danger-12 flex items-center justify-center mx-auto">
                  <Ban size={20} class="text-danger" />
                </div>
                <h3 class="font-display text-lg text-primary">Account Banned</h3>
                <p class="text-sm text-muted">This account has been permanently banned for violating our terms of service. If you believe this is an error, please contact support.</p>
              </div>
            {:else if accountStatus === 'suspended' || authError === 'suspended'}
              <div in:fly={{ y: -16, duration: 500, delay: 300 }}
                   class="rounded-lg p-5 mb-6 bg-warning-8 border border-warning-20 text-center space-y-3">
                <div class="w-12 h-12 rounded-full bg-warning-12 flex items-center justify-center mx-auto">
                  <Ban size={20} class="text-warn" />
                </div>
                <h3 class="font-display text-lg text-primary">Account Suspended</h3>
                <p class="text-sm text-muted">Your account has been temporarily suspended. Please contact support for assistance.</p>
              </div>
            {/if}

            <!-- Form -->
            <form
              method="POST"
              action="?/login"
              class="space-y-5"
              use:enhance={() => {
                isLoading = true;
                return async ({ result, update }) => {
                  if (
                    result.type === 'success' &&
                    result.data &&
                    typeof (result.data as { redirectTo?: unknown }).redirectTo === 'string'
                  ) {
                    transitionTarget = (result.data as { redirectTo: string }).redirectTo;
                    showTransition = true;

                    setTimeout(() => {
                      goto(transitionTarget);
                    }, 2000);
                  } else {
                    // Either an error OR a 2FA challenge — let the form data update,
                    // then the $effect will detect twoFactorRedirect and switch screens.
                    await update();
                    isLoading = false;
                  }
                };
              }}
            >

              <!-- Email -->
              <div>
                <label for="login-email" class="stat-label block mb-2">Email Address</label>
                <div class="relative group">
                  <Mail size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 {focusedField === 'email' ? 'text-accent' : 'text-dim'}" />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    class="input-dark text-sm w-full search-field-padding"
                    placeholder="you@example.com"
                    bind:value={email}
                    onfocus={() => focusedField = 'email'}
                    onblur={() => focusedField = null}
                  />
                </div>
              </div>

              <!-- Password -->
              <div>
                <div class="flex items-center justify-between mb-2">
                  <label for="login-password" class="stat-label">Password</label>
                  <button type="button" class="text-xs text-accent hover:text-accent-light transition-colors font-medium" onclick={() => (mode = 'forgot')}>
                    Forgot password?
                  </button>
                </div>
                <div class="relative group">
                  <Lock size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 {focusedField === 'password' ? 'text-accent' : 'text-dim'}" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    class="input-dark text-sm w-full search-field-padding pr-11"
                    placeholder="Enter your password"
                    bind:value={password}
                    onfocus={() => focusedField = 'password'}
                    onblur={() => focusedField = null}
                  />
                  <button
                    class="absolute right-3.5 top-1/2 -translate-y-1/2 text-dim hover:text-muted transition-colors"
                    onclick={() => showPassword = !showPassword}
                    type="button"
                    aria-label="Toggle password visibility"
                  >
                    {#if showPassword}
                      <EyeOff size={16} />
                    {:else}
                      <Eye size={16} />
                    {/if}
                  </button>
                </div>
              </div>

              <!-- Remember me -->
              <div class="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  id="remember-me"
                  class="rounded border-white-10 bg-white-3"
                  bind:checked={rememberMe}
                />
                <label for="remember-me" class="text-sm text-muted">Remember me</label>
              </div>

              {#if form?.error}
                <p class="text-sm text-danger">{form.error}</p>
              {/if}

              <!-- Login Button -->
              <button
                type="submit"
                class="btn-gold w-full py-3.5 text-base font-semibold tracking-wide relative overflow-hidden"
                disabled={!email || !password || isLoading}
              >
                {#if isLoading}
                  <div class="flex items-center justify-center gap-2">
                    <div class="w-4 h-4 border-2 border-body border-t-transparent rounded-full animate-spin"></div>
                    <span>Authenticating...</span>
                  </div>
                {:else}
                  <span class="flex items-center justify-center gap-2">
                    Login
                    <ArrowRight size={18} />
                  </span>
                {/if}
              </button>

              <!-- Divider -->
              <div class="flex items-center gap-3 py-1">
                <div class="flex-1 h-px bg-white-5"></div>
                <span class="text-xs text-dim uppercase tracking-wider">or continue with</span>
                <div class="flex-1 h-px bg-white-5"></div>
              </div>

              <!-- Social login error display -->
              {#if ethError || socialError}
                <div class="rounded-lg px-4 py-3 bg-danger-8 border border-danger-20">
                  <p class="text-sm text-danger">{ethError || socialError}</p>
                </div>
              {/if}

              <!-- Social login options -->
              {#if data.providers.google || data.providers.apple}
                <div class="grid gap-3" class:grid-cols-3={data.providers.google && data.providers.apple} class:grid-cols-2={(data.providers.google || data.providers.apple) && !(data.providers.google && data.providers.apple)}>
                  {#if data.providers.google}
                    <button type="button"
                            aria-label="Login with Google"
                            onclick={() => signInWithProvider('google')}
                            class="flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white-6 bg-white-2 hover:border-accent-15 hover:bg-accent-3 transition-all duration-200 text-sm text-muted">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                      </svg>
                      <span class="hide-mobile-inline">Google</span>
                    </button>
                  {/if}
                  {#if data.providers.apple}
                    <button type="button"
                            aria-label="Login with Apple"
                            onclick={() => signInWithProvider('apple')}
                            class="flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white-6 bg-white-2 hover:border-accent-15 hover:bg-accent-3 transition-all duration-200 text-sm text-muted">
                      <svg width="16" height="16" viewBox="0 0 24 24"  fill="currentColor">
                        <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.32 2.32-2.14 4.45-3.74 4.25z"/>
                      </svg>
                      <span class="hide-mobile-inline">Apple</span>
                    </button>
                  {/if}
                  <button type="button"
                          aria-label="Login with Ethereum wallet"
                          disabled={ethConnecting}
                          onclick={signInWithEthereum}
                          class="flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white-6 bg-white-2 hover:border-accent-15 hover:bg-accent-3 transition-all duration-200 text-sm text-muted disabled:opacity-60 disabled:cursor-not-allowed">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M12 1.5L5.5 12.25L12 16.5L18.5 12.25L12 1.5Z" fill="#627EEA" opacity="0.6"/>
                      <path d="M12 1.5L5.5 12.25L12 9.75L12 1.5Z" fill="#627EEA"/>
                      <path d="M12 9.75L5.5 12.25L12 16.5L12 9.75Z" fill="#3C5CD4"/>
                      <path d="M12 17.75L5.5 13.5L12 22.5L18.5 13.5L12 17.75Z" fill="#627EEA"/>
                      <path d="M12 17.75L5.5 13.5L12 22.5L12 17.75Z" fill="#627EEA" opacity="0.8"/>
                      <path d="M12 17.75L18.5 13.5L12 22.5L12 17.75Z" fill="#3C5CD4" opacity="0.8"/>
                    </svg>
                    <span class="hide-mobile-inline">{ethConnecting ? 'Connecting…' : 'Ethereum'}</span>
                  </button>
                </div>
              {:else}
                <button type="button"
                        aria-label="Login with Ethereum wallet"
                        disabled={ethConnecting}
                        onclick={signInWithEthereum}
                        class="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white-6 bg-white-2 hover:border-accent-15 hover:bg-accent-3 transition-all duration-200 text-sm text-muted disabled:opacity-60 disabled:cursor-not-allowed">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M12 1.5L5.5 12.25L12 16.5L18.5 12.25L12 1.5Z" fill="#627EEA" opacity="0.6"/>
                    <path d="M12 1.5L5.5 12.25L12 9.75L12 1.5Z" fill="#627EEA"/>
                    <path d="M12 9.75L5.5 12.25L12 16.5L12 9.75Z" fill="#3C5CD4"/>
                    <path d="M12 17.75L5.5 13.5L12 22.5L18.5 13.5L12 17.75Z" fill="#627EEA"/>
                    <path d="M12 17.75L5.5 13.5L12 22.5L12 17.75Z" fill="#627EEA" opacity="0.8"/>
                    <path d="M12 17.75L18.5 13.5L12 22.5L12 17.75Z" fill="#3C5CD4" opacity="0.8"/>
                  </svg>
                  <span>{ethConnecting ? 'Connecting…' : 'Continue with Ethereum'}</span>
                </button>
              {/if}

            </form>

            <!-- Bottom link -->
            <p class="text-center text-sm text-dim mt-8">
              Don't have an account? <a href="/#signup" class="text-accent hover:text-accent-light font-medium transition-colors">Create one</a>
            </p>
          </div>

        {:else}
          <!-- ===== Forgot password mode ===== -->
          <div class="fade-section space-y-5">
            {#if forgotSent}
              <div class="text-center space-y-3">
                <div class="w-12 h-12 mx-auto rounded-full bg-success-20 flex items-center justify-center">
                  <Mail size={20} class="text-success" />
                </div>
                <h2 class="font-display text-2xl font-bold text-primary">Check your email</h2>
                <p class="text-sm text-muted">
                  If an account exists for <span class="text-primary">{forgotEmail}</span>,
                  we've sent password reset instructions.
                </p>
                <button type="button" class="btn-ghost text-sm mt-4" onclick={backToLogin}>
                  Back to Login
                </button>
              </div>
            {:else}
              <div class="text-center mb-2">
                <h2 class="font-display text-3xl font-bold text-primary">Reset password</h2>
                <p class="text-muted mt-2 text-sm">Enter your email and we'll send reset instructions.</p>
              </div>

              {#if forgotError}
                <p class="text-sm text-danger">{forgotError}</p>
              {/if}

              <div>
                <label for="forgot-email" class="stat-label block mb-2">Email Address</label>
                <div class="relative">
                  <Mail size={16} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
                  <input
                    id="forgot-email"
                    type="email"
                    class="input-dark text-sm w-full search-field-padding"
                    placeholder="you@example.com"
                    bind:value={forgotEmail}
                    onkeydown={(e) => e.key === 'Enter' && submitForgotPassword()}
                  />
                </div>
              </div>

              <button
                type="button"
                class="btn-gold w-full py-3.5 text-base font-semibold tracking-wide"
                disabled={forgotSubmitting || !forgotEmail.trim()}
                onclick={submitForgotPassword}
              >
                {forgotSubmitting ? 'Sending…' : 'Send Reset Link'}
              </button>

              <button type="button" class="btn-ghost w-full text-sm" onclick={backToLogin}>
                Back to Login
              </button>
            {/if}
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<!-- Login transition overlay -->
{#if showTransition}
  <div class="fixed inset-0 z-[100] overlay-bg flex items-center justify-center transition-opacity duration-500">
    <div class="text-center">
      <!-- Animated shield logo -->
      <div class="flex justify-center mb-6">
        <div class="relative">
          <!-- Subtle ring animation
          <div class="absolute inset-0 flex items-center justify-center">
            <div class="w-16 h-16 rounded-full border border-accent-15 animate-[ping_2s_ease-in-out_infinite]">Your piece of mind is our priority</div>
          </div> -->
        </div>
      </div>

      <!-- Brand name -->
      <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>

      <!-- Loading text -->
      <p class="text-sm text-dim animate-pulse">Preparing your portfolio…</p>
    </div>
  </div>
{/if}

<style>
  .login-page {
    opacity: 0;
    transform: translateY(8px);
    transition: opacity 0.4s ease-out, transform 0.4s ease-out;
  }
  .login-visible {
    opacity: 1;
    transform: translateY(0);
  }
</style>
