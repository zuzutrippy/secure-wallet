<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { enhance } from '$app/forms';
  import { PUBLIC_APP_NAME, PUBLIC_WEBSITE_URL } from '$env/static/public';
  import SeoHead from '$lib/components/shared/SeoHead.svelte';

  let { form } = $props();

  /* website domain for display (protocol/trailing slash stripped) */
  const websiteDomain = (PUBLIC_WEBSITE_URL || 'https://example.com').replace(/^https?:\/\//, '').replace(/\/$/, '');

  /* ─── scroll / page state ─── */
  let scrolled = $state(false);
  let leaving  = $state(false);

  /* ─── form fields ─── */
  let firstName       = $state(form?.firstName ?? '');
  let lastName        = $state(form?.lastName  ?? '');
  let email           = $state(form?.email    ?? '');
  let password        = $state('');
  let confirmPassword = $state('');
  let agreed          = $state(false);
  let showPassword    = $state(false);
  let submitting      = $state(false);

  /* ─── UI state ─── */
  let mobileMenuOpen  = $state(false);
  let modalOpen       = $state(false);
  let mobileCtaVisible = $state(false);

  /* ─── password strength ─── */
  const strength = $derived(() => {
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  });

  const strengthLabel = $derived(() => {
    const s = strength();
    if (s === 0) return 'Too short';
    if (s === 1) return 'Weak';
    if (s === 2) return 'Fair';
    if (s === 3) return 'Strong';
    return 'Very strong';
  });

  const strengthColor = $derived(() => {
    const s = strength();
    if (s <= 1) return 'bg-red-500';
    if (s === 2) return 'bg-yellow-500';
    return 'bg-emerald-500';
  });

  /* ─── navigation helpers ─── */
  function navigateToLogin() {
    leaving = true;
    setTimeout(() => goto('/login'), 300);
  }

  function scrollToSignup() {
    document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' });
  }

  /* ─── modal helpers ─── */
  function openModal() {
    modalOpen = true;
    if (typeof document !== 'undefined') document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modalOpen = false;
    if (typeof document !== 'undefined') document.body.style.overflow = '';
  }

  function onModalKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && modalOpen) closeModal();
  }

  function onModalOverlayClick(e: MouseEvent) {
    if (e.target === e.currentTarget) closeModal();
  }

  /* ─── mobile menu ─── */
  function toggleMobileMenu() {
    mobileMenuOpen = !mobileMenuOpen;
  }

  function closeMobileMenu() {
    mobileMenuOpen = false;
  }

  /* ─── mount ─── */
  onMount(() => {
    const handleScroll = () => {
      scrolled = window.scrollY > 50;
      mobileCtaVisible = window.scrollY > 500;
    };
    window.addEventListener('scroll', handleScroll);
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  });
</script>

<SeoHead />

<svelte:window onkeydown={onModalKeydown} />

