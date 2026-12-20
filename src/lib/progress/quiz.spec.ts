import { describe, expect, it } from 'vitest';
import {
	inDays,
	passesOf,
	pickScenarios,
	QUIZ_MAX,
	quizGap,
	quizOpensIn,
	quizStatus,
	recordQuiz,
	type QuizLine,
	type QuizRecord
} from './quiz.ts';
import { emptyLine, type LineProgress } from './scoring.ts';

const DAY = 24 * 60 * 60 * 1000;
/** Midday, local time, so that a day either side is a different calendar day. */
const NOW = new Date(2026, 11, 19, 12).getTime();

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
		expect(missed).toEqual({ at: NOW + DAY, clean: 1, total: 2, passedAt: NOW, passes: 1 });
		expect(quizStatus(lines, missed, NOW + DAY)).toBe('ready');
	});

	it('closes for a day after the first pass and three after the second', () => {
		expect(quizStatus(lines, first, NOW)).toBe('waiting');
		expect(quizOpensIn(first, NOW)).toBe(1);
		expect(quizStatus(lines, first, NOW + DAY)).toBe('ready');

		expect(quizOpensIn(second, NOW + DAY)).toBe(3);
		expect(quizStatus(lines, second, NOW + 3 * DAY)).toBe('waiting');
		expect(quizOpensIn(second, NOW + 3 * DAY)).toBe(1);
		expect(quizStatus(lines, second, NOW + 4 * DAY)).toBe('ready');
	});

	it('goes by the calendar day, not by 24 hours', () => {
		const lateEvening = new Date(2026, 11, 19, 23, 30).getTime();
		const afterMidnight = new Date(2026, 11, 20, 0, 30).getTime();
		const record = pass(undefined, lateEvening);
		expect(quizOpensIn(record, lateEvening + 60_000)).toBe(1);
		expect(quizOpensIn(record, afterMidnight)).toBe(0);
	});

	it('masters the opening on the third pass, for a week', () => {
		expect(passesOf(third)).toBe(3);
		expect(quizStatus(lines, third, NOW + 4 * DAY)).toBe('mastered');
		expect(quizOpensIn(third, NOW + 4 * DAY)).toBe(7);
		expect(quizStatus(lines, third, NOW + 10 * DAY)).toBe('mastered');
		// Then it has to be renewed, however long ago that was.
		expect(quizStatus(lines, third, NOW + 11 * DAY)).toBe('retake');
		expect(quizStatus(lines, third, NOW + 400 * DAY)).toBe('retake');
	});

	it('makes each renewal last longer, up to 90 days, and never for good', () => {
		expect([1, 2, 3, 4, 5, 6, 7, 8, 20].map(quizGap)).toEqual([1, 3, 7, 14, 30, 60, 90, 90, 90]);

		let record = third;
		let at = NOW + 4 * DAY;
		for (const gap of [7, 14, 30, 60, 90, 90]) {
			expect(quizStatus(lines, record, at + (gap - 1) * DAY)).toBe('mastered');
			at += gap * DAY;
			expect(quizStatus(lines, record, at)).toBe('retake');
			record = pass(record, at);
		}
		expect(passesOf(record)).toBe(9);
	});

	it('does not count a pass while the quiz is closed', () => {
		const early = pass(first, NOW + 60_000);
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

	it('says when in words', () => {
		expect(inDays(1)).toBe('tomorrow');
		expect(inDays(3)).toBe('in 3 days');
	});
});
