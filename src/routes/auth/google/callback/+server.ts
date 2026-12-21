import { error, redirect } from '@sveltejs/kit';
import { setSessionCookie, takeOAuthCookie } from '#lib/server/auth/cookies.ts';
import { googleClient, readIdToken, type Identity } from '#lib/server/auth/google.ts';
import { createSession, endSession } from '#lib/server/auth/sessions.ts';
import { sameSecret } from '#lib/server/auth/tokens.ts';
import { findOrCreateUser } from '#lib/server/auth/users.ts';
import { googleConfig } from '#lib/server/config.ts';
import { db } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

/** Google sends the browser back here with a one-time code. */
export const GET: RequestHandler = async ({ cookies, locals, url }) => {
	const config = googleConfig();
	if (!config) error(503, 'Google sign-in is not set up on this site.');

	// The attempt cookie proves this browser started the sign-in. It works once.
	const attempt = takeOAuthCookie(cookies);
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	if (url.searchParams.has('error')) redirect(303, '/sign-in?problem=canceled');
	if (!attempt || !code || !state || !sameSecret(state, attempt.state)) {
		redirect(303, '/sign-in?problem=expired');
	}

	let identity: Identity;
	try {
		const tokens = await googleClient(config, url.origin).validateAuthorizationCode(
			code,
			attempt.codeVerifier
		);
		identity = readIdToken(tokens.idToken(), config.clientId, new Date());
	} catch (cause) {
		console.error('Google sign-in failed:', cause instanceof Error ? cause.message : cause);
		redirect(303, '/sign-in?problem=google');
	}

	const database = await db();
	if (locals.auth) await endSession(database, locals.auth.session.id);
	const user = await findOrCreateUser(database, identity);
	const { token } = await createSession(database, user.id, new Date());
	setSessionCookie(cookies, token);
	redirect(303, attempt.back);
};
