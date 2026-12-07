// src/app.d.ts
import type { auth } from '$lib/server/auth';

type Auth = typeof auth;
type SessionData = Awaited<ReturnType<Auth['api']['getSession']>>;

declare global {
	namespace App {
		interface Locals {
			session: NonNullable<SessionData>['session'] | null;
			user: NonNullable<SessionData>['user'] | null;
		}
	}

	interface Window {
		ethereum?: {
			request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
			isMetaMask?: boolean;
		};
	}
}

export {};
