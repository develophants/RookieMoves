import { redirect } from '@sveltejs/kit';
import { clearSessionCookie } from '#lib/server/auth/cookies.ts';
import { deleteUser } from '#lib/server/auth/users.ts';
import { db } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.auth) redirect(303, '/sign-in?back=/account');
	return {};
};

export const actions: Actions = {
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
