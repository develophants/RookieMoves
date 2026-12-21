import { error, redirect } from '@sveltejs/kit';
import { safeBack, setSessionCookie } from '#lib/server/auth/cookies.ts';
import { createSession, endSession } from '#lib/server/auth/sessions.ts';
import { testIdentity } from '#lib/server/auth/test-sign-in.ts';
import { findOrCreateUser } from '#lib/server/auth/users.ts';
import { canTestSignIn, googleConfig } from '#lib/server/config.ts';
import { db } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';

const PROBLEMS: Record<string, string> = {
	canceled: 'Signing in was canceled. Nothing changed.',
	expired: 'That sign-in took too long or was started in another tab. Please try again.',
	google: 'Google could not confirm the sign-in. Please try again.',
	name: 'Type a name with a letter or a digit in it.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	const back = safeBack(url.searchParams.get('back'));
	if (locals.auth) redirect(303, back);
	return {
		back,
		google: googleConfig() !== null,
		test: canTestSignIn(),
		problem: PROBLEMS[url.searchParams.get('problem') ?? ''] ?? null
	};
};

export const actions: Actions = {
	/** The made-up sign-in for development and previews (see test-sign-in.ts). */
	test: async ({ cookies, locals, request }) => {
		if (!canTestSignIn()) error(404, 'Not found');
		const form = await request.formData();
		const back = safeBack(form.get('back'));
		const name = form.get('name');
		const identity = testIdentity(typeof name === 'string' ? name : '');
		if (!identity) redirect(303, `/sign-in?problem=name&back=${encodeURIComponent(back)}`);
		const database = await db();
		if (locals.auth) await endSession(database, locals.auth.session.id);
		const user = await findOrCreateUser(database, identity);
		const { token } = await createSession(database, user.id, new Date());
		setSessionCookie(cookies, token);
		redirect(303, back);
	}
};