<div class="landing-page" class:landing-exit={leaving} style="scroll-behavior: smooth; scroll-padding-top: 80px;">

  <!-- ==================== NAVIGATION ==================== -->
  <nav class="fixed top-0 left-0 right-0 z-50 bg-white/95 border-b border-slate-200 backdrop-blur-sm">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex justify-between items-center h-16 lg:h-18 pr-2 overflow-visible">
        <!-- Logo -->
        <div class="flex items-center gap-2">
          <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
        </div>

        <!-- Desktop links -->
        <div class="hidden lg:flex items-center gap-8">
          <a href="#features" class="text-slate-600 hover:text-ocean-500 font-medium text-sm transition-colors duration-200">Features</a>
          <a href="#exchange" class="text-slate-600 hover:text-ocean-500 font-medium text-sm transition-colors duration-200">Exchange</a>
          <a href="#security" class="text-slate-600 hover:text-ocean-500 font-medium text-sm transition-colors duration-200">Security</a>
          <a href="#how-it-works" class="text-slate-600 hover:text-ocean-500 font-medium text-sm transition-colors duration-200">How it works</a>
          <a href="#assets" class="text-slate-600 hover:text-ocean-500 font-medium text-sm transition-colors duration-200">Assets</a>
        </div>

        <!-- Buttons + hamburger -->
        <div class="flex items-center gap-3">
          <button onclick={navigateToLogin} class="hide-below-840 bg-white border border-slate-300 hover:border-ocean-500 hover:text-ocean-500 hover:bg-ocean-50 text-slate-700 font-semibold transition-all duration-200 ease px-4 py-2 rounded-lg text-sm">
            Log in
          </button>
          <a href="#signup" class="bg-ocean-500 hover:bg-ocean-600 text-white font-semibold transition-all duration-200 ease hover:-translate-y-px px-4 py-2 rounded-lg text-sm">
            Open free wallet
          </a>
          <button
            id="menu-toggle"
            class="lg:hidden relative w-11 h-11 shrink-0 rounded-lg hover:bg-slate-50 transition overflow-visible"
            class:active={mobileMenuOpen}
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            type="button"
            onclick={toggleMobileMenu}
          >
            <span id="bar-1"></span>
            <span id="bar-2"></span>
            <span id="bar-3"></span>
          </button>
        </div>
      </div>
    </div>

    <!-- Mobile menu -->
    <div id="mobile-menu" class="lg:hidden border-t border-slate-100 bg-white" class:menu-closed={!mobileMenuOpen}>
      <div class="max-w-7xl mx-auto px-4 py-3 space-y-1">
        <a href="#features" class="block px-4 py-2.5 rounded-lg text-slate-600 font-medium hover:bg-slate-50 transition" onclick={closeMobileMenu}>Features</a>
        <a href="#exchange" class="block px-4 py-2.5 rounded-lg text-slate-600 font-medium hover:bg-slate-50 transition" onclick={closeMobileMenu}>Exchange</a>
        <a href="#security" class="block px-4 py-2.5 rounded-lg text-slate-600 font-medium hover:bg-slate-50 transition" onclick={closeMobileMenu}>Security</a>
        <a href="#how-it-works" class="block px-4 py-2.5 rounded-lg text-slate-600 font-medium hover:bg-slate-50 transition" onclick={closeMobileMenu}>How it works</a>
        <a href="#assets" class="block px-4 py-2.5 rounded-lg text-slate-600 font-medium hover:bg-slate-50 transition" onclick={closeMobileMenu}>Assets</a>
        <div class="pt-2 border-t border-slate-100 mt-2">
          <a href="/login" class="block px-4 py-2.5 rounded-lg text-ocean-700 font-semibold hover:bg-ocean-50 transition" onclick={closeMobileMenu}>Login</a>
        </div>
      </div>
    </div>
  </nav>

  <!-- ==================== HERO ==================== -->
  <section id="hero" class="pt-28 pb-16 lg:pt-36 lg:pb-28 bg-white relative">
    <div class="absolute inset-0 overflow-hidden pointer-events-none">
      <div class="absolute lg:top-1/2 -left-20 -translate-y-1/2 w-[550px] h-[650px] lg:w-[700px] lg:h-[810px] opacity-[0.13]">
        <img src="trd.png" alt="" class="w-full h-full object-cover" style="filter: grayscale(100%) contrast(1.3) brightness(3.1);">
        <div class="absolute inset-0 bg-gradient-to-r from-transparent" style="--tw-gradient-to: rgba(240,249,255,0.95); --tw-gradient-stops: var(--tw-gradient-from), rgba(240,249,255,0.6) var(--tw-gradient-via-position), var(--tw-gradient-to);"></div>
        <div class="absolute inset-0 bg-gradient-to-t from-transparent" style="--tw-gradient-from: rgba(240,249,255,0.8) var(--tw-gradient-from-position); --tw-gradient-to: rgba(240,249,255,0.6); --tw-gradient-stops: var(--tw-gradient-from), transparent var(--tw-gradient-via-position), var(--tw-gradient-to);"></div>
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
      <div class="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">

        <!-- Left: Copy -->
        <div class="max-w-xl">
          <div class="flex items-center gap-3 mb-6">
            <div class="h-px w-8 bg-ocean-400"></div>
            <span class="text-sm font-semibold tracking-wide text-ocean-700 uppercase">Trusted by 2M+ users in 150 countries</span>
          </div>

          <h1 class="text-4xl sm:text-5xl lg:text-[3.25rem] font-bold text-slate-900 leading-[1.15] tracking-tight mb-6">
            Your crypto wallet,<br>now in your browser
          </h1>

          <p class="text-lg text-slate-600 mb-8 leading-relaxed">
            No downloads. No hardware. Send, swap, and stake 500+ assets with bank-grade security — all from a web app that works on any device.
          </p>

          <div class="flex flex-col sm:flex-row gap-3 mb-8">
            <a href="#signup" class="bg-ocean-500 hover:bg-ocean-600 text-white font-semibold transition-all duration-200 ease hover:-translate-y-px px-6 py-3.5 rounded-xl text-base text-center inline-flex items-center justify-center gap-2">
              <span>Open free wallet</span>
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
            </a>
            <a href="#how-it-works" class="bg-white border border-slate-300 hover:border-ocean-500 hover:text-ocean-500 hover:bg-ocean-50 text-slate-700 font-semibold transition-all duration-200 ease px-6 py-3.5 rounded-xl text-base text-center">
              See how it works
            </a>
          </div>

          <div class="flex items-center gap-4 text-sm text-slate-500">
            <div class="flex items-center gap-1.5">
              <svg class="w-4 h-4 text-ocean-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              <span>No credit card</span>
            </div>
            <div class="flex items-center gap-1.5">
              <svg class="w-4 h-4 text-ocean-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              <span>SOC 2 certified</span>
            </div>
            <div class="flex items-center gap-1.5">
              <svg class="w-4 h-4 text-ocean-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              <span>2M+ users</span>
            </div>
          </div>
        </div>

        <!-- Right: Browser mockup -->
        <div class="relative">
          <div class="bg-white rounded-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.12),0_0_0_1px_rgba(0,0,0,0.04)]">
            <!-- Browser chrome -->
            <div class="bg-slate-50 border-b border-slate-100 px-4 py-2.5 flex items-center gap-2">
              <div class="flex gap-1.5">
                <div class="w-2.5 h-2.5 rounded-full bg-slate-300"></div>
                <div class="w-2.5 h-2.5 rounded-full bg-slate-300"></div>
                <div class="w-2.5 h-2.5 rounded-full bg-slate-300"></div>
              </div>
              <div class="flex-1 mx-4">
                <div class="bg-white border border-slate-200 rounded-md px-3 py-1 text-xs text-slate-400 text-center">{websiteDomain}</div>
              </div>
            </div>
            <!-- App content -->
            <div class="p-5 bg-white">
              <div class="flex items-center justify-between mb-6">
                <div>
                  <p class="text-xs text-slate-500 mb-0.5">Total Balance</p>
                  <p class="text-2xl font-bold text-slate-900">$24,856.42</p>
                </div>
                <div class="px-2.5 py-1 rounded-full bg-ocean-50 text-ocean-700 text-xs font-semibold border border-ocean-100">+12.4%</div>
              </div>

              <!-- Chart -->
              <div class="h-28 mb-5 bg-slate-50 rounded-lg p-3 relative">
                <svg class="w-full h-full" viewBox="0 0 300 80" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.2"/>
                      <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <path d="M0,65 Q20,62 40,55 T80,45 T120,48 T160,35 T200,38 T240,28 T280,22 L300,18 L300,80 L0,80 Z" fill="url(#chartGrad)"/>
                  <path class="chart-line" d="M0,65 Q20,62 40,55 T80,45 T120,48 T160,35 T200,38 T240,28 T280,22 T300,18" fill="none" stroke="#0ea5e9" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <div class="absolute top-2 right-2 flex gap-1">
                  <span class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-500">1H</span>
                  <span class="px-1.5 py-0.5 rounded bg-ocean-500 text-white text-[10px]">24H</span>
                  <span class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-500">1W</span>
                </div>
              </div>

              <!-- Asset rows -->
              <div class="space-y-2.5">
                <div class="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div class="flex items-center gap-3">
                    <img src="btc.svg" alt="Bitcoin" class="w-8 h-8">
                    <div>
                      <p class="text-sm font-semibold text-slate-900">Bitcoin</p>
                      <p class="text-xs text-slate-500">0.234 BTC</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="text-sm font-semibold text-slate-900">$18,942</p>
                    <p class="text-xs text-ocean-600">+5.2%</p>
                  </div>
                </div>
                <div class="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div class="flex items-center gap-3">
                    <img src="eth.svg" alt="Ethereum" class="w-8 h-8">
                    <div>
                      <p class="text-sm font-semibold text-slate-900">Ethereum</p>
                      <p class="text-xs text-slate-500">4.12 ETH</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="text-sm font-semibold text-slate-900">$3,856</p>
                    <p class="text-xs text-ocean-600">+8.1%</p>
                  </div>
                </div>
                <div class="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div class="flex items-center gap-3">
                    <img src="sol.svg" alt="Solana" class="w-8 h-8">
                    <div>
                      <p class="text-sm font-semibold text-slate-900">Solana</p>
                      <p class="text-xs text-slate-500">45.2 SOL</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="text-sm font-semibold text-slate-900">$2,058</p>
                    <p class="text-xs text-red-500">-1.2%</p>
                  </div>
                </div>
              </div>

              <!-- Actions -->
              <div class="grid grid-cols-3 gap-2 mt-4">
                <button class="py-2.5 rounded-lg bg-ocean-500 text-white text-sm font-semibold hover:bg-ocean-600 transition">Send</button>
                <button class="py-2.5 rounded-lg bg-royal-500 text-white text-sm font-semibold hover:bg-royal-600 transition">Receive</button>
                <button class="py-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition">Swap</button>
              </div>
            </div>
          </div>

          <!-- Floating metric card -->
          <div class="absolute -bottom-4 -left-4 lg:-left-8 bg-white border border-slate-200 rounded-xl p-4 shadow-lg max-w-[200px]">
            <div class="flex items-center gap-2 mb-1.5">
              <div class="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span class="text-xs font-semibold text-slate-600">Live swap</span>
            </div>
            <p class="text-lg font-bold text-slate-900">0.04% slippage</p>
            <p class="text-xs text-slate-500">Best rate across 12 DEXs</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== TRUST BAR ==================== -->
  <section id="trust" class="py-10 bg-slate-50 border-y border-slate-100">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <p class="text-center text-xs font-semibold text-slate-400 uppercase tracking-wider mb-6">Audited and trusted by</p>
      <div class="grid grid-cols-3 md:grid-cols-6 gap-8 items-center justify-items-center opacity-60 hover:opacity-100 transition-opacity duration-500">
        <span class="font-bold text-slate-700 text-sm">CertiK</span>
        <span class="font-bold text-slate-700 text-sm">Hacken</span>
        <span class="font-bold text-slate-700 text-sm">Trail of Bits</span>
        <span class="font-bold text-slate-700 text-sm">OpenZeppelin</span>
        <span class="font-bold text-slate-700 text-sm">SOC 2</span>
        <span class="font-bold text-slate-700 text-sm">ISO 27001</span>
      </div>
    </div>
  </section>

  <!-- ==================== STATS ==================== -->
  <section id="stats" class="py-14 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
        <div class="text-center">
          <p class="text-3xl lg:text-4xl font-bold text-ocean-900 mb-1">$2.4B+</p>
          <p class="text-sm text-slate-500 font-medium">Assets protected</p>
        </div>
        <div class="text-center">
          <p class="text-3xl lg:text-4xl font-bold text-ocean-900 mb-1">500+</p>
          <p class="text-sm text-slate-500 font-medium">Supported assets</p>
        </div>
        <div class="text-center">
          <p class="text-3xl lg:text-4xl font-bold text-ocean-900 mb-1">99.99%</p>
          <p class="text-sm text-slate-500 font-medium">Uptime SLA</p>
        </div>
        <div class="text-center">
          <p class="text-3xl lg:text-4xl font-bold text-ocean-900 mb-1">150+</p>
          <p class="text-sm text-slate-500 font-medium">Countries</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== FEATURES ==================== -->
  <section id="features" class="py-20 bg-slate-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <!-- Top: portfolio image + copy -->
      <div class="grid lg:grid-cols-2 gap-16 items-center mb-20">
        <div class="order-2 lg:order-1 relative">
          <div class="relative max-w-[400px] mx-auto">
            <img src="img-portfolio.png" alt="Portfolio dashboard showing Ethereum and Bitcoin holdings with performance metrics" class="w-full rounded-2xl shadow-2xl">
            <div class="bg-white border border-slate-200 rounded-xl py-3 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] absolute z-20 bottom-6 -right-4">
              <div class="flex items-center gap-2">
                <div class="w-2 h-2 rounded-full bg-emerald-500"></div>
                <span class="text-xs font-semibold text-slate-900">+5.23% ETH</span>
                <span class="text-[10px] text-slate-500">today</span>
              </div>
            </div>
          </div>
        </div>
        <div class="order-1 lg:order-2">
          <span class="text-xs font-bold tracking-widest text-ocean-600 uppercase">Portfolio</span>
          <h2 class="text-3xl lg:text-4xl font-bold text-slate-900 mt-3 mb-4 tracking-tight">See everything in one place</h2>
          <p class="text-lg text-slate-600 mb-8 leading-relaxed">
            Track your entire portfolio across wallets and exchanges. Real-time P&L, cost-basis tracking, and performance breakdowns by asset class.
          </p>
          <div class="space-y-4">
            <div class="flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center flex-shrink-0">
                <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
              </div>
              <div>
                <h4 class="text-base font-bold text-slate-900 mb-1">Unified dashboard</h4>
                <p class="text-slate-600 text-sm">All your holdings across chains, displayed in a single clean view with real-time price updates.</p>
              </div>
            </div>
            <div class="flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center flex-shrink-0">
                <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>
              </div>
              <div>
                <h4 class="text-base font-bold text-slate-900 mb-1">Performance analytics</h4>
                <p class="text-slate-600 text-sm">Track daily, weekly, and monthly returns. Compare against benchmarks and set custom alerts.</p>
              </div>
            </div>
            <div class="flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-sky-50 flex items-center justify-center flex-shrink-0">
                <svg class="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
              </div>
              <div>
                <h4 class="text-base font-bold text-slate-900 mb-1">Tax-ready exports</h4>
                <p class="text-slate-600 text-sm">Generate comprehensive transaction reports for your accountant in one click. Supports 40+ countries.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom: 6 feature cards -->
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div class="border border-slate-200 hover:border-ocean-200 hover:shadow-[0_4px_20px_rgba(14,165,233,0.08)] hover:-translate-y-0.5 transition-all duration-200 ease rounded-xl bg-white p-6">
          <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center mb-4">
            <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-900 mb-2">Non-custodial security</h3>
          <p class="text-slate-600 text-sm leading-relaxed">Your keys are encrypted locally and never touch our servers. We literally cannot access your funds.</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:shadow-[0_4px_20px_rgba(14,165,233,0.08)] hover:-translate-y-0.5 transition-all duration-200 ease rounded-xl bg-white p-6">
          <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center mb-4">
            <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-900 mb-2">Instant swaps</h3>
          <p class="text-slate-600 text-sm leading-relaxed">Exchange across 500+ assets at the best available rate. Aggregated liquidity from 12 DEXs with 0.04% average slippage.</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:shadow-[0_4px_20px_rgba(14,165,233,0.08)] hover:-translate-y-0.5 transition-all duration-200 ease rounded-xl bg-white p-6">
          <div class="w-10 h-10 rounded-lg bg-sky-50 flex items-center justify-center mb-4">
            <svg class="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-900 mb-2">Web3 & dApps</h3>
          <p class="text-slate-600 text-sm leading-relaxed">Built-in dApp browser, NFT gallery, and direct DeFi protocol access. Connect without leaving the app.</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:shadow-[0_4px_20px_rgba(14,165,233,0.08)] hover:-translate-y-0.5 transition-all duration-200 ease rounded-xl bg-white p-6">
          <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center mb-4">
            <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-900 mb-2">Fiat on-ramp</h3>
          <p class="text-slate-600 text-sm leading-relaxed">Buy crypto with bank cards, Apple Pay, or wire transfers in 50+ currencies. KYC in under 2 minutes.</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:shadow-[0_4px_20px_rgba(14,165,233,0.08)] hover:-translate-y-0.5 transition-all duration-200 ease rounded-xl bg-white p-6">
          <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center mb-4">
            <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-900 mb-2">24/7 support</h3>
          <p class="text-slate-600 text-sm leading-relaxed">Human support team with average response under 3 minutes for premium users. No chatbots.</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:shadow-[0_4px_20px_rgba(14,165,233,0.08)] hover:-translate-y-0.5 transition-all duration-200 ease rounded-xl bg-white p-6">
          <div class="w-10 h-10 rounded-lg bg-sky-50 flex items-center justify-center mb-4">
            <svg class="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-900 mb-2">Multi-chain</h3>
          <p class="text-slate-600 text-sm leading-relaxed">Native support for Ethereum, Solana, Bitcoin, and 15+ L1s and L2s. One wallet, every chain.</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== EXCHANGE ==================== -->
  <section id="exchange" class="bg-[#0b1120] relative py-24 overflow-hidden section-dark">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
      <div class="grid lg:grid-cols-2 gap-16 items-center">
        <div>
          <span class="text-xs font-bold tracking-widest text-ocean-400 uppercase">Exchange</span>
          <h2 class="text-3xl lg:text-4xl font-bold text-white mt-3 mb-4 tracking-tight">Swap assets in seconds, not minutes</h2>
          <p class="text-lg text-slate-400 mb-10 leading-relaxed">
            Our routing engine scans 12 decentralized exchanges to find the best rate for every trade. You see exactly what you'll receive before you confirm.
          </p>

          <div class="grid grid-cols-2 gap-6 mb-10">
            <div class="p-4 rounded-xl bg-white/5 border border-white/10">
              <p class="text-2xl font-bold text-white mb-1">0.04%</p>
              <p class="text-sm text-slate-400">Average slippage</p>
            </div>
            <div class="p-4 rounded-xl bg-white/5 border border-white/10">
              <p class="text-2xl font-bold text-white mb-1">12</p>
              <p class="text-sm text-slate-400">DEXs aggregated</p>
            </div>
            <div class="p-4 rounded-xl bg-white/5 border border-white/10">
              <p class="text-2xl font-bold text-white mb-1">$40</p>
              <p class="text-sm text-slate-400">Average fee saved</p>
            </div>
            <div class="p-4 rounded-xl bg-white/5 border border-white/10">
              <p class="text-2xl font-bold text-white mb-1">&lt;3s</p>
              <p class="text-sm text-slate-400">Average execution</p>
            </div>
          </div>

          <a href="#signup" class="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-ocean-500 text-white font-semibold hover:bg-ocean-400 transition">
            Try a swap
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
          </a>
        </div>

        <div class="relative flex justify-center">
          <div class="relative max-w-[320px]">
            <div class="phone-frame relative bg-[#0f172a] rounded-[40px] p-3 shadow-[0_25px_60px_rgba(0,0,0,0.25),0_0_0_1px_rgba(255,255,255,0.1)]">
              <img src="img-timeline.png" alt="Exchange interface showing ETH to ETC conversion with real-time rates" class="w-full">
            </div>
            <div class="bg-white border border-slate-200 rounded-xl py-3 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] absolute z-20 -bottom-4 -left-8">
              <div class="flex items-center gap-2">
                <div class="w-8 h-8 rounded-full bg-ocean-100 flex items-center justify-center">
                  <span class="text-ocean-700 font-bold text-xs">$</span>
                </div>
                <div>
                  <p class="text-xs font-semibold text-slate-900">$40 saved</p>
                  <p class="text-[10px] text-slate-500">vs. competitor rates</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== SECURITY ==================== -->
  <section id="security" class="py-20 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="grid lg:grid-cols-2 gap-16 items-start">
        <div class="order-2 lg:order-1 relative">
          <div class="bg-white rounded-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.12),0_0_0_1px_rgba(0,0,0,0.04)]">
            <img src="img-upgrade.png" alt="Trading dashboard with candlestick charts and growth analytics" class="w-full">
          </div>
          <div class="bg-white border border-slate-200 rounded-xl py-3 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] absolute z-20 bottom-6 -right-4 lg:right-4">
            <div class="flex items-center gap-2">
              <div class="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span class="text-xs font-semibold text-slate-900">On track</span>
              <span class="text-[10px] text-slate-500">+2.45% monthly</span>
            </div>
          </div>
        </div>

        <div class="order-1 lg:order-2 pt-4">
          <span class="text-xs font-bold tracking-widest text-ocean-600 uppercase">Security</span>
          <h2 class="text-3xl lg:text-4xl font-bold text-slate-900 mt-3 mb-4 tracking-tight">Built so we can't touch your funds</h2>
          <p class="text-lg text-slate-600 mb-8 leading-relaxed">
            Most wallets ask you to trust them. We built ours so trust isn't required. Your private keys are encrypted on your device before they ever reach our servers.
          </p>

          <div class="space-y-6">
            <div class="flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center flex-shrink-0">
                <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <div>
                <h4 class="text-base font-bold text-slate-900 mb-1">Non-custodial by design</h4>
                <p class="text-slate-600 text-sm">You own your keys. We never have access to your funds — technically impossible by architecture, not just policy.</p>
              </div>
            </div>
            <div class="flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-ocean-50 flex items-center justify-center flex-shrink-0">
                <svg class="w-5 h-5 text-ocean-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
              </div>
              <div>
                <h4 class="text-base font-bold text-slate-900 mb-1">$50M insurance coverage</h4>
                <p class="text-slate-600 text-sm">Assets insured against theft and hacking through Lloyd's of London syndicates. Coverage applies even if we fail.</p>
              </div>
            </div>
            <div class="flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-sky-50 flex items-center justify-center flex-shrink-0">
                <svg class="w-5 h-5 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
              </div>
              <div>
                <h4 class="text-base font-bold text-slate-900 mb-1">Quarterly audits</h4>
                <p class="text-slate-600 text-sm">Independent security firms audit our codebase every 90 days. Full reports published publicly — no black boxes.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== HOW IT WORKS ==================== -->
  <section id="how-it-works" class="py-20 bg-slate-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="max-w-2xl mb-12">
        <span class="text-xs font-bold tracking-widest text-ocean-600 uppercase">Get started</span>
        <h2 class="text-3xl lg:text-4xl font-bold text-slate-900 mt-3 mb-4 tracking-tight">From zero to crypto in 60 seconds</h2>
        <p class="text-lg text-slate-600">No downloads. No complex setups. Just open your browser and go.</p>
      </div>

      <div class="grid lg:grid-cols-5 gap-12 items-center">
        <div class="lg:col-span-3">
          <div class="grid md:grid-cols-3 gap-8 relative mb-12">
            <div>
              <div class="w-12 h-12 rounded-xl bg-ocean-500 flex items-center justify-center text-white text-lg font-bold mb-5">1</div>
              <h3 class="text-lg font-bold text-slate-900 mb-2">Create your wallet</h3>
              <p class="text-slate-600 text-sm leading-relaxed">Enter your email, set a secure password, and your encrypted wallet is generated instantly.</p>
            </div>
            <div>
              <div class="w-12 h-12 rounded-xl bg-ocean-500 flex items-center justify-center text-white text-lg font-bold mb-5">2</div>
              <h3 class="text-lg font-bold text-slate-900 mb-2">Secure your keys</h3>
              <p class="text-slate-600 text-sm leading-relaxed">Write down your 12-word recovery phrase. This is your master key — store it offline.</p>
            </div>
            <div>
              <div class="w-12 h-12 rounded-xl bg-ocean-500 flex items-center justify-center text-white text-lg font-bold mb-5">3</div>
              <h3 class="text-lg font-bold text-slate-900 mb-2">Start transacting</h3>
              <p class="text-slate-600 text-sm leading-relaxed">Receive, send, swap, and stake. Access the full crypto economy from any device.</p>
            </div>
          </div>

          <div class="flex items-center gap-4 p-4 rounded-xl bg-white border border-slate-200">
            <div class="w-10 h-10 rounded-full bg-ocean-100 flex items-center justify-center text-ocean-700 font-bold text-sm">JD</div>
            <div class="flex-1">
              <p class="text-sm font-semibold text-slate-900">"Took me 45 seconds to set up. I was sending ETH 2 minutes later."</p>
              <p class="text-xs text-slate-500">James D. — verified user</p>
            </div>
            <div class="flex items-center gap-1">
              <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
              <span class="text-sm font-bold text-slate-700">4.9</span>
            </div>
          </div>
        </div>

        <div class="lg:col-span-2 relative flex justify-center">
          <div class="relative max-w-[300px] w-full">
            <div class="bg-[#0f172a] rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.18)]">
              <img src="banner-image.png" alt="Mobile app showing Ethereum statistics with credit card and growth indicator" class="w-full">
            </div>
            <div class="bg-white border border-slate-200 rounded-xl py-3 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] absolute z-20 -top-4 -right-6">
              <div class="flex items-center gap-2">
                <div class="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                  <svg class="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>
                </div>
                <div>
                  <p class="text-xs font-semibold text-slate-900">+75% growth</p>
                  <p class="text-[10px] text-slate-500">This quarter</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== ASSETS ==================== -->
  <section id="assets" class="py-20 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="max-w-2xl mb-12">
        <span class="text-xs font-bold tracking-widest text-royal-600 uppercase">Assets</span>
        <h2 class="text-3xl lg:text-4xl font-bold text-slate-900 mt-3 mb-4 tracking-tight">16 assets, one wallet</h2>
        <p class="text-lg text-slate-600">From blue-chip cryptocurrencies to stablecoins and fiat. If it matters, we support it.</p>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div class="border border-slate-200 hover:border-ocean-200 hover:bg-ocean-50 transition-all duration-200 rounded-xl p-5 text-center cursor-pointer">
          <img src="btc.svg" alt="Bitcoin" class="w-10 h-10 mx-auto mb-2">
          <p class="font-semibold text-slate-900 text-sm">Bitcoin</p>
          <p class="text-xs text-slate-500">BTC</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:bg-ocean-50 transition-all duration-200 rounded-xl p-5 text-center cursor-pointer">
          <img src="eth.svg" alt="Ethereum" class="w-10 h-10 mx-auto mb-2">
          <p class="font-semibold text-slate-900 text-sm">Ethereum</p>
          <p class="text-xs text-slate-500">ETH</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:bg-ocean-50 transition-all duration-200 rounded-xl p-5 text-center cursor-pointer">
          <img src="sol.svg" alt="Solana" class="w-10 h-10 mx-auto mb-2">
          <p class="font-semibold text-slate-900 text-sm">Solana</p>
          <p class="text-xs text-slate-500">SOL</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:bg-ocean-50 transition-all duration-200 rounded-xl p-5 text-center cursor-pointer">
          <img src="ada.svg" alt="Cardano" class="w-10 h-10 mx-auto mb-2">
          <p class="font-semibold text-slate-900 text-sm">Cardano</p>
          <p class="text-xs text-slate-500">ADA</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:bg-ocean-50 transition-all duration-200 rounded-xl p-5 text-center cursor-pointer">
          <img src="dot.svg" alt="Polkadot" class="w-10 h-10 mx-auto mb-2">
          <p class="font-semibold text-slate-900 text-sm">Polkadot</p>
          <p class="text-xs text-slate-500">DOT</p>
        </div>
        <div class="border border-slate-200 hover:border-ocean-200 hover:bg-ocean-50 transition-all duration-200 rounded-xl p-5 text-center cursor-pointer">
          <img src="matic.svg" alt="Polygon" class="w-10 h-10 mx-auto mb-2">
          <p class="font-semibold text-slate-900 text-sm">Polygon</p>
          <p class="text-xs text-slate-500">MATIC</p>
        </div>
      </div>

      <div class="text-center mt-8">
        <button onclick={openModal} class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:border-ocean-300 hover:text-ocean-600 hover:bg-ocean-50 transition text-sm cursor-pointer">
          View all assets
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
        </button>
      </div>
    </div>
  </section>

  <!-- ==================== TESTIMONIALS ==================== -->
  <section id="testimonials" class="py-20 bg-slate-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="max-w-2xl mb-12">
        <span class="text-xs font-bold tracking-widest text-ocean-600 uppercase">Reviews</span>
        <h2 class="text-3xl lg:text-4xl font-bold text-slate-900 mt-3 mb-4 tracking-tight">Trusted by millions</h2>
        <p class="text-lg text-slate-600">Don't take our word for it. Here's what the community says.</p>
      </div>

      <div class="grid md:grid-cols-3 gap-4">
        <div class="border border-slate-200 bg-white rounded-xl p-6">
          <div class="flex items-center gap-1 mb-4">
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
          </div>
          <p class="text-slate-700 text-sm mb-6 leading-relaxed">"Switched from MetaMask six months ago. The interface is clean, swaps are instant, and I actually understand where my money is. Support fixed my issue in under 5 minutes."</p>
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full bg-ocean-100 flex items-center justify-center text-ocean-700 font-bold text-sm">JD</div>
            <div>
              <p class="font-semibold text-slate-900 text-sm">James Davidson</p>
              <p class="text-xs text-slate-500">Day trader, London</p>
            </div>
          </div>
        </div>

        <div class="border border-slate-200 bg-white rounded-xl p-6">
          <div class="flex items-center gap-1 mb-4">
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
          </div>
          <p class="text-slate-700 text-sm mb-6 leading-relaxed">"As a fund manager, I need reliability above all. {PUBLIC_APP_NAME || 'App Name'}. has processed over $4M for our clients with zero downtime. The portfolio analytics alone save me hours every week."</p>
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full bg-royal-100 flex items-center justify-center text-royal-700 font-bold text-sm">MK</div>
            <div>
              <p class="font-semibold text-slate-900 text-sm">Maria Kovacs</p>
              <p class="text-xs text-slate-500">Portfolio manager, Zurich</p>
            </div>
          </div>
        </div>

        <div class="border border-slate-200 bg-white rounded-xl p-6">
          <div class="flex items-center gap-1 mb-4">
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
            <svg class="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
          </div>
          <p class="text-slate-700 text-sm mb-6 leading-relaxed">"I was terrified of losing my crypto to a hack. The insurance coverage and non-custodial design gave me the confidence to finally move my assets off the exchange. Best decision I made this year."</p>
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 font-bold text-sm">SL</div>
            <div>
              <p class="font-semibold text-slate-900 text-sm">Sarah Lin</p>
              <p class="text-xs text-slate-500">Software engineer, Singapore</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== SIGNUP ==================== -->
  <section id="signup" class="py-20 bg-white">
    <div class="max-w-xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="text-center mb-10">
        <h2 class="text-3xl font-bold text-slate-900 mb-3 tracking-tight">Ready to take control?</h2>
        <p class="text-slate-600">Join 2 million users. No credit card required. Setup takes under 60 seconds.</p>
      </div>

      <form
        method="POST"
        action="?/signup"
        class="space-y-3"
        use:enhance={() => {
          submitting = true;
          return async ({ update }) => {
            await update();
            submitting = false;
          };
        }}
      >
        <!-- First + Last name -->
        <div class="grid grid-cols-2 gap-3">
          <div class="relative">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
            </div>
            <input
              name="firstName"
              type="text"
              placeholder="First name"
              class="border border-slate-300 focus:border-ocean-500 input-focus-ocean outline-none transition-all duration-200 rounded-xl bg-white text-slate-900 placeholder-slate-400 w-full pl-11 pr-4 py-3.5 text-base"
              bind:value={firstName}
            />
          </div>
          <div class="relative">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
            </div>
            <input
              name="lastName"
              type="text"
              placeholder="Last name"
              class="border border-slate-300 focus:border-ocean-500 input-focus-ocean outline-none transition-all duration-200 rounded-xl bg-white text-slate-900 placeholder-slate-400 w-full pl-11 pr-4 py-3.5 text-base"
              bind:value={lastName}
            />
          </div>
        </div>

        <!-- Email -->
        <div class="relative">
          <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207"/></svg>
          </div>
          <input
            name="email"
            type="email"
            placeholder="you@example.com"
            class="border border-slate-300 focus:border-ocean-500 input-focus-ocean outline-none transition-all duration-200 rounded-xl bg-white text-slate-900 placeholder-slate-400 w-full pl-11 pr-4 py-3.5 text-base"
            bind:value={email}
          />
        </div>

        <!-- Password -->
        <div class="relative">
          <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
          </div>
          <input
            name="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Create a strong password"
            class="border border-slate-300 focus:border-ocean-500 input-focus-ocean outline-none transition-all duration-200 rounded-xl bg-white text-slate-900 placeholder-slate-400 w-full pl-11 pr-11 py-3.5 text-base"
            bind:value={password}
          />
          <button
            class="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            onclick={() => showPassword = !showPassword}
            type="button"
          >
            {#if showPassword}
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/></svg>
            {:else}
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
            {/if}
          </button>
        </div>

        <!-- Confirm Password -->
        <div class="relative">
          <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
          </div>
          <input
            name="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            placeholder="Confirm your password"
            class="border border-slate-300 focus:border-ocean-500 input-focus-ocean outline-none transition-all duration-200 rounded-xl bg-white text-slate-900 placeholder-slate-400 w-full pl-11 pr-4 py-3.5 text-base"
            bind:value={confirmPassword}
          />
        </div>

        <!-- Password strength -->
        {#if password.length > 0}
          <div class="space-y-1.5">
            <div class="flex gap-1.5">
              {#each [0, 1, 2, 3] as i}
                <div class="flex-1 h-1 rounded-full {i < strength() ? strengthColor() : 'bg-slate-200'}"></div>
              {/each}
            </div>
            <p class="text-xs text-slate-500">{strengthLabel()}</p>
          </div>
        {/if}

        <!-- Terms checkbox -->
        <div class="flex items-center gap-2.5 py-1">
          <input
            type="checkbox"
            id="terms"
            class="w-4 h-4 rounded border-slate-300 text-ocean-600 focus:ring-ocean-500"
            bind:checked={agreed}
          />
          <label for="terms" class="text-sm text-slate-600">
            I agree to the <a href="#" class="text-ocean-600 hover:underline">Terms of Service</a> and <a href="#" class="text-ocean-600 hover:underline">Privacy Policy</a>
          </label>
        </div>

        <!-- Error -->
        {#if form?.error}
          <p class="text-sm text-red-500">{form.error}</p>
        {/if}

        <!-- Submit -->
        <button
          type="submit"
          class="bg-ocean-500 hover:bg-ocean-600 text-white font-semibold transition-all duration-200 ease hover:-translate-y-px w-full py-3.5 rounded-xl text-base disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          disabled={submitting || !firstName || !lastName || !email || !password || !confirmPassword || password !== confirmPassword || !agreed}
        >
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p class="mt-4 text-center text-sm text-slate-500">
        Already have an account? <button type="button" onclick={navigateToLogin} class="text-ocean-600 font-semibold hover:underline bg-transparent border-none cursor-pointer">Login</button>
      </p>

      <div class="mt-6 flex items-center justify-center gap-5 text-sm text-slate-500">
        <div class="flex items-center gap-1.5">
          <svg class="w-4 h-4 text-ocean-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
          <span>Free forever</span>
        </div>
        <div class="flex items-center gap-1.5">
          <svg class="w-4 h-4 text-ocean-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
          <span>No hidden fees</span>
        </div>
        <div class="flex items-center gap-1.5">
          <svg class="w-4 h-4 text-ocean-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
          <span>Cancel anytime</span>
        </div>
      </div>

      <p class="mt-6 text-center text-xs text-slate-400">
        By signing up, you agree to our <a href="#" class="text-ocean-600 hover:underline">Terms of Service</a> and <a href="#" class="text-ocean-600 hover:underline">Privacy Policy</a>.
      </p>
    </div>
  </section>

  <!-- ==================== FOOTER ==================== -->
  <footer class="bg-slate-50 border-t border-slate-200 py-8">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex flex-col md:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-2">
          <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
        </div>
        <div class="flex items-center gap-6 text-sm text-slate-500">
          <a href="#" class="hover:text-ocean-600 transition">Terms</a>
          <a href="#" class="hover:text-ocean-600 transition">Privacy</a>
          <a href="#" class="hover:text-ocean-600 transition">Contact</a>
        </div>
      </div>
      <p class="text-center text-xs text-slate-400 mt-6">&copy; 2026 {PUBLIC_APP_NAME || 'App Name'}.. All rights reserved.</p>
    </div>
  </footer>

  <!-- ==================== MOBILE BOTTOM CTA ==================== -->
  <div
    id="mobile-cta"
    class="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-3 z-40 transition-transform duration-300"
    style="transform: {mobileCtaVisible ? 'translateY(0)' : 'translateY(100%)'};"
  >
    <a href="#signup" class="bg-ocean-500 hover:bg-ocean-600 text-white font-semibold transition-all duration-200 ease hover:-translate-y-px w-full py-3 rounded-xl text-sm text-center block">
      Create free wallet
    </a>
  </div>

  <!-- ==================== ASSETS MODAL ==================== -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    id="assets-modal"
    class="modal-overlay fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
    class:active={modalOpen}
    onclick={onModalOverlayClick}
  >
    <div class="modal-content relative bg-white rounded-[20px] max-w-[640px] w-full max-h-[85vh] overflow-y-auto shadow-[0_25px_60px_rgba(0,0,0,0.15)] p-6 sm:p-8">
      <!-- svelte-ignore a11y_consider_explicit_label -->
      <button class="modal-close" onclick={closeModal}>
        <svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
      <div class="text-center mb-8">
        <span class="text-xs font-bold tracking-widest text-royal-600 uppercase">Assets</span>
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-900 mt-2 tracking-tight">All supported assets</h2>
        <p class="text-slate-600 mt-2">Send, receive, and swap across our full asset library.</p>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        <div class="asset-modal-cell">
          <img src="btc.svg" alt="Bitcoin">
          <p class="font-semibold text-slate-900 text-sm">Bitcoin</p>
          <p class="text-xs text-slate-500">BTC</p>
        </div>
        <div class="asset-modal-cell">
          <img src="eth.svg" alt="Ethereum">
          <p class="font-semibold text-slate-900 text-sm">Ethereum</p>
          <p class="text-xs text-slate-500">ETH</p>
        </div>
        <div class="asset-modal-cell">
          <img src="sol.svg" alt="Solana">
          <p class="font-semibold text-slate-900 text-sm">Solana</p>
          <p class="text-xs text-slate-500">SOL</p>
        </div>
        <div class="asset-modal-cell">
          <img src="ada.svg" alt="Cardano">
          <p class="font-semibold text-slate-900 text-sm">Cardano</p>
          <p class="text-xs text-slate-500">ADA</p>
        </div>
        <div class="asset-modal-cell">
          <img src="dot.svg" alt="Polkadot">
          <p class="font-semibold text-slate-900 text-sm">Polkadot</p>
          <p class="text-xs text-slate-500">DOT</p>
        </div>
        <div class="asset-modal-cell">
          <img src="matic.svg" alt="Polygon">
          <p class="font-semibold text-slate-900 text-sm">Polygon</p>
          <p class="text-xs text-slate-500">MATIC</p>
        </div>
        <div class="asset-modal-cell">
          <img src="bnb.svg" alt="BNB">
          <p class="font-semibold text-slate-900 text-sm">BNB</p>
          <p class="text-xs text-slate-500">BNB</p>
        </div>
        <div class="asset-modal-cell">
          <img src="avax.svg" alt="Avalanche">
          <p class="font-semibold text-slate-900 text-sm">Avalanche</p>
          <p class="text-xs text-slate-500">AVAX</p>
        </div>
        <div class="asset-modal-cell">
          <img src="doge.svg" alt="Dogecoin">
          <p class="font-semibold text-slate-900 text-sm">Dogecoin</p>
          <p class="text-xs text-slate-500">DOGE</p>
        </div>
        <div class="asset-modal-cell">
          <img src="ltc.svg" alt="Litecoin">
          <p class="font-semibold text-slate-900 text-sm">Litecoin</p>
          <p class="text-xs text-slate-500">LTC</p>
        </div>
        <div class="asset-modal-cell">
          <img src="xrp.svg" alt="XRP">
          <p class="font-semibold text-slate-900 text-sm">XRP</p>
          <p class="text-xs text-slate-500">XRP</p>
        </div>
        <div class="asset-modal-cell">
          <img src="trx.svg" alt="TRON">
          <p class="font-semibold text-slate-900 text-sm">TRON</p>
          <p class="text-xs text-slate-500">TRX</p>
        </div>
        <div class="asset-modal-cell">
          <img src="usdt.svg" alt="Tether">
          <p class="font-semibold text-slate-900 text-sm">Tether</p>
          <p class="text-xs text-slate-500">USDT</p>
        </div>
        <div class="asset-modal-cell">
          <img src="usdc.svg" alt="USD Coin">
          <p class="font-semibold text-slate-900 text-sm">USD Coin</p>
          <p class="text-xs text-slate-500">USDC</p>
        </div>
        <div class="asset-modal-cell">
          <img src="usd.svg" alt="US Dollar">
          <p class="font-semibold text-slate-900 text-sm">US Dollar</p>
          <p class="text-xs text-slate-500">USD</p>
        </div>
        <div class="asset-modal-cell">
          <img src="eur.svg" alt="Euro">
          <p class="font-semibold text-slate-900 text-sm">Euro</p>
          <p class="text-xs text-slate-500">EUR</p>
        </div>
      </div>
    </div>
  </div>

</div>

<!-- ==================== STYLES ==================== -->
<style>
  /* ══ COLOR TOKEN MAPPINGS (ocean/royal → user's CSS vars) ══ */
  /* Text */
  .text-ocean-400 { color: #38bdf8; }
  .text-ocean-500 { color: var(--accent); }
  .text-ocean-600 { color: var(--accent-dark); }
  .text-ocean-700 { color: var(--accent-muted); }
  .text-ocean-900 { color: #0c4a6e; }
  .text-royal-600 { color: #2563eb; }
  .text-royal-700 { color: #1d4ed8; }
  /* Background */
  .bg-ocean-50 { background-color: #f0f9ff; }
  .bg-ocean-100 { background-color: #e0f2fe; }
  .bg-ocean-400 { background-color: #38bdf8; }
  .bg-ocean-500 { background-color: var(--accent); }
  .bg-ocean-600 { background-color: var(--accent-dark); }
  .bg-royal-50 { background-color: #eff6ff; }
  .bg-royal-100 { background-color: #dbeafe; }
  .bg-royal-500 { background-color: #3b82f6; }
  .bg-royal-600 { background-color: #2563eb; }
  /* Border */
  .border-ocean-100 { border-color: #bae6fd; }
  .border-ocean-500 { border-color: var(--accent); }
  /* Hover: border */
  .hover\:border-ocean-200:hover { border-color: #bae6fd; }
  .hover\:border-ocean-300:hover { border-color: #7dd3fc; }
  .hover\:border-ocean-500:hover { border-color: var(--accent); }
  /* Hover: background */
  .hover\:bg-ocean-400:hover { background-color: #38bdf8; }
  .hover\:bg-ocean-600:hover { background-color: var(--accent-dark); }
  .hover\:bg-royal-600:hover { background-color: #2563eb; }
  /* Hover: text */
  .hover\:text-ocean-500:hover { color: var(--accent); }
  .hover\:text-ocean-600:hover { color: var(--accent-dark); }
  /* Focus */
  .focus\:border-ocean-500:focus { border-color: var(--accent); }
  .focus\:ring-ocean-500:focus {
    --tw-ring-color: var(--accent);
    --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
    --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
    box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  }
  /* Custom input focus ring using user's accent tokens */
  .input-focus-ocean:focus {
    box-shadow: 0 0 0 3px var(--accent-10);
  }

  /* 1. Phone notch pseudo-element */
  .phone-frame::before {
    content: '';
    position: absolute;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    width: 80px;
    height: 24px;
    background: #0f172a;
    border-radius: 0 0 16px 16px;
    z-index: 10;
  }

  /* 2. Dark section radial gradient overlay */
  .section-dark::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 80% 20%, rgba(14,165,233,0.08) 0%, transparent 50%),
                radial-gradient(circle at 20% 80%, rgba(37,99,235,0.06) 0%, transparent 50%);
    pointer-events: none;
  }

  /* 3. Hamburger -> X animation */
  #menu-toggle {
    overflow: visible !important;
  }
  #menu-toggle span {
    position: absolute;
    left: 50%;
    width: 20px;
    height: 2px;
    background: #334155;
    border-radius: 9999px;
    transform: translateX(-50%);
    transform-origin: center;
    transition: transform 0.3s ease, opacity 0.2s ease;
  }
  #bar-1 { top: 14px; }
  #bar-2 { top: 21px; }
  #bar-3 { top: 28px; }
  #menu-toggle.active #bar-1 { transform: translateX(-50%) translateY(7px) rotate(45deg); }
  #menu-toggle.active #bar-2 { opacity: 0; }
  #menu-toggle.active #bar-3 { transform: translateX(-50%) translateY(-7px) rotate(-45deg); }

  /* 4. SVG chart line draw animation */
  .chart-line {
    stroke-dasharray: 1000;
    stroke-dashoffset: 1000;
    animation: draw-line 2.5s ease-out forwards;
  }
  @keyframes draw-line {
    to { stroke-dashoffset: 0; }
  }

  /* 5. Custom breakpoint: hide login below 840px */
  @media (max-width: 839px) {
    .hide-below-840 { display: none !important; }
  }
  @media (min-width: 840px) {
    .hide-below-840 { display: inline-flex !important; }
  }

  /* 6. Mobile menu slide animation */
  #mobile-menu {
    transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
    max-height: 0;
    overflow: hidden;
    opacity: 0;
    transform: translateY(-8px);
    visibility: hidden;
  }
  #mobile-menu:not(.menu-closed) {
    max-height: 500px;
    opacity: 1;
    transform: translateY(0);
    visibility: visible;
  }

  /* 7. Modal overlay/content transition */
  .modal-overlay {
    opacity: 0;
    visibility: hidden;
    transition: all 0.2s ease;
  }
  .modal-overlay.active {
    opacity: 1;
    visibility: visible;
  }
  .modal-content {
    transform: scale(0.95);
    transition: transform 0.2s ease;
  }
  .modal-overlay.active .modal-content {
    transform: scale(1);
  }

  /* 8. Modal close button */
  .modal-close {
    position: absolute;
    top: 1rem;
    right: 1rem;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: white;
    border: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.2s;
  }
  .modal-close:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
  }

  /* 9. Asset modal cells */
  .asset-modal-cell {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 16px;
    text-align: center;
    transition: all 0.2s;
    cursor: pointer;
  }
  .asset-modal-cell:hover {
    border-color: #bae6fd;
    background: #f0f9ff;
    transform: translateY(-2px);
  }
  .asset-modal-cell img {
    width: 40px;
    height: 40px;
    margin: 0 auto 8px;
  }

  /* Landing page exit transition */
  .landing-page {
    transition: opacity 0.3s ease-out;
  }
  .landing-exit {
    opacity: 0;
  }
</style>