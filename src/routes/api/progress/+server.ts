import { error, json } from '@sveltejs/kit';
import { readEvents } from '#lib/progress/log.ts';
import { db } from '#lib/server/db/index.ts';
import { addEvents, clearEvents, listEvents, MAX_EVENTS_PER_SEND } from '#lib/server/progress.ts';
import type { RequestHandler } from './$types';

/** The signed-in learner's progress log. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.auth) error(401, 'Not signed in.');
	return json({ events: await listEvents(await db(), locals.auth.user.id) });
};

/** Adds events to the log. Ones it already has are ignored. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.auth) error(401, 'Not signed in.');
	if (!request.headers.get('content-type')?.startsWith('application/json')) {
		error(415, 'Send JSON.');
	}
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		error(400, 'The body is not JSON.');
	}
	const raw = (body as { events?: unknown } | null)?.events;
	if (!Array.isArray(raw) || raw.length > MAX_EVENTS_PER_SEND) error(400, 'Send a list of events.');
	const now = new Date();
	const list = readEvents(raw, now.getTime()) ?? [];
	if (list.length !== raw.length) error(400, 'Some events are not valid.');
	const added = await addEvents(await db(), locals.auth.user.id, list, now);
	return json({ added });
};

/** Deletes the whole log, so the learner starts over. Not undoable. */
export const DELETE: RequestHandler = async ({ locals }) => {
	if (!locals.auth) error(401, 'Not signed in.');
	await clearEvents(await db(), locals.auth.user.id);
	return new Response(null, { status: 204 });
};
