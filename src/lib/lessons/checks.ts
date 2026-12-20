import { Chess, type Square } from 'chess.js';
import type { Ply } from './index.ts';

/**
 * Tap checks: a question in Learn mode that is answered by tapping a square,
 * asked after a move is played and before its explanation is shown. They make
 * the learner look at what a move does instead of only where it goes.
 */

export interface TapCheck {
	text: string;
	/** Any one of these squares is a right answer. */
	squares: string[];
}

const PIECE: Record<string, string> = {
	p: 'pawn',
	n: 'knight',
	b: 'bishop',
	r: 'rook',
	q: 'queen',
	k: 'king'
};

/** The author's question for a move, or one made from the arrows that start at the moved piece. */
export function tapCheckFor(ply: Ply, them: string): TapCheck | undefined {
	if (ply.step.ask) return ply.step.ask;
	// A check has a target of its own, so "what is it aiming at" would have two answers.
	if (/[+#]/.test(ply.step.san)) return undefined;

	const arrows = (ply.step.arrows ?? []).filter((a) => a.from === ply.to && a.kind !== 'move');
	const squares = [...new Set(arrows.map((a) => a.to))];
	if (!squares.length) return undefined;

	const piece = PIECE[new Chess(ply.fenAfter).get(ply.to as Square)?.type ?? ''] ?? 'piece';
	const whose = ply.mine ? 'your' : `${them}’s`;
	if (squares.length === 1) return { text: `Tap what ${whose} ${piece} is aiming at.`, squares };
	const Whose = whose[0].toUpperCase() + whose.slice(1);
	return {
		text: `${Whose} ${piece} is aiming at ${squares.length} things. Tap one of them.`,
		squares
	};
}

/**
 * The checks for one pass through a line, by ply index. Every question an
 * author wrote is asked. Of the generated ones, only the first and the last in
 * the line's own moves are, so the pace stays quick. `withTrunk` adds the last
 * one in the shared opening moves, for a learner who is new to the opening.
 */
export function tapChecks(
	plies: Ply[],
	from: number,
	them: string,
	withTrunk: boolean
): Map<number, TapCheck> {
	const all = plies.flatMap((p) => {
		const check = tapCheckFor(p, them);
		return check ? [{ index: p.index, check, authored: Boolean(p.step.ask) }] : [];
	});
	const own = all.filter((c) => c.index >= from && !c.authored);
	const trunk = all.filter((c) => c.index < from && !c.authored);
	const picked = [
		...all.filter((c) => c.authored),
		...own.slice(0, 1),
		...own.slice(1).slice(-1),
		...(withTrunk ? trunk.slice(-1) : [])
	];
	return new Map(picked.map((c) => [c.index, c.check]));
}
