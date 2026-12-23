/**
 * Scoring and review rules. Pure functions, so they can be tested and later
 * shared with the server.
 *
 * These are the prototype's rules and are expected to change:
 * - A move is worth 1 when played right first time, 0.5 after the first hint,
 *   and 0 after a mistake, the second hint, or a revealed answer.
 * - A run's score is its accuracy times the level's cap, so only a clean run
 *   on Hard reaches 100.
 * - A line's score is its best level result, taking the latest run at each
 *   level. A line at 100 is "solid". "Mastered" is kept for a whole opening,
 *   after three quiz passes (see quiz.ts).
 * - Every level is open from the start. Coming back on other days is asked for
 *   by the opening quiz (see quiz.ts), not by the levels.
 * - A line comes up for a refresh after an interval that grows with each
 *   clean run in a row. Past that point the score fades slowly.
 */

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: Level[] = ['easy', 'medium', 'hard'];
export const LEVEL_NAME: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
export const LEVEL_CAP: Record<Level, number> = { easy: 40, medium: 70, hard: 100 };

/**
 * Days until a line is due again, by clean runs in a row. The gap grows with
 * each one and stops at the last step, so nothing is ever known for good. The
 * opening quiz spaces its passes on the same ladder.
 */
export const INTERVAL_DAYS = [1, 3, 7, 14, 30, 60, 90];

export const DAY = 24 * 60 * 60 * 1000;

/** Whole calendar days from one time to another: 1 from late evening to the next morning. */
export function daysBetween(from: number, to: number): number {
	// Noon to noon, so a clock change in between cannot round a day away.
	const noon = (time: number) => new Date(time).setHours(12, 0, 0, 0);
	return Math.round((noon(to) - noon(from)) / DAY);
}

export interface MoveResult {
	/** Hints taken on this move: 0, 1 (a clue) or 2 (the move was shown). */
	hints: number;
	/** A mistake was played, or the answer was revealed. */
	missed: boolean;
}

export interface LevelResult {
	accuracy: number;
	at: number;
}

export interface LineProgress {
	/** The learner has stepped through Learn mode to the end. */
	learned: boolean;
	levels: Partial<Record<Level, LevelResult>>;
	/** Clean runs in a row, at any level. */
	cleanRuns: number;
	lastRun?: number;
}

export type Status = 'new' | 'fresh' | 'refresh' | 'solid';

export function emptyLine(): LineProgress {
	return { learned: false, levels: {}, cleanRuns: 0 };
}

export function moveScore(r: MoveResult): number {
	if (r.missed || r.hints >= 2) return 0;
	return r.hints === 1 ? 0.5 : 1;
}

export function accuracyOf(results: MoveResult[]): number {
	if (!results.length) return 0;
	return results.reduce((sum, r) => sum + moveScore(r), 0) / results.length;
}

export function runScore(level: Level, accuracy: number): number {
	return Math.round(LEVEL_CAP[level] * accuracy);
}

export function recordRun(
	line: LineProgress,
	level: Level,
	results: MoveResult[],
	now: number
): LineProgress {
	const accuracy = accuracyOf(results);
	return {
		...line,
		levels: { ...line.levels, [level]: { accuracy, at: now } },
		cleanRuns: accuracy === 1 ? line.cleanRuns + 1 : 0,
		lastRun: now
	};
}

/** A line's score before any fading: the best of the latest run at each level. */
export function rawScore(line: LineProgress): number {
	return Math.max(0, ...LEVELS.map((l) => runScore(l, line.levels[l]?.accuracy ?? 0)));
}

export function dueAt(line: LineProgress): number | undefined {
	if (line.lastRun === undefined) return undefined;
	const days = INTERVAL_DAYS[Math.min(line.cleanRuns, INTERVAL_DAYS.length - 1)];
	return line.lastRun + days * DAY;
}

export function isDue(line: LineProgress, now: number): boolean {
	const due = dueAt(line);
	return due !== undefined && now >= due;
}

/** A line's score as shown: it loses 2% a day once a line is due, down to half. */
export function score(line: LineProgress, now: number): number {
	const raw = rawScore(line);
	const due = dueAt(line);
	if (due === undefined || now < due) return raw;
	const daysOver = (now - due) / DAY;
	return Math.round(raw * Math.max(0.5, 1 - 0.02 * daysOver));
}

export function statusOf(line: LineProgress, now: number): Status {
	if (line.lastRun === undefined) return 'new';
	if (isDue(line, now)) return 'refresh';
	return rawScore(line) === 100 ? 'solid' : 'fresh';
}

/** An opening's line score is the average over all its lines; unplayed lines count as 0. */
export function openingScore(lines: LineProgress[], now: number): number {
	if (!lines.length) return 0;
	return Math.round(lines.reduce((sum, l) => sum + score(l, now), 0) / lines.length);
}

/** The level to suggest next: the lowest one without a clean run. */
export function suggestedLevel(line: LineProgress): Level {
	return LEVELS.find((l) => (line.levels[l]?.accuracy ?? 0) < 1) ?? 'hard';
}

export function dayKey(time: number): string {
	const d = new Date(time);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Days in a row with at least one run, counting back from today or yesterday. */
export function streak(days: string[], now: number): number {
	const played = new Set(days);
	const cursor = new Date(now);
	cursor.setHours(12, 0, 0, 0);
	if (!played.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
	let count = 0;
	while (played.has(dayKey(cursor.getTime()))) {
		count++;
		cursor.setDate(cursor.getDate() - 1);
	}
	return count;
}
