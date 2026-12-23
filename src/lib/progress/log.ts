import {
	dayKey,
	emptyLine,
	LEVELS,
	recordRun,
	type Level,
	type LineProgress,
	type MoveResult
} from './scoring.ts';
import { passesOf, recordQuiz, type QuizRecord } from './quiz.ts';

/**
 * Progress is a log of what the learner did. Scores, quiz passes, due dates and
 * the streak are worked out from the log with the scoring rules, so nothing
 * derived is ever stored. The same log lives in the tab while signed out and in
 * the account once signed in, and merging the two is a union by id: each event
 * gets a random id in the browser, so sending one twice counts it once.
 */

/** Progress worked out from the log: what the screens read. */
export interface Progress {
	/** By "<opening>/<line>". */
	lines: Record<string, LineProgress>;
	/** Local dates with at least one finished run or study session. */
	days: string[];
	/** The latest quiz on each opening, by opening id. */
	quizzes: Record<string, QuizRecord>;
}

interface Base {
	/** Made in the browser, unique per learner. */
	id: string;
	/** Milliseconds since 1970. */
	at: number;
}

export type ProgressEvent = Base &
	(
		| { kind: 'learned'; opening: string; line: string }
		| { kind: 'run'; opening: string; line: string; level: Level; results: MoveResult[] }
		/** A finished quiz prep session: a day of practice that changes no score. */
		| { kind: 'study' }
		/**
		 * Where a quiz try stands. A try is saved at its first move, as not passed,
		 * and again after each scenario, and its latest record is the one that
		 * counts, so a try left partway counts as not passed. `voided` cancels a
		 * try the engine failed during. Tries saved before `attempt` was kept are
		 * one record each.
		 */
		| {
				kind: 'quiz';
				opening: string;
				clean: number;
				total: number;
				attempt?: string;
				voided?: true;
		  }
		/**
		 * Progress the prototype kept in the browser before sign-in existed. It has
		 * no history, so it is carried over as it was.
		 */
		| { kind: 'import'; progress: Progress }
	);

export type EventKind = ProgressEvent['kind'];

/** Distributes Omit over the union, so each kind keeps its own fields. */
export type NewEvent = ProgressEvent extends infer E
	? E extends ProgressEvent
		? Omit<E, 'id' | 'at'>
		: never
	: never;

export const lineKey = (opening: string, line: string) => `${opening}/${line}`;

export function emptyProgress(): Progress {
	return { lines: {}, days: [], quizzes: {} };
}

