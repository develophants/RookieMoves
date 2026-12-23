import { describe, expect, it } from 'vitest';
import {
	eventId,
	fold,
	mergeEvents,
	readEvent,
	readEvents,
	readProgress,
	type ProgressEvent
} from './log.ts';
import { dayKey, emptyLine, rawScore, recordRun, type Level, type MoveResult } from './scoring.ts';
import { recordQuiz } from './quiz.ts';

const DAY = 24 * 60 * 60 * 1000;
const T = new Date(2026, 11, 20, 10).getTime();
const clean: MoveResult[] = [
	{ hints: 0, missed: false },
	{ hints: 0, missed: false }
];
const missed: MoveResult[] = [
	{ hints: 0, missed: true },
	{ hints: 1, missed: false }
];

let n = 0;
const id = () => `event-${String(++n).padStart(4, '0')}`;
const learned = (at: number, line = 'a'): ProgressEvent => ({
	id: id(),
	at,
	kind: 'learned',
	opening: 'o',
	line
});
const run = (at: number, results = clean, level: Level = 'easy', line = 'a'): ProgressEvent => ({
	id: id(),
	at,
	kind: 'run',
	opening: 'o',
	line,
	level,
	results
});

describe('fold', () => {
	it('works out the same progress as recording each run in turn', () => {
		const events = [learned(T), run(T + 1), run(T + DAY, missed, 'medium'), run(T + 3 * DAY)];
		let expected = { ...emptyLine(), learned: true };
		expected = recordRun(expected, 'easy', clean, T + 1);
		expected = recordRun(expected, 'medium', missed, T + DAY);
		expected = recordRun(expected, 'easy', clean, T + 3 * DAY);
		expect(fold(events).lines['o/a']).toEqual(expected);
	});

	it('puts events in time order, whatever order they arrive in', () => {
		const events = [learned(T), run(T + 1), run(T + DAY, missed)];
		expect(fold([...events].reverse())).toEqual(fold(events));
	});

	it('counts days with a run or a study session, once each, and not a day of only learning', () => {
		const events: ProgressEvent[] = [
			learned(T - 2 * DAY),
			run(T),
			run(T + 60_000),
			{ id: id(), at: T + DAY, kind: 'study' }
		];
		expect(fold(events).days).toEqual([dayKey(T), dayKey(T + DAY)]);
	});

	it('records quizzes with the quiz rules', () => {
		const events: ProgressEvent[] = [
			{ id: id(), at: T, kind: 'quiz', opening: 'o', clean: 6, total: 6 },
			{ id: id(), at: T + 2 * DAY, kind: 'quiz', opening: 'o', clean: 5, total: 6 }
		];
		const expected = recordQuiz(recordQuiz(undefined, 6, 6, T), 5, 6, T + 2 * DAY);
		expect(fold(events).quizzes.o).toEqual(expected);
	});

	it('carries the prototype progress over and builds on it', () => {
		const old = recordRun({ ...emptyLine(), learned: true }, 'hard', clean, T - DAY);
		const quiz = recordQuiz(undefined, 6, 6, T - DAY);
		const events: ProgressEvent[] = [
			{
				id: id(),
				at: T,
				kind: 'import',
				progress: { lines: { 'o/a': old }, days: [dayKey(T - DAY)], quizzes: { o: quiz } }
			},
			run(T + DAY, missed, 'easy')
		];
		const out = fold(events);
		expect(out.lines['o/a']).toEqual(recordRun(old, 'easy', missed, T + DAY));
		expect(out.days).toEqual([dayKey(T - DAY), dayKey(T + DAY)]);
		expect(out.quizzes.o).toEqual(quiz);
	});

	it('keeps the latest result at each level when an import meets runs made elsewhere', () => {
		const newer = recordRun(emptyLine(), 'medium', clean, T + DAY);
		const older = { ...recordRun(emptyLine(), 'easy', clean, T - DAY), learned: true };
		const events: ProgressEvent[] = [
			run(T + DAY, clean, 'medium'),
			{
				id: id(),
				at: T + 2 * DAY,
				kind: 'import',
				progress: { lines: { 'o/a': older }, days: [], quizzes: {} }
			}
		];
		expect(fold(events).lines['o/a']).toEqual({
			...newer,
			levels: { easy: older.levels.easy, medium: newer.levels.medium },
			learned: true
		});
	});

	it('does not lose an imported Hard result to a later Easy run made elsewhere', () => {
		const older = { ...recordRun(emptyLine(), 'hard', clean, T - DAY), learned: true };
		const events: ProgressEvent[] = [
			run(T + DAY, clean, 'easy'),
			// The import is dated by when the old browser first loaded the new code.
			{
				id: id(),
				at: T + 2 * DAY,
				kind: 'import',
				progress: { lines: { 'o/a': older }, days: [], quizzes: {} }
			}
		];
		const line = fold(events).lines['o/a'];
		expect(rawScore(line)).toBe(100);
		expect(line.lastRun).toBe(T + DAY);
	});

	it('keeps imported quiz passes when a later try elsewhere missed', () => {
		const passes = recordQuiz(recordQuiz(undefined, 6, 6, T - 3 * DAY), 6, 6, T - 2 * DAY);
		const events: ProgressEvent[] = [
			{ id: id(), at: T, kind: 'quiz', opening: 'o', clean: 5, total: 6 },
			{
				id: id(),
				at: T + DAY,
				kind: 'import',
				progress: { lines: {}, days: [], quizzes: { o: passes } }
			}
		];
		const quiz = fold(events).quizzes.o;
		expect(quiz.passes).toBe(2);
		expect(quiz.passDates).toEqual(passes.passDates);
		// The latest try is still the one that missed.
		expect([quiz.at, quiz.clean]).toEqual([T, 5]);
	});
});

