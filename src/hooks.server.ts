import type { Handle } from '@sveltejs/kit/hooks';
import { clearSessionCookie, SESSION_COOKIE, setSessionCookie } from '#lib/server/auth/cookies.ts';
import { validateSession } from '#lib/server/auth/sessions.ts';
import { db } from '#lib/server/db/index.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.auth = null;

	// Only requests that carry the cookie touch the database.
	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const now = new Date();
		event.locals.auth = await validateSession(await db(), token, now);
		if (!event.locals.auth) clearSessionCookie(event.cookies);
		// The session just pushed its expiry out: the cookie's goes out to match.
		else if (event.locals.auth.session.lastSeenAt.getTime() === now.getTime()) {
			setSessionCookie(event.cookies, token);
		}
	}

	const response = await resolve(event);
	// The app is never meant to be shown inside another site's frame.
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'same-origin');
	// A learner's progress must not be kept by a shared cache.
	if (event.locals.auth && !response.headers.has('Cache-Control')) {
		response.headers.set('Cache-Control', 'private, no-store');
	}
	return response;
};
