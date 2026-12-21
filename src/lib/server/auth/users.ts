import { eq } from 'drizzle-orm';
import { users } from '../db/schema.ts';
import type { Database } from '../db/types.ts';
import type { Identity } from './google.ts';
import type { User } from './sessions.ts';

/**
 * The user for a Google account, made on its first sign-in. An account is
 * found by Google's id, never by email, and its email and name are kept up to
 * date with Google's.
 */
export async function findOrCreateUser(db: Database, identity: Identity): Promise<User> {
	const [user] = await db
		.insert(users)
		.values({ googleSub: identity.sub, email: identity.email, name: identity.name })
		.onConflictDoUpdate({
			target: users.googleSub,
			set: { email: identity.email, name: identity.name }
		})
		.returning();
	return user;
}

/** Removes an account and, through the foreign keys, its sessions and progress. */
export async function deleteUser(db: Database, userId: string): Promise<void> {
	await db.delete(users).where(eq(users.id, userId));
}