/** Oldest first. Events at the same moment are put in a fixed order by id. */
function byTime(a: ProgressEvent, b: ProgressEvent): number {
	return a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Two records of one line, joined: the latest result at each level, "learned"
 * from either, and the run streak of the one played last.
 */
function mergeLine(a: LineProgress | undefined, b: LineProgress): LineProgress {
	if (!a) return b;
	const newer = (b.lastRun ?? -1) > (a.lastRun ?? -1) ? b : a;
	const levels: LineProgress['levels'] = {};
	for (const level of LEVELS) {
		const x = a.levels[level];
		const y = b.levels[level];
		const latest = x && y ? (y.at > x.at ? y : x) : (x ?? y);
		if (latest) levels[level] = latest;
	}
	return { ...newer, levels, learned: a.learned || b.learned };
}

/** Two records of one quiz, joined: the latest try, and the passes of the one with more. */
function mergeQuiz(a: QuizRecord | undefined, b: QuizRecord): QuizRecord {
	if (!a) return b;
	const latest = b.at > a.at ? b : a;
	const passed = passesOf(b) > passesOf(a) ? b : passesOf(a) > passesOf(b) ? a : latest;
	return {
		...latest,
		passedAt: passed.passedAt,
		passes: passed.passes,
		passDates: passed.passDates
	};
}

export function fold(events: readonly ProgressEvent[]): Progress {
	const out = emptyProgress();
	const days = new Set<string>();
	const sorted = [...events].sort(byTime);
	/**
	 * The record that stands for each quiz try, by its attempt id: a void, or
	 * else the one with the most scenarios clean. A try's clean count only
	 * grows, so this is its furthest point, whatever the clock said.
	 */
	const latest = new Map<string, ProgressEvent & { kind: 'quiz' }>();
	for (const e of sorted) {
		if (e.kind !== 'quiz' || !e.attempt) continue;
		const held = latest.get(e.attempt);
		if (!held || (!held.voided && (e.voided || e.clean >= held.clean))) latest.set(e.attempt, e);
	}
	for (const e of sorted) {
		switch (e.kind) {
			case 'learned': {
				const k = lineKey(e.opening, e.line);
				out.lines[k] = { ...(out.lines[k] ?? emptyLine()), learned: true };
				break;
			}
			case 'run': {
				const k = lineKey(e.opening, e.line);
				out.lines[k] = recordRun(out.lines[k] ?? emptyLine(), e.level, e.results, e.at);
				days.add(dayKey(e.at));
				break;
			}
			case 'study':
				days.add(dayKey(e.at));
				break;
			case 'quiz': {
				if (e.attempt && latest.get(e.attempt) !== e) break;
				if (e.voided) break;
				// A try saved with an attempt id was made under waits counted in hours.
				const byHours = e.attempt !== undefined;
				out.quizzes[e.opening] = recordQuiz(
					out.quizzes[e.opening],
					e.clean,
					e.total,
					e.at,
					byHours
				);
				break;
			}
			case 'import': {
				for (const [k, line] of Object.entries(e.progress.lines)) {
					out.lines[k] = mergeLine(out.lines[k], line);
				}
				for (const day of e.progress.days) days.add(day);
				for (const [opening, quiz] of Object.entries(e.progress.quizzes)) {
					out.quizzes[opening] = mergeQuiz(out.quizzes[opening], quiz);
				}
				break;
			}
		}
	}
	out.days = [...days].sort();
	return out;
}

/** Union by id. Where both have an event, the first list's copy is kept. */
export function mergeEvents(
	a: readonly ProgressEvent[],
	b: readonly ProgressEvent[]
): ProgressEvent[] {
	const seen = new Set(a.map((e) => e.id));
	return [...a, ...b.filter((e) => !seen.has(e.id))];
}

/*
 * Reading events from outside: the tab's storage, or a request to the server.
 * Anything malformed is dropped, not repaired.
 */

const ID = /^[A-Za-z0-9_-]{8,64}$/;
/** An opening or line id. Lesson ids are checked against it, so no line's progress is dropped. */
export const SLUG = /^[a-z0-9-]{1,64}$/;
/** No learner played before the project began, or will play far ahead of the server's clock. */
const EARLIEST = Date.UTC(2026, 0, 1);
const AHEAD = 24 * 60 * 60 * 1000;
const MAX_MOVES = 200;
/** An imported record of more lines than this is not the prototype's. */
const MAX_IMPORTED_LINES = 2000;

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown, max: number): v is number =>
	Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const isTime = (v: unknown, now: number): v is number =>
	typeof v === 'number' && Number.isFinite(v) && v >= EARLIEST && v <= now + AHEAD;
const isSlug = (v: unknown): v is string => typeof v === 'string' && SLUG.test(v);

function readResults(v: unknown): MoveResult[] | null {
	if (!Array.isArray(v) || v.length > MAX_MOVES) return null;
	const out: MoveResult[] = [];
	for (const r of v) {
		if (!isObject(r) || !isCount(r.hints, 2) || typeof r.missed !== 'boolean') return null;
		out.push({ hints: r.hints, missed: r.missed });
	}
	return out;
}

function readLine(v: unknown, now: number): LineProgress | null {
	if (!isObject(v) || typeof v.learned !== 'boolean' || !isObject(v.levels)) return null;
	if (!isCount(v.cleanRuns, 10_000)) return null;
	const levels: LineProgress['levels'] = {};
	for (const level of LEVELS) {
		const r = v.levels[level];
		if (r === undefined) continue;
		if (!isObject(r) || typeof r.accuracy !== 'number' || !isTime(r.at, now)) return null;
		if (!(r.accuracy >= 0 && r.accuracy <= 1)) return null;
		levels[level] = { accuracy: r.accuracy, at: r.at };
	}
	if (v.lastRun !== undefined && !isTime(v.lastRun, now)) return null;
	const line: LineProgress = { learned: v.learned, levels, cleanRuns: v.cleanRuns };
	if (v.lastRun !== undefined) line.lastRun = v.lastRun;
	return line;
}

