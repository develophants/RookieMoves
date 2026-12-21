import type { Cookies } from '@sveltejs/kit';
import { SESSION_DAYS } from './sessions.ts';

export const SESSION_COOKIE = 'rm_session';
const OAUTH_COOKIE = 'rm_oauth';

/**
 * Every cookie is HttpOnly (scripts cannot read it) and SameSite=Lax (other
 * sites cannot send it with a post). `secure` is left to SvelteKit, which sets
 * it everywhere except http://localhost.
 */
const base = { path: '/', httpOnly: true, sameSite: 'lax' } as const;

export function setSessionCookie(cookies: Cookies, token: string): void {
	cookies.set(SESSION_COOKIE, token, { ...base, maxAge: SESSION_DAYS * 86_400 });
}

export function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE, base);
}

/** What has to survive the trip to Google and back. */
export interface OAuthAttempt {
	state: string;
	codeVerifier: string;
	/** The page to come back to. */
	back: string;
}

export function setOAuthCookie(cookies: Cookies, attempt: OAuthAttempt): void {
	cookies.set(OAUTH_COOKIE, JSON.stringify(attempt), { ...base, maxAge: 10 * 60 });
}

/** Reads the attempt and removes the cookie, so a callback works only once. */
export function takeOAuthCookie(cookies: Cookies): OAuthAttempt | null {
	const raw = cookies.get(OAUTH_COOKIE);
	cookies.delete(OAUTH_COOKIE, base);
	if (!raw) return null;
	try {
		const v = JSON.parse(raw) as Partial<OAuthAttempt>;
		if (typeof v.state !== 'string' || typeof v.codeVerifier !== 'string') return null;
		return { state: v.state, codeVerifier: v.codeVerifier, back: safeBack(v.back) };
	} catch {
		return null;
	}
}

/**
 * A page on this site to return to after signing in, or the home page. Only a
 * path is accepted, so a link cannot send someone to another site.
 */
export function safeBack(value: unknown): string {
	// Browsers drop tabs and line breaks from addresses, which could turn "/\t/x" into "//x".
	if (typeof value !== 'string' || !/^[\x21-\x7e]+$/.test(value)) return '/';
	if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
	if (value.startsWith('/auth/') || value.length > 300) return '/';
	return value;
}
