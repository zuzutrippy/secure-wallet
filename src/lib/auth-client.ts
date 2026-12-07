// src/lib/auth-client.ts
import { createAuthClient } from 'better-auth/svelte';
import { twoFactorClient, siweClient } from 'better-auth/client/plugins';
import { PUBLIC_APP_URL } from '$env/static/public';

export const authClient = createAuthClient({
	baseURL: PUBLIC_APP_URL || 'http://localhost:5173',
	plugins: [twoFactorClient(), siweClient()]
});
