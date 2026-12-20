import { describe, expect, it } from 'vitest';
import {
	accuracyOf,
	dayKey,
	daysBetween,
	emptyLine,
	isDue,
	openingScore,
	rawScore,
	recordRun,
	score,
	statusOf,
	streak,
	suggestedLevel,
	type MoveResult
} from './scoring.ts';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 11, 19, 10).getTime();
const clean = (n: number): MoveResult[] =>
	Array.from({ length: n }, () => ({ hints: 0, missed: false }));

describe('accuracy', () => {
	it('gives half credit for one hint and none for a miss or a shown move', () => {
		expect(
			accuracyOf([
				{ hints: 0, missed: false },
				{ hints: 1, missed: false },
				{ hints: 2, missed: false },
				{ hints: 0, missed: true }
			])
		).toBe(0.375);
	});
});

describe('line scores', () => {
	it('reaches 100 only with a clean run on Hard', () => {
		let line = recordRun(emptyLine(), 'easy', clean(6), T0);
		expect(rawScore(line)).toBe(40);
		line = recordRun(line, 'medium', clean(6), T0);
		expect(rawScore(line)).toBe(70);
		line = recordRun(line, 'hard', clean(6), T0);
		expect(rawScore(line)).toBe(100);
		expect(statusOf(line, T0)).toBe('solid');
	});

	it('uses the latest run at a level, even when it is worse', () => {
		let line = recordRun(emptyLine(), 'hard', clean(4), T0);
		line = recordRun(line, 'hard', [...clean(3), { hints: 0, missed: true }], T0);
		expect(rawScore(line)).toBe(75);
	});

	it('suggests the lowest level without a clean run', () => {
		let line = emptyLine();
		expect(suggestedLevel(line)).toBe('easy');
		line = recordRun(line, 'easy', clean(4), T0);
		expect(suggestedLevel(line)).toBe('medium');
		// Someone coming back to a line they know goes straight to Hard.
		line = recordRun(recordRun(line, 'medium', clean(4), T0), 'hard', clean(4), T0);
		expect(suggestedLevel(line)).toBe('hard');
	});

	it('averages an opening over all its lines', () => {
		const done = recordRun(emptyLine(), 'hard', clean(4), T0);
		expect(openingScore([done, emptyLine()], T0)).toBe(50);
	});
});

describe('review', () => {
	it('comes due after a day, then later with each clean run', () => {
		let line = recordRun(emptyLine(), 'easy', [{ hints: 0, missed: true }], T0);
		expect(statusOf(line, T0)).toBe('fresh');
		expect(isDue(line, T0 + DAY)).toBe(true);

		line = recordRun(emptyLine(), 'easy', clean(4), T0);
		expect(isDue(line, T0 + 2 * DAY)).toBe(false);
		expect(statusOf(line, T0 + 3 * DAY)).toBe('refresh');
	});

	it('fades the score slowly once due, and never below half', () => {
		const line = recordRun(emptyLine(), 'hard', clean(4), T0);
		expect(score(line, T0 + 2 * DAY)).toBe(100);
		expect(score(line, T0 + 8 * DAY)).toBe(90);
		expect(score(line, T0 + 400 * DAY)).toBe(50);
	});
});

describe('calendar days', () => {
	it('counts whole days, so late evening to the next morning is one', () => {
		const lateEvening = new Date(2026, 11, 19, 23, 30).getTime();
		const afterMidnight = new Date(2026, 11, 20, 0, 30).getTime();
		expect(daysBetween(lateEvening, afterMidnight)).toBe(1);
		expect(daysBetween(T0, T0 + 60_000)).toBe(0);
		expect(daysBetween(T0, T0 + 7 * DAY)).toBe(7);
	});
});

describe('streak', () => {
	it('counts days in a row and survives until the end of the next day', () => {
		const days = [dayKey(T0 - 2 * DAY), dayKey(T0 - DAY), dayKey(T0)];
		expect(streak(days, T0)).toBe(3);
		expect(streak(days, T0 + DAY)).toBe(3);
		expect(streak(days, T0 + 2 * DAY)).toBe(0);
	});
});
