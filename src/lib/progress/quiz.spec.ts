import { describe, expect, it } from 'vitest';
import {
	ago,
	clock,
	drilled,
	onDay,
	opensWhen,
	passesOf,
	pickScenarios,
	QUIZ_MAX,
	quizGap,
	quizOpen,
	quizOpensAt,
	quizStanding,
	quizStatus,
	recordQuiz,
	shortDate,
	standsFor,
	waitWords,
	type QuizLine,
	type QuizRecord
} from './quiz.ts';
import { emptyLine, recordRun, type LineProgress } from './scoring.ts';

const DAY = 24 * 60 * 60 * 1000;
/** Midday, local time, so that a day either side is a different calendar day. */
const NOW = new Date(2026, 11, 19, 12).getTime(); // A Saturday.

/** A repeatable stand-in for Math.random (mulberry32), well mixed even for seeds 1, 2, 3. */
function seeded(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const line = (id: string, score = 0, due = false): QuizLine => ({ id, score, due });

describe('drilled', () => {
	it('takes any finished run, on any level, clean or not, and not Learn alone', () => {
		const learned = { ...emptyLine(), learned: true };
		expect(drilled(emptyLine())).toBe(false);
		expect(drilled(learned)).toBe(false);
		const missed = [{ hints: 0, missed: true }];
		expect(drilled(recordRun(emptyLine(), 'easy', missed, NOW))).toBe(true);
		expect(drilled(recordRun(learned, 'hard', [{ hints: 0, missed: false }], NOW))).toBe(true);
	});
});

describe('pickScenarios', () => {
	it('asks every line once when they all fit', () => {
		const picked = pickScenarios([line('a'), line('b'), line('c')], seeded(1));
		expect([...picked].sort()).toEqual(['a', 'b', 'c']);
	});

	it('changes the order from one quiz to the next', () => {
		const lines = ['a', 'b', 'c', 'd', 'e'].map((id) => line(id));
		const orders = new Set([1, 2, 3, 4, 5, 6].map((s) => pickScenarios(lines, seeded(s)).join('')));
		expect(orders.size).toBeGreaterThan(1);
	});

	it('leaves out the strongest lines when there are too many', () => {
		const lines = [
			line('mastered-1', 100),
			line('mastered-2', 100),
			line('weak', 20),
			line('new'),
			line('faded', 90, true),
			line('ok-1', 70),
			line('ok-2', 70),
			line('ok-3', 70)
		];
		for (const seed of [1, 2, 3, 4]) {
			const picked = pickScenarios(lines, seeded(seed));
			expect(picked).toHaveLength(QUIZ_MAX);
			expect(picked).toContain('faded');
			expect(picked).not.toContain('mastered-1');
			expect(picked).not.toContain('mastered-2');
		}
	});

	it('does not always drop the same line when all are equally weak', () => {
		const lines = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => line(id));
		const dropped = new Set(
			[1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
				const picked = pickScenarios(lines, seeded(s));
				return lines.find((l) => !picked.includes(l.id))!.id;
			})
		);
		expect(dropped.size).toBeGreaterThan(1);
	});
});

