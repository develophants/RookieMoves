/**
 * Sessions: one per signed-in browser. The cookie holds a random token, the
 * database holds only its hash, and every request looks it up, so signing out
 * ends a session at once. A session in use keeps extending itself, so a
 * browser stays signed in until it goes 90 days unused.
 */
import { eq } from 'drizzle-orm';
import { sessions, users } from '../db/schema.ts';
import type { Database } from '../db/types.ts';
import { generateToken, hashToken } from './tokens.ts';

const DAY_MS = 86_400_000;
export const SESSION_DAYS = 90;
/** A session in use has its expiry pushed out at most once a day. */
const REFRESH_AFTER_MS = DAY_MS;

export type Session = typeof sessions.$inferSelect;
export type User = typeof users.$inferSelect;

export interface SignedIn {
	session: Session;
	user: User;
}

/** Starts a session and returns the token for the cookie. The token is not stored. */
export async function createSession(
	db: Database,
	userId: string,
	now: Date
): Promise<{ token: string; session: Session }> {
	const token = generateToken();
	const [session] = await db
		.insert(sessions)
		.values({
			tokenHash: hashToken(token),
			userId,
			createdAt: now,
			lastSeenAt: now,
			expiresAt: new Date(now.getTime() + SESSION_DAYS * DAY_MS)
		})
		.returning();
	return { token, session };
}

/** Who a cookie's token belongs to, or null when it is unknown or expired. */
export async function validateSession(
	db: Database,
	token: string,
	now: Date
): Promise<SignedIn | null> {
	if (!token) return null;
	const [row] = await db
		.select({ session: sessions, user: users })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(eq(sessions.tokenHash, hashToken(token)));
	if (!row) return null;
	if (row.session.expiresAt.getTime() <= now.getTime()) {
		await db.delete(sessions).where(eq(sessions.id, row.session.id));
		return null;
	}
	if (now.getTime() - row.session.lastSeenAt.getTime() >= REFRESH_AFTER_MS) {
		const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
		await db
			.update(sessions)
			.set({ lastSeenAt: now, expiresAt })
			.where(eq(sessions.id, row.session.id));
		row.session.lastSeenAt = now;
		row.session.expiresAt = expiresAt;
	}
	return row;
}

/** Signs one browser out. */
export async function endSession(db: Database, sessionId: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}
