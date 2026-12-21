import { redirect } from '@sveltejs/kit';
import { clearSessionCookie } from '#lib/server/auth/cookies.ts';
import { endSession } from '#lib/server/auth/sessions.ts';
import { db } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

/** Signs this browser out. A post, so a link on another site cannot do it. */
export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (locals.auth) await endSession(await db(), locals.auth.session.id);
	clearSessionCookie(cookies);
	redirect(303, '/');
};
