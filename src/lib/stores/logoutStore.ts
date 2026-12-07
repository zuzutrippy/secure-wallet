import { writable } from 'svelte/store';
import { goto } from '$app/navigation';
import { authClient } from '$lib/auth-client';

export const isLoggingOut = writable(false);

export async function signOut() {
  isLoggingOut.set(true);
  await new Promise((r) => setTimeout(r, 1200));

  await authClient.signOut({
    fetchOptions: {
      onSuccess: () => {
        isLoggingOut.set(false);
        goto('/login', { invalidateAll: true });
      }
    }
  });
}
