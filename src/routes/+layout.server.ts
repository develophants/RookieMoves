import type { LayoutServerLoad } from './$types';

/** Who is signed in. Only what the pages show: never the session. */
export const load: LayoutServerLoad = ({ locals }) => {
	const user = locals.auth?.user;
	return { user: user ? { id: user.id, name: user.name ?? user.email, email: user.email } : null };
};
