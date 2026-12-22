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
 * The prototype kept progress in the browser's local storage. It is still read,
 * and it moves into the account at the first sign-in, after which it is removed.
 */

/** False during tests and server rendering. */
const browser = typeof sessionStorage !== 'undefined';

/** Events the account does not have yet: all of them while signed out. */
const VISIT_KEY = 'rookie-moves:visit:v1';
/** The prototype's progress. Read, never written, except to give it an id. */
const LEGACY_KEY = 'rookie-moves:progress:v1';

function readVisit(): ProgressEvent[] {
	if (!browser) return [];
	try {
		return readEvents(JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? '[]'), Date.now()) ?? [];
	} catch {
		return [];
	}
}

function writeVisit(events: ProgressEvent[]) {
	if (!browser) return;
	if (events.length) sessionStorage.setItem(VISIT_KEY, JSON.stringify(events));
	else sessionStorage.removeItem(VISIT_KEY);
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
	events = $state<ProgressEvent[]>(mergeEvents(readVisit(), readLegacy()));
	/** Who is signed in, once connected. */
	account = $state<Account | null>(null);
	/** The account's log could not be read or written. Progress still counts for the visit. */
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

	/**
	 * Loads the signed-in account's log and sends it what this tab has. Waited
	 * for before the first page shows, so no page reads half the progress.
	 */
	async connect(account: Account, fetcher: typeof fetch = fetch) {
		if (this.account?.id === account.id) return;
		this.account = account;
		try {
			const response = await fetcher('/api/progress');
			if (!response.ok) throw new Error(`status ${response.status}`);
			const body = (await response.json()) as { events?: unknown };
			const saved = readEvents(body.events, Date.now()) ?? [];
			this.events = mergeEvents(saved, this.events);
			this.offline = false;
		} catch {
			this.offline = true;
		}
		await this.send(fetcher);
	}

	/** Sends what the account does not have yet. One send at a time. */
	send(fetcher: typeof fetch = fetch): Promise<void> {
		if (!this.account) return Promise.resolve();
		this.#sending = (this.#sending ?? Promise.resolve()).then(async () => {
			const pending = mergeEvents(readVisit(), readLegacy());
			if (!pending.length) return;
			try {
				const response = await fetcher('/api/progress', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ events: pending })
				});
				if (!response.ok) throw new Error(`status ${response.status}`);
				// Only what was sent is cleared: more may have been added meanwhile.
				const sent = new Set(pending.map((e) => e.id));
				writeVisit(readVisit().filter((e) => !sent.has(e.id)));
				if (pending.some((e) => e.kind === 'import')) localStorage.removeItem(LEGACY_KEY);
				this.offline = false;
			} catch {
				// Kept in the tab, and tried again with the next event or visit.
				this.offline = true;
			}
		});
		return this.#sending;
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
		writeVisit([]);
		localStorage.removeItem(LEGACY_KEY);
		this.events = [];
	}

	add(event: NewEvent) {
		const e: ProgressEvent = { ...event, id: eventId(), at: Date.now() };
		this.events.push(e);
		writeVisit([...readVisit(), e]);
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
	connect: (account: Account, fetcher?: typeof fetch) => store.connect(account, fetcher),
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
	finishQuiz(opening: string, clean: number, total: number) {
		store.add({ kind: 'quiz', opening, clean, total });
	}
};
