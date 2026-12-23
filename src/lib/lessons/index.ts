import { Chess } from 'chess.js';
import italianGame from './data/italian-game.json' with { type: 'json' };
import londonSystem from './data/london-system.json' with { type: 'json' };
import openGame from './data/open-game.json' with { type: 'json' };
import sicilianDefense from './data/sicilian-defense.json' with { type: 'json' };
import scandinavianDefense from './data/scandinavian-defense.json' with { type: 'json' };
import caroKannDefense from './data/caro-kann-defense.json' with { type: 'json' };
import queensGambit from './data/queens-gambit.json' with { type: 'json' };
import type { Arrow, IdeaKind, Line, Mark, Opening, Step } from './types.ts';

export type { Arrow, CatalogEntry, IdeaKind, Line, Mark, Opening, Step } from './types.ts';

/** Every opening the app ships. Add a new JSON file in `data/` and list it here. */
export const openings: Opening[] = [
	italianGame as Opening,
	openGame as Opening,
	caroKannDefense as Opening,
	londonSystem as Opening,
	queensGambit as Opening,
	sicilianDefense as Opening,
	scandinavianDefense as Opening
];

export function findOpening(id: string): Opening | undefined {
	return openings.find((o) => o.id === id);
}

export function findLine(opening: Opening, id: string): Line | undefined {
	return opening.lines.find((l) => l.id === id);
}

/** A step of a line, with everything the lesson screen needs to show it. */
export interface Ply {
	step: Step;
	/** 0 for White's first move, 1 for Black's reply, and so on. */
	index: number;
	color: 'white' | 'black';
	/** True when the learner plays this move. */
	mine: boolean;
	from: string;
	to: string;
	fenBefore: string;
	fenAfter: string;
	/** "4. Nxd4" for White, "3…Nd4" for Black. */
	label: string;
	/** "4. Nxd4" for White, "Nd4" for Black: the form used in a move list. */
	chip: string;
}

/** The chip that stands in for a move the learner has not found yet: "4. ?" for White, "3…?" for Black. */
export function pendingChip(ply: Ply): string {
	const number = Math.floor(ply.index / 2) + 1;
	return ply.color === 'white' ? `${number}. ?` : `${number}…?`;
}

/** The full move sequence of a line: its share of the trunk, then its own moves. */
export function stepsOf(opening: Opening, line: Line): Step[] {
	return [...opening.trunk.slice(0, line.from), ...line.moves];
}

/** Plays a line through and returns each move with its positions. Throws on an illegal move. */
export function pliesOf(opening: Opening, line: Line): Ply[] {
	const chess = new Chess();
	return stepsOf(opening, line).map((step, index) => {
		const fenBefore = chess.fen();
		const move = chess.move(step.san, { strict: true });
		const color = move.color === 'w' ? 'white' : 'black';
		const number = Math.floor(index / 2) + 1;
		return {
			step,
			index,
			color,
			mine: color === opening.side,
			from: move.from,
			to: move.to,
			fenBefore,
			fenAfter: chess.fen(),
			label: color === 'white' ? `${number}. ${step.san}` : `${number}…${step.san}`,
			chip: color === 'white' ? `${number}. ${step.san}` : step.san
		};
	});
}

/** The move that sets a line apart from the opening's other lines, e.g. "3…Nd4". */
export function triggerOf(opening: Opening, line: Line): string {
	const mine = stepsOf(opening, line).map((s) => s.san);
	let shared = line.from;
	for (const other of opening.lines) {
		if (other.id === line.id) continue;
		const theirs = stepsOf(opening, other).map((s) => s.san);
		let n = 0;
		while (n < mine.length && mine[n] === theirs[n]) n++;
		shared = Math.max(shared, n);
	}
	const plies = pliesOf(opening, line);
	return plies[Math.min(shared, plies.length - 1)].label;
}

/**
 * How many opening moves every line shares. A quiz scenario can start here,
 * because up to this point the opponent has not chosen anything yet.
 */
export function commonPlies(opening: Opening): number {
	if (opening.lines.length < 2) return 0;
	const all = opening.lines.map((l) => stepsOf(opening, l).map((s) => s.san));
	let n = 0;
	while (all.every((moves) => n < moves.length && moves[n] === all[0][n])) n++;
	return n;
}

/** What the catalog shows for an opening. */
export interface CatalogCard {
	/** The moves that name it: "1. e4 e5 2. Nf3 Nc6 3. Bc4". */
	moves: string;
	/** The position after those moves. */
	fen: string;
	idea: string;
	note?: string;
}

export function catalogOf(opening: Opening): CatalogCard {
	const shared = Math.max(1, Math.min(commonPlies(opening), opening.trunk.length));
	const plies = opening.catalog?.plies ?? shared;
	const chess = new Chess();
	const words: string[] = [];
	opening.trunk.slice(0, plies).forEach((step, i) => {
		chess.move(step.san, { strict: true });
		words.push(i % 2 ? step.san : `${i / 2 + 1}. ${step.san}`);
	});
	return {
		moves: words.join(' '),
		fen: chess.fen(),
		idea: opening.catalog?.idea ?? opening.summary,
		note: opening.catalog?.note
	};
}

export type Segment = { text: string; kind?: IdeaKind };

const LINK = /\[([^\]]+)\]\((move|aim|threat)\)/g;

/** Splits explanation text into plain runs and `[phrase](kind)` links. */
export function segments(text: string): Segment[] {
	const out: Segment[] = [];
	let last = 0;
	for (const m of text.matchAll(LINK)) {
		if (m.index > last) out.push({ text: text.slice(last, m.index) });
		out.push({ text: m[1], kind: m[2] as IdeaKind });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push({ text: text.slice(last) });
	return out;
}

/** Explanation text with the link markup removed. */
export function plain(text: string): string {
	return segments(text)
		.map((s) => s.text)
		.join('');
}

export function kindsUsed(arrows: Arrow[] = [], marks: Mark[] = []): Set<IdeaKind> {
	return new Set([...arrows.map((a) => a.kind), ...marks.map((m) => m.kind)]);
}
