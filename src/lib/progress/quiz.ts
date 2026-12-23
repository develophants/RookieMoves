import { DAY, daysBetween, INTERVAL_DAYS, type LineProgress } from './scoring.ts';

/**
 * The opening quiz: every line of an opening in random order, with no hints
 * and no line names. Each scenario is scored as a Hard run of its line. It
 * opens once every line has been through Learn; how much to drill before
 * trying it is up to the learner.
 *
 * A quiz is passed when every scenario is clean. This is where the app asks
 * for returns on other days, because what is repeated in one sitting fades and
 * what is recalled again days later lasts:
 * - After a pass the quiz closes for a while, and the wait grows with each
 *   pass: 24 hours, then 3, 7, 14, 30, 60 and 90 days, where it stays. A wait
 *   is counted from the moment of the pass, so it is the same in every time
 *   zone.
 * - Three passes master the opening.
 * - Mastery stands for the length of the wait. Then the quiz opens again, and
 *   passing it renews the mastery for longer. It never becomes permanent.
 * - The quiz is meant to be serious. A try counts from its first move, and
 *   leaving it or starting again before the end counts as a try that was not
 *   passed. For now that costs nothing, and the quiz can be taken again at once.
 * - The quiz needs the engine, for moves the lessons do not cover. It does not
 *   start without the engine, and a try the engine fails during counts neither
 *   way.
 *
 * Quiz prep is a practice quiz as a study session: hints are free and nothing
 * is scored. It mixes only the lines the learner has drilled, on any level, so
 * it opens with the first finished drill, long before the quiz, and never
 * closes.
 */

/** The most scenarios in one quiz. */
export const QUIZ_MAX = 6;

/** Passes that master an opening. */
export const QUIZ_PASSES = 3;

/** The latest quiz taken on an opening, and the passes so far. */
export interface QuizRecord {
	at: number;
	/** Scenarios played without a miss. */
	clean: number;
	total: number;
	/** When every scenario of a quiz was last clean, in a quiz that counted. */
	passedAt?: number;
	/** Passes that counted: each one taken when the quiz was open. */
	passes?: number;
	/** When each counted pass was made, oldest first. Records saved before this was kept have none. */
	passDates?: number[];
}

export type QuizStatus =
	/** Some lines have not been through Learn yet. Quiz prep has its own rule: see `drilled`. */
	| 'locked'
	/** Open, and not mastered yet. */
	| 'ready'
	/** Closed after a pass, with passes still to go. */
	| 'waiting'
	/** Mastered, and closed until the mastery is due for renewal. */
	| 'mastered'
	/** Mastered before, and open again: a pass renews it. */
	| 'retake';

export interface QuizLine {
	id: string;
	/** The line's score as shown, 0 to 100. */
	score: number;
	due: boolean;
}

/**
 * Whether quiz prep can ask a line: it has a finished run on Easy, Medium or
 * Hard, clean or not. A quiz scenario counts as a Hard run, so it counts too.
 */
export function drilled(line: LineProgress): boolean {
	return line.lastRun !== undefined;
}

