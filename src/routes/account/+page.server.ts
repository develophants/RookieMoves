import { fail, redirect } from '@sveltejs/kit';
import { clearSessionCookie } from '#lib/server/auth/cookies.ts';
import { deleteUser, readUsername, setUsername, USERNAME_RULES } from '#lib/server/auth/users.ts';
import { db } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.auth) redirect(303, '/sign-in?back=/account');
	return { rules: USERNAME_RULES };
};

export const actions: Actions = {
	/** Sets the username, or clears it when the field is left empty. */
	username: async ({ locals, request }) => {
		if (!locals.auth) redirect(303, '/sign-in?back=/account');
		const typed = (await request.formData()).get('username');
		const value = typeof typed === 'string' ? typed : '';
		if (!value.trim()) {
			await setUsername(await db(), locals.auth.user.id, null);
			return { saved: 'Your username is cleared.' };
		}
		const read = readUsername(value);
		if ('problem' in read) return fail(400, { value, problem: read.problem });
		if (!(await setUsername(await db(), locals.auth.user.id, read.username))) {
			return fail(400, { value, problem: 'That username is taken. Try another.' });
		}
		return { saved: `Your username is now ${read.username}.` };
	},

	/** Deletes the account, its sessions and all its progress, at once and for good. */
	delete: async ({ cookies, locals, request }) => {
		if (!locals.auth) redirect(303, '/sign-in?back=/account');
		const form = await request.formData();
		// The box is required in the page as well.
		if (form.get('confirm') !== 'yes') redirect(303, '/account');
		await deleteUser(await db(), locals.auth.user.id);
		clearSessionCookie(cookies);
		redirect(303, '/');
	}
};
