import { emptyLine, type Level, type LineProgress, type MoveResult } from './scoring.ts';
import type { QuizRecord } from './quiz.ts';
import {
	eventId,
	fold,
	lineKey,
	mergeEvents,
	readEvents,
	readProgress,
	type NewEvent,
	type ProgressEvent
} from './log.ts';

/**
 * The learner's progress, as a log of events (see log.ts).
 *
 * Nothing is saved without signing in. Signed out, the log lives in the tab's
 * session storage: it survives a reload and the trip to Google and back, and is
 * gone when the tab closes. Signed in, the account holds the log. Events made in
 * the tab are sent to the account as they happen, and any the account does not
 * have yet, such as a signed-out visit's, are sent when the tab connects.
 *
 * Events the account does not have yet wait in the tab under that account's own
 * key, so they can only ever go to that account: not to the signed-out visit
 * after signing out, and not to someone else who signs in next in the same tab.
 *
 * The prototype kept progress in the browser's local storage. It is still read,
 * and it moves into the account at the first sign-in, after which it is removed.
 */

/** False during tests and server rendering. */
const browser = typeof sessionStorage !== 'undefined';

/** The signed-out visit's events. Signing in moves them to the account's key. */
const VISIT_KEY = 'rookie-moves:visit:v1';
/** Events an account does not have yet, made while it was signed in or moved from a visit. */
const unsentKey = (accountId: string) => `rookie-moves:unsent:v1:${accountId}`;
/** The prototype's progress. Read, never written, except to give it an id. */
const LEGACY_KEY = 'rookie-moves:progress:v1';

function readStored(key: string): ProgressEvent[] {
	if (!browser) return [];
	try {
		return readEvents(JSON.parse(sessionStorage.getItem(key) ?? '[]'), Date.now()) ?? [];
	} catch {
		return [];
	}
}

function writeStored(key: string, events: ProgressEvent[]) {
	if (!browser) return;
	if (events.length) sessionStorage.setItem(key, JSON.stringify(events));
	else sessionStorage.removeItem(key);
}

/** The prototype's progress as one import event, or nothing. */
function readLegacy(): ProgressEvent[] {
	if (!browser) return [];
	try {
		const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null') as {
			importId?: unknown;
			importAt?: unknown;
		} | null;
		const now = Date.now();
		const progress = readProgress(raw, now);
		if (!raw || !progress) return [];
		// The same id every time, so it is imported once however often it is read.
		if (typeof raw.importId !== 'string' || typeof raw.importAt !== 'number') {
			raw.importId = eventId();
			raw.importAt = now;
			localStorage.setItem(LEGACY_KEY, JSON.stringify(raw));
		}
		return [{ id: raw.importId as string, at: raw.importAt as number, kind: 'import', progress }];
	} catch {
		return [];
	}
}

export interface Account {
	id: string;
	name: string;
}

class Store {
	/** Every event known to this tab. */
	events = $state<ProgressEvent[]>(mergeEvents(readStored(VISIT_KEY), readLegacy()));
	/** Who is signed in, once connected. */
	account = $state<Account | null>(null);
	/** The account's log has been read into this tab. Until it is, the tab shows only part of it. */
	loaded = $state(false);
	/**
	 * The account's log has not been read yet, or the latest events could not be
	 * sent to it. Progress still counts for the visit.
	 */
	offline = $state(false);

	#derived = $derived(fold(this.events));
	#sending: Promise<void> | undefined;

	get lines() {
		return this.#derived.lines;
	}
	get days() {
		return this.#derived.days;
	}
	get quizzes() {
		return this.#derived.quizzes;
	}

