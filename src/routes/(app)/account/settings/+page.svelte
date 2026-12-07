<!-- src/routes/(app)/account/settings/+page.svelte -->
<script lang="ts">
  import { authClient } from '$lib/auth-client';

  let { data, form } = $props();

  let emailNotifications = $state(data.settings.emailNotifications);
  let displayCurrency = $state(data.settings.displayCurrency);
  let language = $state(data.settings.language);

  let newEmail = $state('');
  let emailChangeSubmitting = $state(false);
  let emailChangeMessage = $state('');
  let emailChangeSuccess = $state(false);

  async function changeEmail() {
    const trimmed = newEmail.trim();
    if (!trimmed) return;
    emailChangeSubmitting = true;
    emailChangeMessage = '';
    emailChangeSuccess = false;

    try {
      const result = await authClient.changeEmail({
        newEmail: trimmed,
        callbackURL: '/account/settings'
      });

      if (result.error) {
        emailChangeMessage = result.error.message ?? 'Failed to initiate email change';
        emailChangeSuccess = false;
      } else {
        emailChangeMessage = 'Verification email sent to your new address. Please check your inbox.';
        emailChangeSuccess = true;
        newEmail = '';
      }
    } catch {
      emailChangeMessage = 'An error occurred';
      emailChangeSuccess = false;
    } finally {
      emailChangeSubmitting = false;
    }
  }
</script>

<div class="space-y-6">
  <h1 class="font-display text-2xl font-bold text-primary hide-mobile-block">Settings</h1>

  <form method="POST" action="?/updateSettings" class="max-w-2xl space-y-4">
    <div class="glass-card p-4 flex items-center justify-between">
      <div>
        <p class="text-sm font-medium text-primary">Language</p>
        <p class="text-xs text-dim mt-0.5">Display language for the app</p>
      </div>
      <select name="language" class="input-dark text-sm !w-auto" bind:value={language}>
        <option value="en">English</option>
        <option value="es">Español</option>
        <option value="de">Deutsch</option>
        <option value="fr">Français</option>
        <option value="ja">日本語</option>
      </select>
    </div>

    <div class="glass-card p-4 flex items-center justify-between">
      <div>
        <p class="text-sm font-medium text-primary">Display Currency</p>
        <p class="text-xs text-dim mt-0.5">Default fiat currency for conversions</p>
      </div>
      <select name="displayCurrency" class="input-dark text-sm !w-auto" bind:value={displayCurrency}>
        <option value="USD">USD</option>
        <option value="EUR">EUR</option>
        <option value="GBP">GBP</option>
        <option value="JPY">JPY</option>
      </select>
    </div>

    <div class="glass-card p-4 flex items-center justify-between">
      <div>
        <p class="text-sm font-medium text-primary">Email Notifications</p>
        <p class="text-xs text-dim mt-0.5">Transaction alerts and security notices</p>
      </div>
      <label class="inline-flex items-center gap-2 cursor-pointer">
        <input type="checkbox" name="emailNotifications" bind:checked={emailNotifications} class="sr-only peer" />
        <span class="relative w-10 h-6 rounded-full bg-muted-15 peer-checked:bg-accent transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4"></span>
      </label>
    </div>

    <div class="flex justify-end gap-2">
      {#if form?.success}
        <span class="text-sm text-success self-center">Saved ✓</span>
      {/if}
      <button type="submit" class="btn-gold text-sm">Save Changes</button>
    </div>
  </form>

  <!-- ===== Change Email ===== -->
  <div class="max-w-2xl">
    <div class="glass-card p-6 space-y-4 fade-section">
      <div>
        <h3 class="text-base font-semibold text-primary">Change Email</h3>
        <p class="text-xs text-muted mt-0.5">A verification link will be sent to your new email address.</p>
      </div>

      <div>
        <label for="new-email" class="stat-label block mb-2">New Email Address</label>
        <input id="new-email" type="email" class="input-dark w-full text-sm"
               placeholder="Enter new email"
               bind:value={newEmail}
               onkeydown={(e) => e.key === 'Enter' && changeEmail()} />
      </div>

      {#if emailChangeMessage}
        <p class="text-sm {emailChangeSuccess ? 'text-success' : 'text-danger'}">{emailChangeMessage}</p>
      {/if}

      <button type="button" class="btn-gold text-sm"
              disabled={emailChangeSubmitting || !newEmail.trim()}
              onclick={changeEmail}>
        {emailChangeSubmitting ? 'Sending…' : 'Change Email'}
      </button>
    </div>
  </div>
</div>
