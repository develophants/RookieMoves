import {
	dayKey,
	emptyLine,
	recordRun,
	type Level,
	type LineProgress,
	type MoveResult
} from './scoring.ts';
import { recordQuiz, type QuizRecord } from './quiz.ts';

/**
 * Progress for the person using this browser, kept in localStorage.
 *
 * This is a stand-in until sign-in exists, so that testing can span days. The
 * agreed rule is that nothing is saved without signing in: signed-out progress
 * will last for the visit only, and saved progress will live in the database.
 */

/** False during tests and server rendering. */
const browser = typeof localStorage !== 'undefined';

const KEY = 'rookie-moves:progress:v1';

interface Saved {
	lines: Record<string, LineProgress>;
	/** Local dates with at least one finished run or study session. */
	days: string[];
	/** The latest quiz on each opening, by opening id. */
	quizzes: Record<string, QuizRecord>;
}

function load(): Saved {
	if (!browser) return { lines: {}, days: [], quizzes: {} };
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
		if (saved && typeof saved.lines === 'object' && Array.isArray(saved.days)) {
			// Progress saved before quizzes existed has none.
			return { lines: saved.lines, days: saved.days, quizzes: saved.quizzes ?? {} };
		}
	} catch {
		// Unreadable progress is treated as none.
	}
	return { lines: {}, days: [], quizzes: {} };
}

const data = $state<Saved>(load());

function save() {
	if (browser) localStorage.setItem(KEY, JSON.stringify(data));
}

const key = (openingId: string, lineId: string) => `${openingId}/${lineId}`;

/** Counts today toward the streak. */
function markToday(now: number) {
	const today = dayKey(now);
	if (!data.days.includes(today)) data.days.push(today);
}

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
		markToday(now);
		save();
	},
	/** A finished quiz prep session. It counts as a day of practice and changes no score. */
	studied() {
		markToday(Date.now());
		save();
	},
	quiz(openingId: string): QuizRecord | undefined {
		return data.quizzes[openingId];
	},
	finishQuiz(openingId: string, clean: number, total: number) {
		data.quizzes[openingId] = recordQuiz(data.quizzes[openingId], clean, total, Date.now());
		save();
	}
};
