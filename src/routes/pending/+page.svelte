<!-- src/routes/pending/+page.svelte -->
<script lang="ts">
  import { Clock, Mail, CheckCircle, XCircle, AlertTriangle } from 'lucide-svelte';
  import { PUBLIC_APP_NAME, PUBLIC_CONTACT_EMAIL } from '$env/static/public';
  import { invalidateAll } from '$app/navigation';
  import { onMount } from 'svelte';

  let { data } = $props();

  const statusConfig = {
    pending: {
      icon: Clock,
      title: 'Account Under Review',
      message: 'Your application is being reviewed by our team. This typically takes 1–2 business days.',
      color: 'var(--accent)',
      bgColor: 'var(--accent-5)',
      borderColor: 'var(--accent-15)',
      steps: [
        { label: 'Account created', done: true, active: false },
        { label: 'Identity verification', done: false, active: true },
        { label: 'Account activation', done: false, active: false }
      ]
    },
    suspended: {
      icon: AlertTriangle,
      title: 'Account Suspended',
      message: 'Your account has been temporarily suspended. Please contact support for assistance.',
      color: 'var(--warning)',
      bgColor: 'var(--color-warning-5)',
      borderColor: 'var(--color-warning-15)',
      steps: [] as { label: string; done: boolean; active: boolean }[]
    },
    banned: {
      icon: XCircle,
      title: 'Account Closed',
      message: 'Your account has been permanently closed. If you believe this is an error, please contact support.',
      color: 'var(--danger)',
      bgColor: 'var(--color-danger-5)',
      borderColor: 'var(--color-danger-15)',
      steps: [] as { label: string; done: boolean; active: boolean }[]
    }
  };

  const config = $derived(statusConfig[data.status as keyof typeof statusConfig] ?? statusConfig.pending);
  const StatusIcon = $derived(config.icon);

  // Poll for status change every 30 seconds (pending users only)
  onMount(() => {
    if (data.status !== 'pending') return;
    const interval = setInterval(() => invalidateAll(), 30_000);
    return () => clearInterval(interval);
  });
</script>

<svelte:head>
  <title>Account Review — {PUBLIC_APP_NAME || 'App Name'}.</title>
</svelte:head>

<div class="min-h-screen bg-sidebar flex items-center justify-center px-4">
  <div class="w-full max-w-md text-center">

    <!-- Logo -->
    <div class="flex items-center justify-center gap-2 mb-10">
      <span class="text-xl font-bold text-slate-900 tracking-tight">{PUBLIC_APP_NAME || 'App Name'}<span class="logo-dot">.</span></span>
    </div>

    <!-- Status card -->
    <div class="rounded-2xl border p-8" style="background: {config.bgColor}; border-color: {config.borderColor};">

      <!-- Icon -->
      <div class="flex justify-center mb-5">
        <div class="w-16 h-16 rounded-full flex items-center justify-center"
             style="background: {config.bgColor}; border: 1px solid {config.borderColor};">
          <StatusIcon size={28} color={config.color} />
        </div>
      </div>

      <!-- Greeting -->
      <p class="text-sm text-muted mb-1">Hello, {data.name}</p>

      <!-- Title -->
      <h1 class="font-display text-2xl font-bold text-primary mb-3">{config.title}</h1>

      <!-- Message -->
      <p class="text-sm text-muted leading-relaxed mb-6">{config.message}</p>

      <!-- Progress steps (pending only) -->
      {#if config.steps.length > 0}
        <div class="space-y-3 text-left mb-6">
          {#each config.steps as step}
            <div class="flex items-center gap-3">
              {#if step.done}
                <CheckCircle size={18} class="text-success flex-shrink-0" />
              {:else if step.active}
                <div class="w-[18px] h-[18px] rounded-full border-2 border-accent flex items-center justify-center flex-shrink-0">
                  <div class="w-2 h-2 rounded-full bg-accent animate-pulse"></div>
                </div>
              {:else}
                <div class="w-[18px] h-[18px] rounded-full border-2 border-elevated flex-shrink-0"></div>
              {/if}
              <span class="text-sm {step.done ? 'text-muted' : step.active ? 'text-primary' : 'text-dim'}">
                {step.label}
              </span>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Contact support -->
    <div class="mt-6 flex items-center justify-center gap-2 text-sm text-dim">
      <Mail size={14} />
      <span>Questions? Contact <a href="mailto:{PUBLIC_CONTACT_EMAIL || 'support@example.com'}" class="text-accent hover:underline">support</a></span>
    </div>

    <!-- Sign out link -->
    <div class="mt-4">
      <a href="/login" class="text-xs text-faint hover:text-dim transition-colors">Sign out</a>
    </div>

  </div>
</div>
