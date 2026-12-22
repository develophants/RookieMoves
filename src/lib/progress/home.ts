import type { Line, Opening } from '#lib/lessons/types.ts';
import type { ProgressEvent } from './log.ts';
import {
	dayKey,
	LEVELS,
	rawScore,
	score,
	statusOf,
	suggestedLevel,
	type Level,
	type LineProgress,
	type Status
} from './scoring.ts';
import type { QuizRecord } from './quiz.ts';

/**
 * What Home puts first. Pure functions over the lessons and the progress, so
 * the choices can be tested without a browser.
 */

/** One line of an opening, with where the learner stands on it. */
export interface LineState {
	opening: Opening;
	line: Line;
	progress: LineProgress;
	/** The score as shown, faded when due. */
	score: number;
	status: Status;
}

export function lineState(
	opening: Opening,
	line: Line,
	progress: LineProgress,
	now: number
): LineState {
	return { opening, line, progress, score: score(progress, now), status: statusOf(progress, now) };
}

/** Learned or drilled. */
export const touched = (p: LineProgress) => p.learned || p.lastRun !== undefined;

/** An opening is in the repertoire once a line is learned or drilled, or its quiz taken. */
export function isStarted(lines: LineProgress[], quiz: QuizRecord | undefined): boolean {
	return lines.some(touched) || quiz !== undefined;
}

/** The big card at the top of Home. */
export type Lead =
	/** Lines due for a refresh, weakest first. */
	| { kind: 'review'; due: LineState[] }
	/** A learned line that is not solid yet, and the level to play it on. */
	| { kind: 'continue'; item: LineState; level: Level }
	/** Nothing to practice: the next new line of an opening already started. */
	| { kind: 'next'; item: LineState }
	/** Every started line is solid, and none is due. */
	| { kind: 'done' };

/**
 * `lines` are the lines of the openings in the repertoire, in lesson order.
 * Due lines come first, then the line practiced most recently that is not solid
 * yet, then a new line.
 */
export function leadOf(lines: LineState[]): Lead {
	const due = lines.filter((s) => s.status === 'refresh').sort((a, b) => a.score - b.score);
	if (due.length) return { kind: 'review', due };

	const practice = lines
		.filter((s) => touched(s.progress) && rawScore(s.progress) < 100)
		// The latest run first. A line learned and never drilled has none, so it comes after.
		.sort((a, b) => (b.progress.lastRun ?? 0) - (a.progress.lastRun ?? 0));
	if (practice.length) {
		const item = practice[0];
		return { kind: 'continue', item, level: suggestedLevel(item.progress) };
	}

	const fresh = nextNew(lines);
	return fresh ? { kind: 'next', item: fresh } : { kind: 'done' };
}

/** The first line not learned or drilled yet, skipping `except`. */
export function nextNew(lines: LineState[], except?: LineState): LineState | undefined {
	return lines.find((s) => !touched(s.progress) && s !== except);
}

/** Levels with a clean run on a line, easiest first. */
export function cleanLevels(p: LineProgress): Level[] {
	return LEVELS.filter((l) => p.levels[l]?.accuracy === 1);
}

/** The last seven days up to today, oldest first, and whether each had practice. */
export function lastWeek(days: string[], now: number): { day: Date; played: boolean }[] {
	const played = new Set(days);
	return Array.from({ length: 7 }, (_, i) => {
		const day = new Date(now);
		day.setHours(12, 0, 0, 0);
		day.setDate(day.getDate() - 6 + i);
		return { day, played: played.has(dayKey(day.getTime())) };
	});
}

/** Drill moves played in a list of events, and how many were right the first time. */
export function drillMoves(events: readonly ProgressEvent[]): { moves: number; firstTry: number } {
	let moves = 0;
	let firstTry = 0;
	for (const e of events) {
		if (e.kind !== 'run') continue;
		for (const r of e.results) {
			moves++;
			if (!r.missed && r.hints === 0) firstTry++;
		}
	}
	return { moves, firstTry };
}
