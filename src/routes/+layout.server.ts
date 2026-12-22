import { canTestSignIn, googleConfig } from '#lib/server/config.ts';
import type { LayoutServerLoad } from './$types';

/** Who is signed in. Only what the pages show: never the session. */
export const load: LayoutServerLoad = ({ locals }) => {
	const user = locals.auth?.user;
	return {
		user: user
			? {
					id: user.id,
					/** What the app calls them: their username if they chose one. */
					name: user.username ?? user.name ?? user.email,
					username: user.username,
					email: user.email
				}
			: null,
		/** The ways to sign in that this copy of the app has, for the account menu. */
		signIn: { google: googleConfig() !== null, test: canTestSignIn() }
	};
};
