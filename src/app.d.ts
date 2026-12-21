// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { SignedIn } from '#lib/server/auth/sessions.ts';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/** The browser's session and its user; null when nobody is signed in. */
			auth: SignedIn | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
