import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProgressEvent } from '#lib/progress/log.ts';
import { safeBack } from './auth/cookies.ts';
import { InvalidIdTokenError, readIdToken } from './auth/google.ts';
import { createSession, endSession, SESSION_DAYS, validateSession } from './auth/sessions.ts';
import { testIdentity, testSignInEnabled } from './auth/test-sign-in.ts';
import { hashToken } from './auth/tokens.ts';
import { deleteUser, findOrCreateUser, readUsername, setUsername } from './auth/users.ts';
import { createMemoryDatabase } from './db/memory.ts';
import { sessions } from './db/schema.ts';
import type { Database } from './db/types.ts';
import { addEvents, clearEvents, listEvents } from './progress.ts';

const DAY = 86_400_000;
const NOW = new Date(Date.UTC(2026, 11, 20, 12));

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await createMemoryDatabase()));
afterAll(() => close());

let accounts = 0;
const someone = () => {
	accounts++;
	return {
		sub: `10${accounts}`,
		email: `learner${accounts}@example.com`,
		name: `Learner ${accounts}`
	};
};

describe('users', () => {
	it('finds an account by its Google id and keeps its email and name current', async () => {
		const identity = someone();
		const first = await findOrCreateUser(db, identity);
		const again = await findOrCreateUser(db, { ...identity, email: 'new@example.com', name: null });
		expect(again.id).toBe(first.id);
		expect(again.email).toBe('new@example.com');
		expect(again.name).toBeNull();
	});

	it('never matches an account by email alone', async () => {
		const identity = someone();
		const first = await findOrCreateUser(db, identity);
		const other = await findOrCreateUser(db, { ...identity, sub: 'another-id' });
		expect(other.id).not.toBe(first.id);
	});
});

describe('usernames', () => {
	it('takes 3 to 20 letters, digits, underscores or hyphens, with a letter', () => {
		expect(readUsername('  Rook_ie-7 ')).toEqual({ username: 'Rook_ie-7' });
		for (const bad of ['ab', 'a'.repeat(21), 'has space', 'e4!', 'ünïcode', '12345']) {
			expect(readUsername(bad)).toHaveProperty('problem');
		}
	});

	it('gives each username to one account, ignoring case', async () => {
		const a = await findOrCreateUser(db, someone());
		const b = await findOrCreateUser(db, someone());
		expect(await setUsername(db, a.id, 'KnightRider')).toBe(true);
		expect(await setUsername(db, b.id, 'knightrider')).toBe(false);
		// The same account may change its own case.
		expect(await setUsername(db, a.id, 'knightRider')).toBe(true);
		// Once cleared, it is free again.
		expect(await setUsername(db, a.id, null)).toBe(true);
		expect(await setUsername(db, b.id, 'KNIGHTRIDER')).toBe(true);
	});

	it('keeps the username when Google sends a new name', async () => {
		const identity = someone();
		const user = await findOrCreateUser(db, identity);
		await setUsername(db, user.id, `keep-${user.id.slice(0, 8)}`);
		const again = await findOrCreateUser(db, { ...identity, name: 'New Name' });
		expect(again.username).toBe(`keep-${user.id.slice(0, 8)}`);
	});
});

describe('sessions', () => {
	it('stores only a hash of the token', async () => {
		const user = await findOrCreateUser(db, someone());
		const { token, session } = await createSession(db, user.id, NOW);
		expect(session.tokenHash).toBe(hashToken(token));
		expect(JSON.stringify(await db.select().from(sessions))).not.toContain(token);
	});

	it('finds the user for a token, and nobody for an unknown one', async () => {
		const user = await findOrCreateUser(db, someone());
		const { token } = await createSession(db, user.id, NOW);
		expect((await validateSession(db, token, NOW))?.user.id).toBe(user.id);
		expect(await validateSession(db, token + 'x', NOW)).toBeNull();
		expect(await validateSession(db, '', NOW)).toBeNull();
	});

	it('slides the expiry forward when used, at most once a day', async () => {
		const user = await findOrCreateUser(db, someone());
		const { token, session } = await createSession(db, user.id, NOW);
		const soon = new Date(NOW.getTime() + 60_000);
		expect((await validateSession(db, token, soon))!.session.expiresAt).toEqual(session.expiresAt);

		const later = new Date(NOW.getTime() + 80 * DAY);
		const used = await validateSession(db, token, later);
		expect(used!.session.expiresAt.getTime()).toBe(later.getTime() + SESSION_DAYS * DAY);
		// Still valid long after the first 90 days, because it was used.
		expect(await validateSession(db, token, new Date(NOW.getTime() + 150 * DAY))).not.toBeNull();
	});

	it('ends after 90 days unused', async () => {
		const user = await findOrCreateUser(db, someone());
		const { token } = await createSession(db, user.id, NOW);
		const expired = new Date(NOW.getTime() + SESSION_DAYS * DAY);
		expect(await validateSession(db, token, expired)).toBeNull();
		expect(await validateSession(db, token, NOW)).toBeNull();
	});

	it('ends at once on sign-out', async () => {
		const user = await findOrCreateUser(db, someone());
		const { token, session } = await createSession(db, user.id, NOW);
		await endSession(db, session.id);
		expect(await validateSession(db, token, NOW)).toBeNull();
	});
});