function shuffle<T>(items: T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/**
 * The lines of one quiz, in the order they are asked. An opening with more
 * lines than a quiz holds gives up its strongest ones: lines due for a refresh
 * go in first, then the lowest scores.
 */
export function pickScenarios(
	lines: QuizLine[],
	random: () => number = Math.random,
	max = QUIZ_MAX
): string[] {
	// Shuffling first means equally weak lines are not always dropped in file order.
	let pool = shuffle(lines, random);
	if (pool.length > max) {
		pool = pool.sort((a, b) => Number(b.due) - Number(a.due) || a.score - b.score).slice(0, max);
		pool = shuffle(pool, random);
	}
	return pool.map((l) => l.id);
}

/** Passes that have counted so far. */
export function passesOf(record: QuizRecord | undefined): number {
	// A record saved before passes were counted has at most the one it remembers.
	return record?.passes ?? (record?.passedAt === undefined ? 0 : 1);
}

/**
 * Days the quiz stays closed after a pass, given the passes so far. The same
 * ladder spaces out a line's refreshes, so the two do not pull against each
 * other.
 */
export function quizGap(passes: number): number {
	return INTERVAL_DAYS[Math.min(Math.max(passes, 1), INTERVAL_DAYS.length) - 1];
}

/**
 * When the quiz opens again: the latest pass that counted, plus the wait.
 * Undefined before the first pass.
 */
export function quizOpensAt(record: QuizRecord | undefined): number | undefined {
	if (record?.passedAt === undefined) return undefined;
	return record.passedAt + quizGap(passesOf(record)) * DAY;
}

/** Whether the wait after the latest pass is over. */
export function quizOpen(record: QuizRecord | undefined, now: number): boolean {
	const at = quizOpensAt(record);
	return at === undefined || now >= at;
}

/**
 * Until 2026-12-22, waits were counted in calendar days of the device's time
 * zone. Passes saved then keep the rule they were made under, so none is lost.
 */
function openByCalendar(record: QuizRecord | undefined, now: number): boolean {
	if (record?.passedAt === undefined) return true;
	return daysBetween(record.passedAt, now) >= quizGap(passesOf(record));
}

export function quizStatus(
	lines: LineProgress[],
	record: QuizRecord | undefined,
	now: number
): QuizStatus {
	if (lines.some((l) => !l.learned)) return 'locked';
	const open = quizOpen(record, now);
	if (passesOf(record) >= QUIZ_PASSES) return open ? 'retake' : 'mastered';
	return open ? 'ready' : 'waiting';
}

/** Where an opening's quiz stands, in the terms the screens need. */
export interface QuizStanding {
	status: QuizStatus;
	/** Passes that have counted. */
	passes: number;
	/** When the quiz opens again, or opened. Undefined before the first pass. */
	opensAt?: number;
	/** Days since the latest pass that counted. Undefined before the first pass. */
	since?: number;
	/** Days the mastery will stand for after the next pass. */
	next: number;
}

export function quizStanding(
	lines: LineProgress[],
	record: QuizRecord | undefined,
	now: number
): QuizStanding {
	const passes = passesOf(record);
	return {
		status: quizStatus(lines, record, now),
		passes,
		opensAt: quizOpensAt(record),
		since: record?.passedAt === undefined ? undefined : daysBetween(record.passedAt, now),
		next: quizGap(passes + 1)
	};
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Feb 3". */
export function shortDate(time: number): string {
	const day = new Date(time);
	return `${MONTHS[day.getMonth()]} ${day.getDate()}`;
}

/** "8:05 PM". */
export function clock(time: number): string {
	const day = new Date(time);
	const hour = day.getHours();
	const minutes = String(day.getMinutes()).padStart(2, '0');
	return `${hour % 12 || 12}:${minutes} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** A wait as a length: "24 hours" for the first, which ends at the minute of the pass, or "3 days". */
export function waitWords(days: number): string {
	return days === 1 ? '24 hours' : `${days} days`;
}

/*
 * How a wait is put into words. The quiz opens at the minute of the pass, so
 * on that day and the day before the time is given. Further off, up to a week
 * away it is counted in days, and past that it is a date, so a long wait reads
 * as a calm fact and nothing ticks down. `at` is when the wait ends.
 */

/** "today at 8:05 PM" or "tomorrow at 8:05 PM", or undefined when it is further off. */
function soon(at: number, now: number): string | undefined {
	const days = daysBetween(now, at);
	if (days <= 0) return `today at ${clock(at)}`;
	if (days === 1) return `tomorrow at ${clock(at)}`;
	return undefined;
}

/** When something opens: "tomorrow at 8:05 PM", "in 3 days", or "on Feb 3" past a week. */
export function opensWhen(at: number, now: number): string {
	const days = daysBetween(now, at);
	return soon(at, now) ?? (days <= 7 ? `in ${days} days` : `on ${shortDate(at)}`);
}

/** How long something stands: "until tomorrow at 8:05 PM", "for 5 more days", or "until Feb 3". */
export function standsFor(at: number, now: number): string {
	const days = daysBetween(now, at);
	if (days <= 0) return `until ${clock(at)} today`;
	if (days === 1) return `until tomorrow at ${clock(at)}`;
	return days <= 7 ? `for ${days} more days` : `until ${shortDate(at)}`;
}

/** The day by name: "tomorrow at 8:05 PM", "on Tuesday", "next Saturday", or "on Feb 3". */
export function onDay(at: number, now: number): string {
	const near = soon(at, now);
	if (near) return near;
	const days = daysBetween(now, at);
	const weekday = WEEKDAYS[new Date(at).getDay()];
	if (days < 7) return `on ${weekday}`;
	return days === 7 ? `next ${weekday}` : `on ${shortDate(at)}`;
}

/** How long ago a day was: "today", "yesterday", "3 days ago", "a week ago", or "on Feb 3" past a month. */
export function ago(days: number, on: number): string {
	if (days <= 0) return 'today';
	if (days === 1) return 'yesterday';
	if (days === 7) return 'a week ago';
	if (days > 28) return `on ${shortDate(on)}`;
	return days % 7 === 0 ? `${days / 7} weeks ago` : `${days} days ago`;
}

/**
 * The record after a quiz with `clean` of `total` scenarios played without a
 * miss. `byHours` is false only for a try saved before waits were counted in
 * hours.
 */
export function recordQuiz(
	previous: QuizRecord | undefined,
	clean: number,
	total: number,
	now: number,
	byHours = true
): QuizRecord {
	// A pass counts only while the quiz is open, so the waits cannot be skipped.
	const open = byHours ? quizOpen(previous, now) : openByCalendar(previous, now);
	const counts = clean === total && total > 0 && open;
	return {
		at: now,
		clean,
		total,
		passedAt: counts ? now : previous?.passedAt,
		passes: passesOf(previous) + (counts ? 1 : 0),
		passDates: counts ? [...(previous?.passDates ?? []), now] : previous?.passDates
	};
}