describe('mergeEvents', () => {
	it('counts an event sent twice once', () => {
		const a = [learned(T), run(T + 1)];
		const b = [a[1], run(T + 2)];
		expect(mergeEvents(a, b).map((e) => e.id)).toEqual([a[0].id, a[1].id, b[1].id]);
	});
});

describe('readEvent', () => {
	const now = T;

	it('accepts every kind of event as it is made', () => {
		const events: ProgressEvent[] = [
			learned(T),
			run(T, missed, 'easy'),
			{ id: id(), at: T, kind: 'study' },
			{ id: id(), at: T, kind: 'quiz', opening: 'o', clean: 2, total: 3 },
			{
				id: id(),
				at: T,
				kind: 'import',
				progress: { lines: { 'o/a': emptyLine() }, days: ['2026-12-01'], quizzes: {} }
			}
		];
		for (const e of events) expect(readEvent(JSON.parse(JSON.stringify(e)), now)).toEqual(e);
	});

	it('drops fields that do not belong to the kind', () => {
		const plain = learned(T);
		expect(readEvent({ ...plain, results: clean, extra: 'x' }, now)).toStrictEqual(plain);
	});

	it('rejects malformed events', () => {
		const good = run(T);
		const bad: unknown[] = [
			null,
			[],
			{ ...good, id: 'short' },
			{ ...good, id: 'has spaces in it' },
			{ ...good, at: 'yesterday' },
			{ ...good, at: Date.UTC(2020, 0, 1) },
			{ ...good, at: now + 2 * DAY },
			{ ...good, kind: 'delete' },
			{ ...good, level: 'expert' },
			{ ...good, opening: 'Not A Slug' },
			{ ...good, line: '../x' },
			{ ...good, results: [{ hints: 3, missed: false }] },
			{ ...good, results: [{ hints: 0 }] },
			{ ...good, results: Array(201).fill({ hints: 0, missed: false }) },
			{ id: id(), at: T, kind: 'quiz', opening: 'o', clean: 4, total: 3 },
			{ id: id(), at: T, kind: 'import', progress: { lines: { 'o/a/b': emptyLine() }, days: [] } }
		];
		for (const e of bad) expect(readEvent(e, now)).toBeNull();
	});

	it('reads a list, dropping what is malformed', () => {
		const good = run(T);
		expect(readEvents([good, { ...good, kind: 'x' }], now)).toEqual([good]);
		expect(readEvents({ events: [] }, now)).toBeNull();
	});
});

describe('readProgress', () => {
	it('reads the prototype progress, including quizzes saved before pass dates were kept', () => {
		const saved = {
			lines: { 'italian-game/fried-liver': recordRun(emptyLine(), 'easy', clean, T) },
			days: [dayKey(T)],
			quizzes: { 'italian-game': { at: T, clean: 6, total: 6, passedAt: T, passes: 1 } }
		};
		expect(readProgress(JSON.parse(JSON.stringify(saved)), T)).toEqual(saved);
	});

	it('reads progress saved before quizzes existed', () => {
		expect(readProgress({ lines: {}, days: [] }, T)).toEqual({ lines: {}, days: [], quizzes: {} });
	});
});

describe('eventId', () => {
	it('makes ids that readEvent accepts, and no two alike', () => {
		const ids = new Set(Array.from({ length: 100 }, eventId));
		expect(ids.size).toBe(100);
		for (const x of ids) expect(readEvent({ id: x, at: T, kind: 'study' }, T)).not.toBeNull();
	});
});
