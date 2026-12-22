import { describe, expect, it } from 'vitest';
import { findOpening } from '#lib/lessons/index.ts';
import {
	cleanLevels,
	drillMoves,
	isStarted,
	lastWeek,
	leadOf,
	lineState,
	nextNew,
	type LineState
} from './home.ts';
import type { ProgressEvent } from './log.ts';
import { dayKey, emptyLine, recordRun, type LineProgress, type MoveResult } from './scoring.ts';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 11, 19, 10).getTime();
const clean = (n: number): MoveResult[] =>
	Array.from({ length: n }, () => ({ hints: 0, missed: false }));
const slip = (n: number): MoveResult[] => [{ hints: 1, missed: false }, ...clean(n - 1)];

const italian = findOpening('italian-game')!;
const learned = (): LineProgress => ({ ...emptyLine(), learned: true });

/** The Italian Game's lines with the given progress by index; the rest untouched. */
function states(byIndex: Record<number, LineProgress>, now = T0): LineState[] {
	return italian.lines.map((l, i) => lineState(italian, l, byIndex[i] ?? emptyLine(), now));
}

describe('isStarted', () => {
	it('counts a learned or drilled line, or a quiz taken', () => {
		expect(isStarted([emptyLine()], undefined)).toBe(false);
		expect(isStarted([learned()], undefined)).toBe(true);
		expect(isStarted([recordRun(emptyLine(), 'easy', slip(4), T0)], undefined)).toBe(true);
		expect(isStarted([emptyLine()], { at: T0, clean: 0, total: 6 })).toBe(true);
	});
});

describe('leadOf', () => {
	it('puts lines due for a refresh first, weakest first', () => {
		const strong = recordRun(learned(), 'hard', clean(5), T0);
		const weak = recordRun(learned(), 'medium', clean(5), T0);
		const now = T0 + 5 * DAY;
		const lead = leadOf(states({ 0: strong, 1: weak, 2: learned() }, now));
		expect(lead.kind).toBe('review');
		if (lead.kind !== 'review') return;
		expect(lead.due.map((s) => s.line.id)).toEqual([italian.lines[1].id, italian.lines[0].id]);
	});

	it('otherwise continues the line practiced last that is not solid, at the next level', () => {
		const older = recordRun(learned(), 'easy', clean(5), T0 - 2 * 60 * 1000);
		const newer = recordRun(learned(), 'easy', clean(5), T0 - 60 * 1000);
		const solid = recordRun(learned(), 'hard', clean(5), T0);
		const lead = leadOf(states({ 0: older, 1: newer, 2: solid }));
		expect(lead).toMatchObject({ kind: 'continue', level: 'medium' });
		if (lead.kind === 'continue') expect(lead.item.line.id).toBe(italian.lines[1].id);
	});

	it('takes a line learned and not drilled yet after the drilled ones', () => {
		const lead = leadOf(states({ 0: learned() }));
		expect(lead).toMatchObject({ kind: 'continue', level: 'easy' });
	});

	it('offers a new line when everything started is solid', () => {
		const solid = recordRun(learned(), 'hard', clean(5), T0);
		const lead = leadOf(states({ 0: solid }));
		expect(lead.kind).toBe('next');
		if (lead.kind === 'next') expect(lead.item.line.id).toBe(italian.lines[1].id);
	});

	it('is done when every line is solid and none is due', () => {
		const solid = recordRun(learned(), 'hard', clean(5), T0);
		const all = Object.fromEntries(italian.lines.map((_, i) => [i, solid]));
		expect(leadOf(states(all)).kind).toBe('done');
	});
});

describe('nextNew', () => {
	it('skips the line the lead card already offers', () => {
		const lines = states({ 0: learned() });
		expect(nextNew(lines)?.line.id).toBe(italian.lines[1].id);
		expect(nextNew(lines, lines[1])?.line.id).toBe(italian.lines[2].id);
	});
});

describe('cleanLevels', () => {
	it('lists the levels with a clean run, easiest first', () => {
		let line = recordRun(learned(), 'hard', clean(5), T0);
		line = recordRun(line, 'easy', clean(5), T0);
		line = recordRun(line, 'medium', slip(5), T0);
		expect(cleanLevels(line)).toEqual(['easy', 'hard']);
	});
});

describe('lastWeek', () => {
	it('gives seven days ending today, marking the days with practice', () => {
		const week = lastWeek([dayKey(T0), dayKey(T0 - 2 * DAY)], T0);
		expect(week).toHaveLength(7);
		expect(dayKey(week[6].day.getTime())).toBe(dayKey(T0));
		expect(week.map((d) => d.played)).toEqual([false, false, false, false, true, false, true]);
	});
});

describe('drillMoves', () => {
	it('counts the moves of every run, and those right the first time', () => {
		const events: ProgressEvent[] = [
			{ id: 'a1234567', at: T0, kind: 'learned', opening: 'italian-game', line: 'x' },
			{
				id: 'b1234567',
				at: T0,
				kind: 'run',
				opening: 'italian-game',
				line: 'x',
				level: 'easy',
				results: [...slip(3), { hints: 0, missed: true }]
			},
			{ id: 'c1234567', at: T0, kind: 'study' }
		];
		expect(drillMoves(events)).toEqual({ moves: 4, firstTry: 2 });
	});
});
