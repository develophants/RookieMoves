import { error, redirect } from '@sveltejs/kit';
import { generateCodeVerifier, generateState } from 'arctic';
import { safeBack, setOAuthCookie } from '#lib/server/auth/cookies.ts';
import { authorizationUrl, googleClient } from '#lib/server/auth/google.ts';
import { googleConfig } from '#lib/server/config.ts';
import type { RequestHandler } from './$types';

/** Sends the browser to Google to sign in. */
export const GET: RequestHandler = ({ cookies, locals, url }) => {
	const config = googleConfig();
	if (!config) error(503, 'Google sign-in is not set up on this site.');
	const back = safeBack(url.searchParams.get('back'));
	if (locals.auth) redirect(303, back);

	const state = generateState();
	const codeVerifier = generateCodeVerifier();
	setOAuthCookie(cookies, { state, codeVerifier, back });
	const target = authorizationUrl(googleClient(config, url.origin), state, codeVerifier);
	// SvelteKit refuses to redirect to another site unless it is named.
	redirect(302, target, { external: [target.origin] });
};
