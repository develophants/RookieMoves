import { Chess } from 'chess.js';
import { judge } from '#lib/engine/stockfish.ts';
import type { Arrow, Mark, Ply } from './index.ts';

/**
 * Decides what to say about a move the learner played. The lesson's author is
 * asked first; the engine only for moves nobody wrote about.
 */

/** A move the learner played that is not the lesson's move. */
export interface Played {
	from: string;
	to: string;
	/** "4. Nxe5" or "3…Nd4". */
	label: string;
	fen: string;
}

export interface Mistake {
	kind: 'mistake';
	move: Played;
	title: string;
	/** May contain `[phrase](kind)` links. */
	text: string;
	arrows: Arrow[];
	marks: Mark[];
}

/** A sound move that is not the one the lesson teaches. */
export interface Alternative {
	kind: 'alt';
	move: Played;
	text: string;
	/** The engine could not judge the move, so it is let through unjudged. */
	unchecked?: true;
}

export type Verdict =
	| { kind: 'correct' }
	| Mistake
	| Alternative
	/** Nobody wrote about this move, so `askEngine` has to decide. */
	| { kind: 'unknown'; move: Played };

const number = (ply: Ply) => Math.floor(ply.index / 2) + 1;

const reasonable = (move: Played): Alternative => ({
	kind: 'alt',
	move,
	text: `${move.label} is a reasonable move, so it isn’t a mistake. It just isn’t the move this lesson teaches.`
});

/** Judges a move from what the lesson says about it. Never waits. */
export function classify(ply: Ply, from: string, to: string): Verdict {
	const board = new Chess(ply.fenBefore);
	const made = board.move({ from, to, promotion: 'q' });
	if (made.from === ply.from && made.to === ply.to) return { kind: 'correct' };

	const n = number(ply);
	const move: Played = {
		from,
		to,
		label: ply.color === 'white' ? `${n}. ${made.san}` : `${n}…${made.san}`,
		fen: board.fen()
	};
	const isMove = (san: string) => {
		const m = new Chess(ply.fenBefore).move(san, { strict: true });
		return m.from === from && m.to === to;
	};

	const mistake = ply.step.mistakes?.find((m) => isMove(m.san));
	if (mistake) {
		return {
			kind: 'mistake',
			move,
			title: mistake.title ?? 'A mistake',
			text: mistake.text,
			arrows: mistake.arrows ?? [],
			marks: mistake.marks ?? []
		};
	}
	const alternative = ply.step.alternatives?.find((a) => isMove(a.san));
	if (alternative) return { kind: 'alt', move, text: alternative.text };

	// A move that ends the game cannot be worse than the lesson's.
	if (board.isGameOver()) return reasonable(move);
	return { kind: 'unknown', move };
}

/** Asks the engine about a move `classify` could not judge. `them` is the opponent's color name. */
export async function askEngine(
	ply: Ply,
	move: Played,
	them: string
): Promise<Mistake | Alternative> {
	try {
		const verdict = await judge(ply.fenAfter, move.fen);
		if (verdict.kind === 'reasonable') return reasonable(move);

		let text = 'This move makes your position clearly worse than the lesson move does.';
		const arrows: Arrow[] = [];
		if (verdict.reply) {
			const reply = new Chess(move.fen).move({ ...verdict.reply, promotion: 'q' });
			const n = Math.floor((ply.index + 1) / 2) + 1;
			const label = reply.color === 'w' ? `${n}. ${reply.san}` : `${n}…${reply.san}`;
			text += ` ${them}’s best reply is [${label}](threat).`;
			arrows.push({ ...verdict.reply, kind: 'threat' });
		}
		return { kind: 'mistake', move, title: 'A mistake', text, arrows, marks: [] };
	} catch {
		return {
			kind: 'alt',
			move,
			text: `We couldn’t check ${move.label} just now. It isn’t the move this lesson teaches.`,
			unchecked: true
		};
	}
}
