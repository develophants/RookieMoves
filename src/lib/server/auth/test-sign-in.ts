/**
 * A sign-in that skips Google, for local development and Vercel previews.
 * Google cannot be used on a preview, because each one has its own address and
 * Google only sends people back to addresses registered in advance.
 *
 * It is safe to keep in the code because of two limits, both enforced here:
 * - It is off in production, and anywhere not known to be development or a
 *   preview.
 * - It only makes up accounts: their Google id starts with "test:", which no
 *   real Google id does, and their address ends in "@example.test", a domain
 *   that cannot exist. So it can never sign in as a real person, even on a
 *   preview whose database was copied from production.
 */
import type { Identity } from './google.ts';

export function testSignInEnabled(dev: boolean, vercelEnv: string | undefined): boolean {
	if (vercelEnv === 'production') return false;
	return dev || vercelEnv === 'preview';
}

/** A made-up account for a name, or null when the name has nothing usable in it. */
export function testIdentity(name: string): Identity | null {
	const shown = name.trim().slice(0, 40);
	const local = shown
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	if (!local) return null;
	const email = `${local}@example.test`;
	return { sub: `test:${email}`, email, name: shown };
}