describe('progress', () => {
	const T = NOW.getTime();
	const run = (id: string, at: number): ProgressEvent => ({
		id,
		at,
		kind: 'run',
		opening: 'italian-game',
		line: 'fried-liver',
		level: 'medium',
		results: [{ hints: 1, missed: false }]
	});

	it('gives events back as they were sent, oldest first', async () => {
		const user = await findOrCreateUser(db, someone());
		const list: ProgressEvent[] = [
			run('event-0002', T + 1000),
			{ id: 'event-0001', at: T, kind: 'learned', opening: 'italian-game', line: 'fried-liver' },
			{ id: 'event-0003', at: T + 2000, kind: 'study' },
			{ id: 'event-0004', at: T + 3000, kind: 'quiz', opening: 'italian-game', clean: 5, total: 6 }
		];
		expect(await addEvents(db, user.id, list, NOW)).toBe(4);
		expect(await listEvents(db, user.id)).toEqual([list[1], list[0], list[2], list[3]]);
	});

	it('stores an event sent twice once, and keeps the first copy', async () => {
		const user = await findOrCreateUser(db, someone());
		await addEvents(db, user.id, [run('event-0001', T)], NOW);
		expect(
			await addEvents(db, user.id, [run('event-0001', T + 5), run('event-0002', T)], NOW)
		).toBe(1);
		const saved = await listEvents(db, user.id);
		expect(saved.map((e) => [e.id, e.at])).toEqual([
			['event-0001', T],
			['event-0002', T]
		]);
	});

	it('keeps each learner to their own log, even with the same event ids', async () => {
		const a = await findOrCreateUser(db, someone());
		const b = await findOrCreateUser(db, someone());
		await addEvents(db, a.id, [run('event-0001', T)], NOW);
		await addEvents(db, b.id, [run('event-0001', T + 1)], NOW);
		expect((await listEvents(db, a.id)).map((e) => e.at)).toEqual([T]);
		expect((await listEvents(db, b.id)).map((e) => e.at)).toEqual([T + 1]);
	});

	it('can be cleared to start over, keeping the account and other learners', async () => {
		const user = await findOrCreateUser(db, someone());
		const other = await findOrCreateUser(db, someone());
		const { token } = await createSession(db, user.id, NOW);
		await addEvents(db, user.id, [run('event-0001', T)], NOW);
		await addEvents(db, other.id, [run('event-0001', T)], NOW);
		await clearEvents(db, user.id);
		expect(await listEvents(db, user.id)).toEqual([]);
		expect(await listEvents(db, other.id)).toHaveLength(1);
		expect((await validateSession(db, token, NOW))?.user.id).toBe(user.id);
		// Events sent again after starting over count again.
		expect(await addEvents(db, user.id, [run('event-0001', T)], NOW)).toBe(1);
	});

	it('goes, with the sessions, when the account is deleted', async () => {
		const user = await findOrCreateUser(db, someone());
		const { token } = await createSession(db, user.id, NOW);
		await addEvents(db, user.id, [run('event-0001', T)], NOW);
		await deleteUser(db, user.id);
		expect(await listEvents(db, user.id)).toEqual([]);
		expect(await validateSession(db, token, NOW)).toBeNull();
	});
});

describe('test sign-in', () => {
	it('is on only in development and previews', () => {
		expect(testSignInEnabled(true, undefined)).toBe(true);
		expect(testSignInEnabled(false, 'preview')).toBe(true);
		expect(testSignInEnabled(false, 'production')).toBe(false);
		expect(testSignInEnabled(true, 'production')).toBe(false);
		expect(testSignInEnabled(false, undefined)).toBe(false);
		expect(testSignInEnabled(false, 'development')).toBe(false);
	});

	it('only makes up accounts that no Google account can be', () => {
		expect(testIdentity('  Ada Lovelace ')).toEqual({
			sub: 'test:ada-lovelace@example.test',
			email: 'ada-lovelace@example.test',
			name: 'Ada Lovelace'
		});
		expect(testIdentity('someone@gmail.com')!.email).toBe('someone-gmail-com@example.test');
		expect(testIdentity(' !! ')).toBeNull();
	});
});

describe('safeBack', () => {
	it('keeps a path on this site', () => {
		expect(safeBack('/openings/italian-game/quiz?x=1')).toBe('/openings/italian-game/quiz?x=1');
	});

	it('refuses anything that could lead off the site', () => {
		for (const bad of [
			null,
			'',
			'https://example.com',
			'//example.com',
			'/\\example.com',
			'/\t/example.com',
			'/auth/google',
			'openings'
		]) {
			expect(safeBack(bad)).toBe('/');
		}
	});
});

describe('readIdToken', () => {
	const token = (claims: Record<string, unknown>) =>
		[
			Buffer.from('{"alg":"RS256"}').toString('base64url'),
			Buffer.from(JSON.stringify(claims)).toString('base64url'),
			'signature'
		].join('.');
	const good = {
		iss: 'https://accounts.google.com',
		aud: 'client',
		exp: NOW.getTime() / 1000 + 60,
		sub: '123',
		email: ' Learner@Example.com ',
		name: 'Learner'
	};

	it('reads who a token is for', () => {
		expect(readIdToken(token(good), 'client', NOW)).toEqual({
			sub: '123',
			email: 'learner@example.com',
			name: 'Learner'
		});
	});

	it('refuses a token from elsewhere, for another app, expired, or missing who it is for', () => {
		for (const claims of [
			{ ...good, iss: 'https://example.com' },
			{ ...good, aud: 'other' },
			{ ...good, exp: NOW.getTime() / 1000 - 1 },
			{ ...good, sub: '' },
			{ ...good, email: undefined }
		]) {
			expect(() => readIdToken(token(claims), 'client', NOW)).toThrow(InvalidIdTokenError);
		}
		expect(() => readIdToken('nonsense', 'client', NOW)).toThrow(InvalidIdTokenError);
	});
});
