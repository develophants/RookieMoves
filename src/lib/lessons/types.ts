/**
 * The lesson file format. One JSON file in `data/` describes one opening.
 *
 * An opening is a trunk (the moves every line shares) plus lines. A line keeps
 * the first `from` plies of the trunk and then continues with its own `moves`,
 * so the user always plays a line from move 1.
 */

/** What an arrow, a marked square or a highlighted phrase means. */
export type IdeaKind =
	/** The move to play. */
	| 'move'
	/** What a piece aims at or controls. */
	| 'aim'
	/** What the opponent threatens. */
	| 'threat';

export interface Arrow {
	from: string;
	to: string;
	kind: IdeaKind;
}

export interface Mark {
	square: string;
	kind: IdeaKind;
}

/** A wrong move the author expects, with a written explanation. */
export interface AuthoredMistake {
	san: string;
	/** Short heading, e.g. "That's the trap". */
	title?: string;
	/** May contain `[phrase](kind)` links. */
	text: string;
	arrows?: Arrow[];
	marks?: Mark[];
}

/** A sound move that is not the one this line teaches. */
export interface AuthoredAlternative {
	san: string;
	text: string;
}

export interface Step {
	/** The move, in standard algebraic notation. */
	san: string;
	/**
	 * Why the move is played, in one to three sentences. `[phrase](kind)` ties
	 * a phrase to the arrows and marks of the same kind.
	 */
	why: string;
	arrows?: Arrow[];
	marks?: Mark[];
	/**
	 * The idea behind the move, without naming it. Learn and Easy show it as the
	 * prompt, and Medium gives it on request. Only on the learner's moves.
	 */
	hint?: string;
	/**
	 * A question answered by tapping one of `squares`, asked in Learn after the
	 * move is played. Leave it out and one is made from the move's arrows.
	 */
	ask?: { text: string; squares: string[] };
	/** An optional extra note, such as what the opponent was hoping for. */
	aside?: { title: string; text: string };
	mistakes?: AuthoredMistake[];
	alternatives?: AuthoredAlternative[];
}

export interface Line {
	id: string;
	title: string;
	/** One sentence on what this line teaches. */
	summary: string;
	/** How many plies of the opening's trunk this line keeps. */
	from: number;
	moves: Step[];
}

/** How an opening is shown in the catalog. */
export interface CatalogEntry {
	/**
	 * How many plies of the trunk name the opening: 5 for 1.e4 e5 2.Nf3 Nc6 3.Bc4.
	 * The catalog lists those moves and shows the position after them.
	 */
	plies: number;
	/** The main idea, in one short sentence. */
	idea: string;
	/** A few words on when to choose it, such as "great first opening" or "vs 1.e4". */
	note?: string;
}

export interface Opening {
	id: string;
	name: string;
	/** The side the learner plays. */
	side: 'white' | 'black';
	summary: string;
	/** Leave it out and the catalog uses the moves every line shares and the summary. */
	catalog?: CatalogEntry;
	trunk: Step[];
	lines: Line[];
}
