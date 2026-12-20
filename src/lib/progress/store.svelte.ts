import {
	dayKey,
	emptyLine,
	recordRun,
	type Level,
	type LineProgress,
	type MoveResult
} from './scoring.ts';

/**
 * Progress for the person using this browser, kept in localStorage.
 *
 * This is the signed-out store. Signed-in progress will live in the database
 * and replace this module's load and save.
 */

/** False during tests and server rendering. */
const browser = typeof localStorage !== 'undefined';

const KEY = 'rookie-moves:progress:v1';

interface Saved {
	lines: Record<string, LineProgress>;
	/** Local dates with at least one finished run. */
	days: string[];
}

function load(): Saved {
	if (!browser) return { lines: {}, days: [] };
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
		if (saved && typeof saved.lines === 'object' && Array.isArray(saved.days)) return saved;
	} catch {
		// Unreadable progress is treated as none.
	}
	return { lines: {}, days: [] };
}

const data = $state<Saved>(load());

function save() {
	if (browser) localStorage.setItem(KEY, JSON.stringify(data));
}

const key = (openingId: string, lineId: string) => `${openingId}/${lineId}`;

export const progress = {
	line(openingId: string, lineId: string): LineProgress {
		return data.lines[key(openingId, lineId)] ?? emptyLine();
	},
	get days(): string[] {
		return data.days;
	},
	markLearned(openingId: string, lineId: string) {
		const k = key(openingId, lineId);
		data.lines[k] = { ...(data.lines[k] ?? emptyLine()), learned: true };
		save();
	},
	finishRun(openingId: string, lineId: string, level: Level, results: MoveResult[]) {
		const k = key(openingId, lineId);
		const now = Date.now();
		data.lines[k] = recordRun(data.lines[k] ?? emptyLine(), level, results, now);
		const today = dayKey(now);
		if (!data.days.includes(today)) data.days.push(today);
		save();
	}
};