function readQuiz(v: unknown, now: number): QuizRecord | null {
	if (!isObject(v) || !isTime(v.at, now) || !isCount(v.total, 100) || !isCount(v.clean, 100)) {
		return null;
	}
	const quiz: QuizRecord = { at: v.at, clean: v.clean, total: v.total };
	if (v.passedAt !== undefined) {
		if (!isTime(v.passedAt, now)) return null;
		quiz.passedAt = v.passedAt;
	}
	if (v.passes !== undefined) {
		if (!isCount(v.passes, 1000)) return null;
		quiz.passes = v.passes;
	}
	if (v.passDates !== undefined) {
		if (!Array.isArray(v.passDates) || v.passDates.length > 1000) return null;
		if (!v.passDates.every((d) => isTime(d, now))) return null;
		quiz.passDates = v.passDates;
	}
	return quiz;
}

/** Progress in the prototype's format, or null. */
export function readProgress(v: unknown, now: number): Progress | null {
	if (!isObject(v) || !isObject(v.lines) || !Array.isArray(v.days)) return null;
	const entries = Object.entries(v.lines);
	if (entries.length > MAX_IMPORTED_LINES || v.days.length > 10_000) return null;
	const out = emptyProgress();
	for (const [k, raw] of entries) {
		const [opening, line, ...rest] = k.split('/');
		if (rest.length || !isSlug(opening) || !isSlug(line)) return null;
		const parsed = readLine(raw, now);
		if (!parsed) return null;
		out.lines[k] = parsed;
	}
	if (!v.days.every((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))) return null;
	out.days = v.days as string[];
	for (const [opening, raw] of Object.entries(isObject(v.quizzes) ? v.quizzes : {})) {
		const parsed = readQuiz(raw, now);
		if (!isSlug(opening) || !parsed) return null;
		out.quizzes[opening] = parsed;
	}
	return out;
}

/** One event, checked field by field, or null. `now` bounds its time. */
export function readEvent(v: unknown, now: number): ProgressEvent | null {
	if (!isObject(v) || typeof v.id !== 'string' || !ID.test(v.id) || !isTime(v.at, now)) {
		return null;
	}
	const base = { id: v.id, at: v.at };
	switch (v.kind) {
		case 'learned':
			if (!isSlug(v.opening) || !isSlug(v.line)) return null;
			return { ...base, kind: 'learned', opening: v.opening, line: v.line };
		case 'run': {
			const results = readResults(v.results);
			if (!isSlug(v.opening) || !isSlug(v.line) || !results) return null;
			if (!LEVELS.includes(v.level as Level)) return null;
			const level = v.level as Level;
			return { ...base, kind: 'run', opening: v.opening, line: v.line, level, results };
		}
		case 'study':
			return { ...base, kind: 'study' };
		case 'quiz': {
			if (!isSlug(v.opening) || !isCount(v.total, 100) || !isCount(v.clean, 100)) return null;
			if (v.clean > v.total) return null;
			const quiz: Extract<ProgressEvent, { kind: 'quiz' }> = {
				...base,
				kind: 'quiz',
				opening: v.opening,
				clean: v.clean,
				total: v.total
			};
			if (v.attempt !== undefined) {
				if (typeof v.attempt !== 'string' || !ID.test(v.attempt)) return null;
				quiz.attempt = v.attempt;
			}
			if (v.voided !== undefined) {
				if (v.voided !== true) return null;
				quiz.voided = true;
			}
			return quiz;
		}
		case 'import': {
			const progress = readProgress(v.progress, now);
			return progress && { ...base, kind: 'import', progress };
		}
		default:
			return null;
	}
}

/** The events of a list that pass `readEvent`, or null when it is not a list. */
export function readEvents(v: unknown, now: number): ProgressEvent[] | null {
	if (!Array.isArray(v)) return null;
	return v.map((e) => readEvent(e, now)).filter((e): e is ProgressEvent => e !== null);
}

/** A new random id for an event. */
export function eventId(): string {
	// Not randomUUID, which a phone on the local network cannot use over plain http.
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
