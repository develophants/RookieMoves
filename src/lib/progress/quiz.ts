import { daysBetween, INTERVAL_DAYS, type LineProgress } from './scoring.ts';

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
 *   pass: 1 day, then 3, 7, 14, 30, 60 and 90, where it stays.
 * - Three passes master the opening.
 * - Mastery stands for the length of the wait. Then the quiz opens again, and
 *   passing it renews the mastery for longer. It never becomes permanent.
 * - A quiz with a miss costs nothing and can be taken again at once.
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

/** Days until the quiz opens again: 0 when it is open. Counted in calendar days. */
export function quizOpensIn(record: QuizRecord | undefined, now: number): number {
	if (record?.passedAt === undefined) return 0;
	return Math.max(0, quizGap(passesOf(record)) - daysBetween(record.passedAt, now));
}

export function quizStatus(
	lines: LineProgress[],
	record: QuizRecord | undefined,
	now: number
): QuizStatus {
	if (lines.some((l) => !l.learned)) return 'locked';
	const open = quizOpensIn(record, now) === 0;
	if (passesOf(record) >= QUIZ_PASSES) return open ? 'retake' : 'mastered';
	return open ? 'ready' : 'waiting';
}

/** Where an opening's quiz stands, in the terms the screens need. */
export interface QuizStanding {
	status: QuizStatus;
	/** Passes that have counted. */
	passes: number;
	/** Days until the quiz opens again: 0 when it is open. */
	days: number;
	/** A time on the day it opens, or opened. Undefined before the first pass. */
	on?: number;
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
		days: quizOpensIn(record, now),
		on: quizOpensOn(record),
		since: record?.passedAt === undefined ? undefined : daysBetween(record.passedAt, now),
		next: quizGap(passes + 1)
	};
}

/** The day the quiz opens again, at noon. Undefined when it has never been passed. */
export function quizOpensOn(record: QuizRecord | undefined): number | undefined {
	if (record?.passedAt === undefined) return undefined;
	const day = new Date(record.passedAt);
	day.setHours(12, 0, 0, 0);
	day.setDate(day.getDate() + quizGap(passesOf(record)));
	return day.getTime();
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Feb 3". */
export function shortDate(time: number): string {
	const day = new Date(time);
	return `${MONTHS[day.getMonth()]} ${day.getDate()}`;
}

/*
 * How a wait is put into words. Up to a week away it is counted in days, and
 * past that it is a date, so a long wait reads as a calm fact and nothing ticks
 * down. `days` is how far off the day is and `on` is a time on that day.
 */

/** "tomorrow" or "in 3 days". */
export function inDays(days: number): string {
	return days === 1 ? 'tomorrow' : `in ${days} days`;
}

/** When something opens: "tomorrow", "in 3 days", or "on Feb 3" past a week. */
export function opensWhen(days: number, on: number): string {
	return days <= 7 ? inDays(days) : `on ${shortDate(on)}`;
}

/** How long something stands: "for 7 more days", or "until Feb 3" past a week. */
export function standsFor(days: number, on: number): string {
	if (days > 7) return `until ${shortDate(on)}`;
	return days === 1 ? 'for 1 more day' : `for ${days} more days`;
}

/** The day by name: "tomorrow", "on Tuesday", "next Saturday", or "on Feb 3" past a week. */
export function onDay(days: number, on: number): string {
	if (days <= 0) return 'today';
	if (days === 1) return 'tomorrow';
	const weekday = WEEKDAYS[new Date(on).getDay()];
	if (days < 7) return `on ${weekday}`;
	return days === 7 ? `next ${weekday}` : `on ${shortDate(on)}`;
}

/** How long ago a day was: "today", "yesterday", "3 days ago", "a week ago", or "on Feb 3" past a month. */
export function ago(days: number, on: number): string {
	if (days <= 0) return 'today';
	if (days === 1) return 'yesterday';
	if (days === 7) return 'a week ago';
	if (days > 28) return `on ${shortDate(on)}`;
	return days % 7 === 0 ? `${days / 7} weeks ago` : `${days} days ago`;
}

/** The record after a quiz with `clean` of `total` scenarios played without a miss. */
export function recordQuiz(
	previous: QuizRecord | undefined,
	clean: number,
	total: number,
	now: number
): QuizRecord {
	// A pass counts only while the quiz is open, so the waits cannot be skipped.
	const counts = clean === total && quizOpensIn(previous, now) === 0;
	return {
		at: now,
		clean,
		total,
		passedAt: counts ? now : previous?.passedAt,
		passes: passesOf(previous) + (counts ? 1 : 0),
		passDates: counts ? [...(previous?.passDates ?? []), now] : previous?.passDates
	};
}
