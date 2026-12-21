/**
 * Google sign-in: the authorization-code flow with PKCE, run on the server.
 *
 * The ID token comes straight from Google's token endpoint over TLS, in
 * exchange for a code and the client secret, so its signature needs no second
 * check. Its claims do.
 */
import { decodeIdToken, Google } from 'arctic';

export const GOOGLE_CALLBACK_PATH = '/auth/google/callback';
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export interface GoogleConfig {
	clientId: string;
	clientSecret: string;
}

export interface Identity {
	/** Google's stable account id. */
	sub: string;
	email: string;
	name: string | null;
}

export function googleClient(config: GoogleConfig, origin: string): Google {
	return new Google(config.clientId, config.clientSecret, origin + GOOGLE_CALLBACK_PATH);
}

/** Where to send the browser. Google shows its account chooser every time. */
export function authorizationUrl(client: Google, state: string, codeVerifier: string): URL {
	const url = client.createAuthorizationURL(state, codeVerifier, ['openid', 'email', 'profile']);
	url.searchParams.set('prompt', 'select_account');
	return url;
}

export class InvalidIdTokenError extends Error {}

/** Checks an ID token's claims and says who it is for. Throws `InvalidIdTokenError`. */
export function readIdToken(idToken: string, clientId: string, now: Date): Identity {
	let claims: Record<string, unknown>;
	try {
		claims = decodeIdToken(idToken) as Record<string, unknown>;
	} catch {
		throw new InvalidIdTokenError('The ID token could not be read');
	}
	const audience = claims.aud;
	const forUs = Array.isArray(audience) ? audience.includes(clientId) : audience === clientId;
	if (typeof claims.iss !== 'string' || !ISSUERS.has(claims.iss)) {
		throw new InvalidIdTokenError('The ID token is not from Google');
	}
	if (!forUs) throw new InvalidIdTokenError('The ID token is for a different app');
	if (typeof claims.exp !== 'number' || claims.exp <= Math.floor(now.getTime() / 1000)) {
		throw new InvalidIdTokenError('The ID token has expired');
	}
	if (typeof claims.sub !== 'string' || claims.sub === '') {
		throw new InvalidIdTokenError('The ID token has no account id');
	}
	if (typeof claims.email !== 'string' || !claims.email.includes('@')) {
		throw new InvalidIdTokenError('The ID token has no email address');
	}
	return {
		sub: claims.sub,
		email: claims.email.trim().toLowerCase(),
		name: typeof claims.name === 'string' ? claims.name.slice(0, 200) : null
	};
}
