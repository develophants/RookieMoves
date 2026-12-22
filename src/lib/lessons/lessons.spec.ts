import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { SLUG } from '#lib/progress/log.ts';
import {
	catalogOf,
	kindsUsed,
	openings,
	plain,
	pliesOf,
	segments,
	stepsOf,
	triggerOf,
	type Opening
} from './index.ts';

/**
 * Checks every lesson file. A lesson that fails here would break or mislead in
 * the app, so this runs on every pull request.
 *
 * A lesson file that is not in the app yet can be checked too: put its path in
 * LESSON_DRAFTS, with a semicolon between two paths.
 */
const drafts = (process.env.LESSON_DRAFTS ?? '')
	.split(';')
	.filter(Boolean)
	.map((path) => JSON.parse(readFileSync(path, 'utf8')) as Opening);

const SQUARE = /^[a-h][1-8]$/;

/**
 * Whether a piece could go from one square to the other on an empty board.
 * Pieces in between are allowed, since an arrow may show a pin. A pawn goes
 * forward or captures diagonally.
 */
function reaches(piece: { type: string; color: string }, from: string, to: string): boolean {
	const files = Math.abs(to.charCodeAt(0) - from.charCodeAt(0));
	const forward = (Number(to[1]) - Number(from[1])) * (piece.color === 'w' ? 1 : -1);
	const ranks = Math.abs(forward);
	if (!files && !ranks) return false;
	switch (piece.type) {
		case 'n':
			return (files === 1 && ranks === 2) || (files === 2 && ranks === 1);
		case 'b':
			return files === ranks;
		case 'r':
			return !files || !ranks;
		case 'q':
			return files === ranks || !files || !ranks;
		case 'k':
			return files <= 1 && ranks <= 1;
		default:
			return (files === 1 && forward === 1) || (!files && (forward === 1 || forward === 2));
	}
}

describe('catalogOf', () => {
	it('lists the moves that name an opening and the position after them', () => {
		const italian = openings.find((o) => o.id === 'italian-game');
		expect(italian && catalogOf(italian)).toMatchObject({
			moves: '1. e4 e5 2. Nf3 Nc6 3. Bc4',
			fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'
		});
	});

	it('falls back to the moves every line shares and the summary', () => {
		const italian = openings.find((o) => o.id === 'italian-game');
		if (!italian) throw new Error('the Italian Game is missing');
		const card = catalogOf({ ...italian, catalog: undefined });
		expect(card.idea).toBe(italian.summary);
		expect(card.moves).toBe('1. e4 e5 2. Nf3');
	});
});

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

describe.each([...openings, ...drafts])('opening $id', (opening) => {
	it('has unique line ids', () => {
		const ids = opening.lines.map((l) => l.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('names each line by a different move', () => {
		const triggers = opening.lines.map((l) => triggerOf(opening, l));
		expect(new Set(triggers).size).toBe(triggers.length);
	});

	it('names itself in the catalog with moves from its trunk and a short idea', () => {
		const entry = opening.catalog;
		if (!entry) return;
		expect(entry.plies).toBeGreaterThan(0);
		expect(entry.plies).toBeLessThanOrEqual(opening.trunk.length);
		expect(entry.idea.length, 'the idea fits on a catalog card').toBeLessThanOrEqual(70);
		expect(entry.note?.length ?? 0, 'the note is a few words').toBeLessThanOrEqual(30);
	});

	it('has ids that progress can be saved under', () => {
		// The progress log drops events whose ids do not fit, so a line with such an id would forget everything.
		for (const id of [opening.id, ...opening.lines.map((l) => l.id)]) expect(id).toMatch(SLUG);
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

		// An arrow from the piece that just moved becomes the answer to a tap check,
		// so one that points where the piece cannot go would teach something false.
		it('points every arrow along a line its piece moves on', () => {
			for (const p of plies) {
				const after = new Chess(p.fenAfter);
				for (const a of p.step.arrows ?? []) {
					const piece = after.get(a.from as never)!;
					expect(reaches(piece, a.from, a.to), `${p.label}: ${a.from} to ${a.to}`).toBe(true);
				}
				for (const m of p.step.mistakes ?? []) {
					const board = new Chess(p.fenBefore);
					board.move(m.san, { strict: true });
					for (const a of m.arrows ?? []) {
						// An arrow may also show the move after next, from a square that is still empty.
						const piece = board.get(a.from as never);
						if (!piece) continue;
						expect(reaches(piece, a.from, a.to), `${p.label}, ${m.san}: ${a.from} to ${a.to}`).toBe(
							true
						);
					}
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