describe('the quiz over days', () => {
	const learned: LineProgress = { ...emptyLine(), learned: true };
	const lines = [learned, learned];
	/** A passed quiz, taken at `at`. */
	const pass = (previous: QuizRecord | undefined, at: number) => recordQuiz(previous, 2, 2, at);
	const first = pass(undefined, NOW);
	const second = pass(first, NOW + DAY);
	const third = pass(second, NOW + 4 * DAY);

	it('is locked until every line has been through Learn', () => {
		expect(quizStatus([learned, emptyLine()], undefined, NOW)).toBe('locked');
		// How much to drill before trying it is up to the learner.
		expect(quizStatus(lines, undefined, NOW)).toBe('ready');
	});

	it('stays open after a quiz with a miss, which costs nothing', () => {
		const missed = recordQuiz(first, 1, 2, NOW + DAY);
		expect(quizStatus(lines, recordQuiz(undefined, 1, 2, NOW), NOW)).toBe('ready');
		expect(missed).toEqual({
			at: NOW + DAY,
			clean: 1,
			total: 2,
			passedAt: NOW,
			passes: 1,
			passDates: [NOW]
		});
		expect(quizStatus(lines, missed, NOW + DAY)).toBe('ready');
	});

	it('closes for 24 hours after the first pass and three days after the second', () => {
		expect(quizStatus(lines, first, NOW)).toBe('waiting');
		expect(quizOpensAt(first)).toBe(NOW + DAY);
		expect(quizStatus(lines, first, NOW + DAY - 60_000)).toBe('waiting');
		expect(quizStatus(lines, first, NOW + DAY)).toBe('ready');

		expect(quizOpensAt(second)).toBe(NOW + 4 * DAY);
		expect(quizStatus(lines, second, NOW + 4 * DAY - 60_000)).toBe('waiting');
		expect(quizStatus(lines, second, NOW + 4 * DAY)).toBe('ready');
	});

	it('counts the wait in hours from the pass, not by the calendar', () => {
		const lateEvening = new Date(2026, 11, 19, 23, 30).getTime();
		const nextMorning = new Date(2026, 11, 20, 8, 0).getTime();
		const record = pass(undefined, lateEvening);
		expect(quizOpen(record, nextMorning)).toBe(false);
		expect(passesOf(pass(record, nextMorning))).toBe(1);
		expect(quizOpen(record, lateEvening + DAY)).toBe(true);
		expect(passesOf(pass(record, lateEvening + DAY))).toBe(2);
	});

	it('keeps the calendar rule for a try saved before waits were counted in hours', () => {
		const lateEvening = new Date(2026, 11, 19, 23, 30).getTime();
		const nextMorning = new Date(2026, 11, 20, 8, 0).getTime();
		const record = pass(undefined, lateEvening);
		expect(passesOf(recordQuiz(record, 2, 2, nextMorning, false))).toBe(2);
		expect(passesOf(recordQuiz(record, 2, 2, lateEvening + 60_000, false))).toBe(1);
	});

	it('never counts a try with no scenarios as a pass', () => {
		expect(passesOf(recordQuiz(undefined, 0, 0, NOW))).toBe(0);
	});

	it('masters the opening on the third pass, for a week', () => {
		expect(passesOf(third)).toBe(3);
		expect(quizStatus(lines, third, NOW + 4 * DAY)).toBe('mastered');
		expect(quizOpensAt(third)).toBe(NOW + 11 * DAY);
		expect(quizStatus(lines, third, NOW + 11 * DAY - 60_000)).toBe('mastered');
		// Then it has to be renewed, however long ago that was.
		expect(quizStatus(lines, third, NOW + 11 * DAY)).toBe('retake');
		expect(quizStatus(lines, third, NOW + 400 * DAY)).toBe('retake');
	});

	it('makes each renewal last longer, up to 90 days, and never for good', () => {
		expect([1, 2, 3, 4, 5, 6, 7, 8, 20].map(quizGap)).toEqual([1, 3, 7, 14, 30, 60, 90, 90, 90]);

		let record = third;
		let at = NOW + 4 * DAY;
		for (const gap of [7, 14, 30, 60, 90, 90]) {
			expect(quizStatus(lines, record, at + gap * DAY - 60_000)).toBe('mastered');
			at += gap * DAY;
			expect(quizStatus(lines, record, at)).toBe('retake');
			record = pass(record, at);
		}
		expect(passesOf(record)).toBe(9);
	});

	it('does not count a pass while the quiz is closed', () => {
		const early = pass(first, NOW + DAY - 60_000);
		expect(passesOf(early)).toBe(1);
		expect(early.passedAt).toBe(NOW);
	});

	it('locks again when the opening gains a line', () => {
		expect(quizStatus([...lines, emptyLine()], third, NOW + 4 * DAY)).toBe('locked');
	});

	it('reads a record saved before passes were counted', () => {
		expect(passesOf(undefined)).toBe(0);
		expect(passesOf({ at: NOW, clean: 1, total: 2 })).toBe(0);
		expect(passesOf({ at: NOW, clean: 2, total: 2, passedAt: NOW })).toBe(1);
	});

	it('keeps the day of each pass that counted', () => {
		expect(third.passDates).toEqual([NOW, NOW + DAY, NOW + 4 * DAY]);
		// A quiz with a miss, or a pass while the quiz is closed, adds none.
		expect(recordQuiz(third, 1, 2, NOW + 5 * DAY).passDates).toEqual(third.passDates);
		expect(pass(first, NOW + DAY - 60_000).passDates).toEqual([NOW]);
	});

	it('knows when the quiz opens again', () => {
		expect(quizOpensAt(undefined)).toBeUndefined();
		expect(quizOpen(undefined, NOW)).toBe(true);
		expect(quizOpensAt(first)).toBe(NOW + DAY);
		expect(quizOpensAt(third)).toBe(NOW + 11 * DAY);
	});

	it('sums up where the quiz stands', () => {
		expect(quizStanding(lines, undefined, NOW)).toEqual({
			status: 'ready',
			passes: 0,
			opensAt: undefined,
			since: undefined,
			next: 1
		});
		// Two days after the third pass: mastered for five more days, and a renewal earns 14.
		expect(quizStanding(lines, third, NOW + 6 * DAY)).toEqual({
			status: 'mastered',
			passes: 3,
			opensAt: NOW + 11 * DAY,
			since: 2,
			next: 14
		});
	});
});

