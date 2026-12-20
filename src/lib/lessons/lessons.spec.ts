import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { kindsUsed, openings, plain, pliesOf, segments, stepsOf, triggerOf } from './index.ts';

/**
 * Checks every lesson file. A lesson that fails here would break or mislead in
 * the app, so this runs on every pull request.
 */

const SQUARE = /^[a-h][1-8]$/;

describe('segments', () => {
	it('splits linked phrases from plain text', () => {
		expect(segments('The bishop [aims at f7](aim), a weak square.')).toEqual([
			{ text: 'The bishop ' },
			{ text: 'aims at f7', kind: 'aim' },
			{ text: ', a weak square.' }
		]);
		expect(plain('[Take it.](move) Now.')).toBe('Take it. Now.');
	});
});

describe.each(openings)('opening $id', (opening) => {
	it('has unique line ids', () => {
		const ids = opening.lines.map((l) => l.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('names each line by a different move', () => {
		const triggers = opening.lines.map((l) => triggerOf(opening, l));
		expect(new Set(triggers).size).toBe(triggers.length);
	});

	it('keeps "quiz" free for the quiz page', () => {
		expect(opening.lines.map((l) => l.id)).not.toContain('quiz');
	});

	// The quiz hides which line is being played. That only works if the
	// opponent's moves alone tell the lines apart.
	it('splits lines only on the opponent’s moves', () => {
		const all = opening.lines.map((l) => ({ id: l.id, plies: pliesOf(opening, l) }));
		for (const a of all) {
			for (const b of all) {
				if (a.id >= b.id) continue;
				let n = 0;
				while (
					n < a.plies.length &&
					n < b.plies.length &&
					a.plies[n].step.san === b.plies[n].step.san
				)
					n++;
				const pair = `${a.id} and ${b.id}`;
				expect(n, `${pair}: one line is the start of the other`).toBeLessThan(
					Math.min(a.plies.length, b.plies.length)
				);
				expect(a.plies[n].mine, `${pair} split on the learner’s move ${a.plies[n].label}`).toBe(
					false
				);
			}
		}
	});
	describe.each(opening.lines)('line $id', (line) => {
		const plies = pliesOf(opening, line);

		it('plays legal moves and ends on the learner’s move', () => {
			expect(line.from).toBeLessThanOrEqual(opening.trunk.length);
			expect(plies.length).toBe(stepsOf(opening, line).length);
			expect(plies[plies.length - 1].mine).toBe(true);
		});

		it('gives every learner move a hint and keeps hints off opponent moves', () => {
			for (const p of plies) {
				if (p.mine) expect(p.step.hint, `${p.label} needs a hint`).toBeTruthy();
				else expect(p.step.hint, `${p.label} is not the learner’s move`).toBeUndefined();
			}
		});

		it('draws arrows from real pieces and links phrases to something on the board', () => {
			for (const p of plies) {
				const after = new Chess(p.fenAfter);
				for (const a of p.step.arrows ?? []) {
					expect(a.from, p.label).toMatch(SQUARE);
					expect(a.to, p.label).toMatch(SQUARE);
					expect(after.get(a.from as never), `${p.label}: no piece on ${a.from}`).toBeTruthy();
				}
				for (const m of p.step.marks ?? []) expect(m.square, p.label).toMatch(SQUARE);
				if (p.step.ask) {
					expect(p.step.ask.text, p.label).toBeTruthy();
					expect(
						p.step.ask.squares.length,
						`${p.label}: a question needs an answer`
					).toBeGreaterThan(0);
					for (const s of p.step.ask.squares) expect(s, p.label).toMatch(SQUARE);
				}

				const shown = kindsUsed(p.step.arrows, p.step.marks);
				shown.add('move');
				for (const s of segments(p.step.why)) {
					if (s.kind)
						expect(shown.has(s.kind), `${p.label}: "${s.text}" has no ${s.kind}`).toBe(true);
				}
			}
		});

		it('lists only legal, distinct moves as mistakes and alternatives', () => {
			for (const p of plies) {
				const others = [...(p.step.mistakes ?? []), ...(p.step.alternatives ?? [])];
				if (others.length) expect(p.mine, `${p.label} is not the learner’s move`).toBe(true);
				const seen = new Set([p.step.san]);
				for (const o of others) {
					expect(seen.has(o.san), `${p.label}: ${o.san} is listed twice`).toBe(false);
					seen.add(o.san);
					const board = new Chess(p.fenBefore);
					expect(() => board.move(o.san, { strict: true }), `${p.label}: ${o.san}`).not.toThrow();
				}
				for (const m of p.step.mistakes ?? []) {
					for (const a of m.arrows ?? []) {
						expect(a.from, p.label).toMatch(SQUARE);
						expect(a.to, p.label).toMatch(SQUARE);
					}
					const shown = kindsUsed(m.arrows, m.marks);
					for (const s of segments(m.text)) {
						if (s.kind) expect(shown.has(s.kind), `${p.label}: "${s.text}"`).toBe(true);
					}
				}
			}
		});
	});
});
