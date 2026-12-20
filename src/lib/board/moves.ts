import { Chess } from 'chess.js';

/** An arrow, or a ring on one square when `to` is left out. */
export interface Shape {
	from: string;
	to?: string;
	/** 'move', 'aim', 'threat' or 'hint': the board's brushes. */
	brush: string;
}

/** Every legal move in a position, as destination squares by origin square. */
export function legalMoves(fen: string): Map<string, string[]> {
	const dests = new Map<string, string[]>();
	for (const m of new Chess(fen).moves({ verbose: true })) {
		dests.set(m.from, [...(dests.get(m.from) ?? []), m.to]);
	}
	return dests;
}