	/** Where events the account does not have yet wait in the tab. */
	get #key(): string {
		return this.account ? unsentKey(this.account.id) : VISIT_KEY;
	}

	/**
	 * Loads the signed-in account's log and sends it what this tab has. Waited
	 * for before the first page shows, so no page reads half the progress.
	 */
	async connect(account: Account, fetcher: typeof fetch = fetch) {
		if (this.account?.id === account.id) return;
		this.account = account;
		this.loaded = false;
		// The signed-out visit now belongs to this account, and to no one who signs in after it.
		const key = unsentKey(account.id);
		writeStored(key, mergeEvents(readStored(key), readStored(VISIT_KEY)));
		writeStored(VISIT_KEY, []);
		this.events = mergeEvents(this.events, readStored(key));
		await this.send(fetcher);
	}

	/**
	 * Reads the account's log, if it has not been read yet, and sends it what it
	 * does not have. Either is tried again with the next event. One at a time.
	 */
	send(fetcher: typeof fetch = fetch): Promise<void> {
		const account = this.account;
		if (!account) return Promise.resolve();
		this.#sending = (this.#sending ?? Promise.resolve()).then(async () => {
			const loaded = this.loaded || (await this.#load(fetcher));
			const sent = await this.#post(unsentKey(account.id), fetcher);
			this.offline = !(loaded && sent);
		});
		return this.#sending;
	}

	/** Merges the account's log into the tab. False when it could not be read. */
	async #load(fetcher: typeof fetch): Promise<boolean> {
		try {
			const response = await fetcher('/api/progress');
			if (!response.ok) throw new Error(`status ${response.status}`);
			const body = (await response.json()) as { events?: unknown };
			const saved = readEvents(body.events, Date.now()) ?? [];
			this.events = mergeEvents(saved, this.events);
			this.loaded = true;
			return true;
		} catch {
			return false;
		}
	}

	/** Sends the account what waits for it under `key`. False when that could not be sent. */
	async #post(key: string, fetcher: typeof fetch): Promise<boolean> {
		const pending = mergeEvents(readStored(key), readLegacy());
		if (!pending.length) return true;
		try {
			const response = await fetcher('/api/progress', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ events: pending })
			});
			if (!response.ok) throw new Error(`status ${response.status}`);
			// Only what was sent is cleared: more may have been added meanwhile.
			const sent = new Set(pending.map((e) => e.id));
			writeStored(
				key,
				readStored(key).filter((e) => !sent.has(e.id))
			);
			if (pending.some((e) => e.kind === 'import')) localStorage.removeItem(LEGACY_KEY);
			return true;
		} catch {
			// Kept in the tab, and tried again with the next event or visit.
			return false;
		}
	}

	/**
	 * Deletes all progress, in the account and in this browser, so the learner
	 * starts over. Throws when the account's could not be deleted.
	 */
	async reset(fetcher: typeof fetch = fetch) {
		// A send still under way would put events back after the delete.
		await this.#sending;
		if (this.account) {
			const response = await fetcher('/api/progress', { method: 'DELETE' });
			if (!response.ok) throw new Error(`status ${response.status}`);
		}
		writeStored(this.#key, []);
		writeStored(VISIT_KEY, []);
		localStorage.removeItem(LEGACY_KEY);
		this.events = [];
	}

	add(event: NewEvent) {
		const e: ProgressEvent = { ...event, id: eventId(), at: Date.now() };
		this.events.push(e);
		const key = this.#key;
		writeStored(key, [...readStored(key), e]);
		void this.send();
	}
}

const store = new Store();

export const progress = {
	line(openingId: string, lineId: string): LineProgress {
		return store.lines[lineKey(openingId, lineId)] ?? emptyLine();
	},
	get days(): string[] {
		return store.days;
	},
	/** Every event known to this tab. Signed out, that is this visit's. */
	get events(): readonly ProgressEvent[] {
		return store.events;
	},
	get account() {
		return store.account;
	},
	get offline() {
		return store.offline;
	},
	/** Signed in, and the account's log has been read. */
	get loaded() {
		return store.loaded;
	},
	connect: (account: Account, fetcher?: typeof fetch) => store.connect(account, fetcher),
	/** Sends the account what this tab has not sent yet, as when the connection comes back. */
	send: () => store.send(),
	reset: () => store.reset(),
	markLearned(opening: string, line: string) {
		store.add({ kind: 'learned', opening, line });
	},
	finishRun(opening: string, line: string, level: Level, results: MoveResult[]) {
		store.add({ kind: 'run', opening, line, level, results });
	},
	/** A finished quiz prep session. It counts as a day of practice and changes no score. */
	studied() {
		store.add({ kind: 'study' });
	},
	quiz(openingId: string): QuizRecord | undefined {
		return store.quizzes[openingId];
	},
	/**
	 * Where a quiz try stands: `clean` of `total` scenarios clean so far. A try's
	 * latest record is the one that counts, so a try left partway is not a pass.
	 */
	quizTry(opening: string, attempt: string, clean: number, total: number) {
		store.add({ kind: 'quiz', opening, attempt, clean, total });
	},
	/**
	 * Cancels a quiz try the engine failed during. It counts neither way. Read
	 * without `voided`, as by a tab still on an older version, it is a try with
	 * nothing clean, never a pass.
	 */
	voidQuiz(opening: string, attempt: string, total: number) {
		store.add({ kind: 'quiz', opening, attempt, clean: 0, total, voided: true });
	}
};
