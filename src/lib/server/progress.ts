import { asc, eq } from 'drizzle-orm';
import type { ProgressEvent } from '#lib/progress/log.ts';
import { events } from './db/schema.ts';
import type { Database } from './db/types.ts';

/** The most events one request may send. A visit's worth is far fewer. */
export const MAX_EVENTS_PER_SEND = 500;

/** A user's whole log, oldest first. */
export async function listEvents(db: Database, userId: string): Promise<ProgressEvent[]> {
	const rows = await db
		.select()
		.from(events)
		.where(eq(events.userId, userId))
		.orderBy(asc(events.at), asc(events.id));
	return rows.map(
		(row) => ({ ...(row.data as object), id: row.id, at: row.at.getTime() }) as ProgressEvent
	);
}

/**
 * Adds events to a user's log. One already there is left as it is, so sending
 * the same event twice counts it once. Returns how many were new.
 */
export async function addEvents(
	db: Database,
	userId: string,
	list: readonly ProgressEvent[],
	now: Date
): Promise<number> {
	if (!list.length) return 0;
	const rows = list.map((e) => {
		const { id, at, ...data } = e;
		return {
			userId,
			id,
			kind: e.kind,
			at: new Date(at),
			opening: 'opening' in e ? e.opening : null,
			line: 'line' in e ? e.line : null,
			data,
			receivedAt: now
		};
	});
	const added = await db
		.insert(events)
		.values(rows)
		.onConflictDoNothing({ target: [events.userId, events.id] })
		.returning({ id: events.id });
	return added.length;
}

/** Deletes a user's whole log, so they start over. The account stays. */
export async function clearEvents(db: Database, userId: string): Promise<void> {
	await db.delete(events).where(eq(events.userId, userId));
}
