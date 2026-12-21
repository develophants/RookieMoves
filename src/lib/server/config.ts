/**
 * Settings from the environment, in one place. Only routes and hooks import
 * this. The code underneath takes plain values, so tests need no environment.
 */
import { dev } from '$app/env';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, VERCEL_ENV } from '$app/env/private';
import type { GoogleConfig } from './auth/google.ts';
import { testSignInEnabled } from './auth/test-sign-in.ts';

/** Null when Google sign-in is not set up here. */
export function googleConfig(): GoogleConfig | null {
	if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
	return { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET };
}

export function canTestSignIn(): boolean {
	return testSignInEnabled(dev, VERCEL_ENV);
}
