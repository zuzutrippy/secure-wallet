<!-- src/lib/components/dashboard/SecurityStatus.svelte -->
<script lang="ts">
  import { Check } from 'lucide-svelte';

  interface SecurityData {
    twoFactorEnabled: boolean;
    recoveryConfigured: boolean;
    lastLogin: string;
    kycVerified: boolean;
    kycTier: number;
  }

  let { security }: { security: SecurityData } = $props();

  const items = $derived([
    { label: '2FA', value: security.twoFactorEnabled ? 'Enabled' : 'Disabled', enabled: security.twoFactorEnabled },
    { label: 'Last Login', value: security.lastLogin, enabled: true },
    { label: 'Recovery', value: security.recoveryConfigured ? 'Configured' : 'Not Set', enabled: security.recoveryConfigured },
    { label: 'KYC', value: security.kycVerified ? `Tier ${security.kycTier} Verified` : 'Pending', enabled: security.kycVerified }
  ]);
</script>

<div class="glass-card p-5 h-full flex flex-col">
  <h3 class="text-base font-semibold text-primary mb-4">Security Status</h3>

  <div class="flex-1 space-y-3">
    {#each items as item}
      <div class="flex items-center justify-between">
        <span class="text-sm text-muted">{item.label}</span>
        <div class="flex items-center gap-1.5">
          {#if item.label !== 'Last Login' && item.enabled}
            <Check size={14} class="text-success" />
          {/if}
          <span class="text-sm {item.enabled ? 'text-primary' : 'text-danger'}">{item.value}</span>
        </div>
      </div>
    {/each}
  </div>

  <div class="mt-4 pt-3 border-t border-white-5">
    <a href="/account/security" class="text-sm font-medium text-accent hover:text-accent-light transition-colors">Security Settings →</a>
  </div>
</div>
