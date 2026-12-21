import { eq, sql } from 'drizzle-orm';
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

export const USERNAME_RULES = '3 to 20 letters, digits, underscores or hyphens';

/** A username as typed, tidied, or why it cannot be used. */
export function readUsername(value: string): { username: string } | { problem: string } {
	const username = value.trim();
	if (!/^[A-Za-z0-9_-]{3,20}$/.test(username)) return { problem: `Use ${USERNAME_RULES}.` };
	if (!/[A-Za-z]/.test(username)) return { problem: 'Use at least one letter.' };
	return { username };
}

/**
 * Sets or clears a user's username. Returns false when another account has it,
 * ignoring case.
 */
export async function setUsername(
	db: Database,
	userId: string,
	username: string | null
): Promise<boolean> {
	if (username) {
		const [other] = await db
			.select({ id: users.id })
			.from(users)
			.where(sql`lower(${users.username}) = lower(${username}) and ${users.id} <> ${userId}`);
		if (other) return false;
	}
	try {
		await db.update(users).set({ username }).where(eq(users.id, userId));
		return true;
	} catch (error) {
		// Two accounts chose it at the same moment, and the other was first.
		const code = (error as { code?: string; cause?: { code?: string } }).cause?.code;
		if (code === '23505' || (error as { code?: string }).code === '23505') return false;
		throw error;
	}
}