describe('saying when', () => {
	const on = (days: number) => NOW + days * DAY;
	const HOUR = 60 * 60 * 1000;

	it('tells the time on a clock', () => {
		expect(clock(NOW)).toBe('12:00 PM');
		expect(clock(new Date(2026, 11, 19, 0, 5).getTime())).toBe('12:05 AM');
		expect(clock(new Date(2026, 11, 19, 20, 5).getTime())).toBe('8:05 PM');
	});

	it('gives the first wait in hours and the rest in days', () => {
		expect(waitWords(1)).toBe('24 hours');
		expect(waitWords(3)).toBe('3 days');
	});

	it('gives the time today and tomorrow, counts days up to a week, and gives a date past that', () => {
		expect(opensWhen(NOW + 2 * HOUR, NOW)).toBe('today at 2:00 PM');
		expect(opensWhen(on(1), NOW)).toBe('tomorrow at 12:00 PM');
		expect(opensWhen(on(3), NOW)).toBe('in 3 days');
		expect(opensWhen(on(7), NOW)).toBe('in 7 days');
		expect(opensWhen(on(8), NOW)).toBe('on Dec 27');

		expect(standsFor(NOW + 2 * HOUR, NOW)).toBe('until 2:00 PM today');
		expect(standsFor(on(1), NOW)).toBe('until tomorrow at 12:00 PM');
		expect(standsFor(on(5), NOW)).toBe('for 5 more days');
		expect(standsFor(on(14), NOW)).toBe('until Jan 2');
	});

	it('names a day that is near', () => {
		expect(onDay(on(1), NOW)).toBe('tomorrow at 12:00 PM');
		expect(onDay(on(3), NOW)).toBe('on Tuesday');
		expect(onDay(on(7), NOW)).toBe('next Saturday');
		expect(onDay(on(30), NOW)).toBe('on Jan 18');
	});

	it('says how long ago a day was', () => {
		expect(ago(0, on(0))).toBe('today');
		expect(ago(1, on(-1))).toBe('yesterday');
		expect(ago(3, on(-3))).toBe('3 days ago');
		expect(ago(7, on(-7))).toBe('a week ago');
		expect(ago(14, on(-14))).toBe('2 weeks ago');
		expect(ago(40, on(-40))).toBe('on Nov 9');
		expect(shortDate(on(-40))).toBe('Nov 9');
	});
});
