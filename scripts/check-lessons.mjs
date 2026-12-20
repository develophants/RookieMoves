// Checks the chess in the lesson files with Stockfish. The lesson tests check
// that a lesson is well formed, and this checks that its moves are sound.
//
//   node scripts/check-lessons.mjs                    every opening
//   node scripts/check-lessons.mjs italian-game       the openings named
//   node scripts/check-lessons.mjs drafts/new.json    a lesson file that is not in the app yet
//   node scripts/check-lessons.mjs --moves "1.e4 e5 2.Nf3 f6"
//   node scripts/check-lessons.mjs --fen "<fen>"
//
// For each move the learner plays, the engine's own choice is found, and the
// lesson move, every alternative and every mistake are measured against it:
//
// - The lesson move has to be the engine's choice or close to it. When it is
//   not, the engine's choice has to be listed as an alternative, and the move
//   is reported as an exception for a person to look at.
// - A mistake has to lose a real amount.
// - An alternative has to stay close to the engine's choice.
//
// The opponent's moves are measured too, so that what a lesson says about them
// ("a mistake", "the only good defense") can be checked by eye.
//
// --moves and --fen show the engine's best lines in one position. Use them to
// check what an aside, or the text of a mistake, claims would happen.
//
// It exits with 1 when a lesson breaks one of the rules. It takes a few minutes
// for each opening, so it is run by hand and not with the tests.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { Chess } from 'chess.js';

/**
 * @typedef {{ san: string, text: string }} Other
 * @typedef {{ san: string, mistakes?: Other[], alternatives?: Other[] }} Step
 * @typedef {{ id: string, title: string, from: number, moves: Step[] }} Line
 * @typedef {{ id: string, name: string, side: 'white' | 'black', trunk: Step[], lines: Line[] }} Opening
 * @typedef {{ cp: number } | { mate: number }} Score
 * @typedef {{ move: string, score: Score, pv: string[] }} Found
 */

const ENGINE = 'node_modules/stockfish/bin/stockfish-19-single.js';
const DATA = 'src/lib/lessons/data';

/** In centipawns. The lesson move may be this far behind the engine's choice. */
const CLOSE = 35;
/** A mistake loses at least this much, and an alternative loses less. */
const REAL = 80;
/** Scores are capped here before they are compared: past ten pawns the game is decided. */
const DECIDED = 1000;

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		depth: { type: 'string', default: '18' },
		jobs: { type: 'string' },
		moves: { type: 'string' },
		fen: { type: 'string' },
		lines: { type: 'string', default: '3' }
	}
});
const depth = Number(options.depth);
const single = options.moves !== undefined || options.fen !== undefined;
const jobs = single
	? 1
	: Number(options.jobs ?? Math.min(6, Math.max(1, availableParallelism() - 2)));

/** One Stockfish process. It runs one search at a time. */
class Engine {
	constructor() {
		this.child = spawn(process.execPath, [ENGINE], { stdio: ['pipe', 'pipe', 'ignore'] });
		/** @type {(line: string) => void} */
		this.read = () => {};
		createInterface({ input: this.child.stdout }).on('line', (line) => this.read(line.trim()));
		this.ready = this.until('uciok', 'uci');
	}

	/** @param {string} command */
	send(command) {
		this.child.stdin.write(`${command}\n`);
	}

	/**
	 * Sends a command and waits for a line that starts with `word`.
	 * @param {string} word
	 * @param {string} command
	 * @returns {Promise<void>}
	 */
	until(word, command) {
		return new Promise((resolve) => {
			this.read = (line) => {
				if (line.startsWith(word)) resolve();
			};
			this.send(command);
		});
	}

	/**
	 * The best `count` moves in a position, best first. With `only`, the search
	 * is kept to those moves.
	 * @param {string} fen
	 * @param {string[]} only Moves in UCI form.
	 * @param {number} count
	 * @returns {Promise<Found[]>}
	 */
	async search(fen, only, count) {
		await this.ready;
		// A new game clears what the engine remembers, so a search gives the same answer every run.
		this.send('ucinewgame');
		this.send(`setoption name MultiPV value ${count}`);
		await this.until('readyok', 'isready');
		this.send(`position fen ${fen}`);
		/** @type {Found[]} */
		const found = [];
		return new Promise((resolve) => {
			this.read = (line) => {
				if (line.startsWith('bestmove')) return resolve(found.filter(Boolean));
				const info =
					/^info .*\bmultipv (\d+) score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*\bpv (.+)$/.exec(
						line
					);
				if (!info) return;
				const n = Number(info[3]);
				const pv = info[4].split(' ');
				found[Number(info[1]) - 1] = {
					move: pv[0],
					score: info[2] === 'cp' ? { cp: n } : { mate: n },
					pv
				};
			};
			this.send(`go depth ${depth}${only.length ? ` searchmoves ${only.join(' ')}` : ''}`);
		});
	}

	quit() {
		this.send('quit');
	}
}

const engines = Array.from({ length: jobs }, () => new Engine());
const free = [...engines];
/** @type {((engine: Engine) => void)[]} */
const waiting = [];

/**
 * Runs a search on the next engine that is free.
 * @param {string} fen
 * @param {string[]} only
 * @param {number} count
 * @returns {Promise<Found[]>}
 */
async function search(fen, only = [], count = 1) {
	const engine = free.pop() ?? (await new Promise((resolve) => waiting.push(resolve)));
	try {
		return await engine.search(fen, only, count);
	} finally {
		const next = waiting.shift();
		if (next) next(engine);
		else free.push(engine);
	}
}

/** @type {Map<string, Promise<Found>>} */
const cache = new Map();
let searches = 0;

/**
 * The engine's best move in a position, or its line after one given move.
 * Positions that several lines share are searched once.
 * @param {string} fen
 * @param {string} [move] In UCI form.
 * @returns {Promise<Found>}
 */
function best(fen, move) {
	const key = `${fen} ${move ?? ''}`;
	let answer = cache.get(key);
	if (!answer) {
		answer = search(fen, move ? [move] : []).then((found) => {
			if (process.stderr.isTTY) process.stderr.write(`\r${++searches} positions searched`);
			return found[0];
		});
		cache.set(key, answer);
	}
	return answer;
}

/** @param {Score} score A score in centipawns, capped. Mate counts as decided. */
function value(score) {
	const raw = 'mate' in score ? Math.sign(score.mate) * DECIDED : score.cp;
	return Math.max(-DECIDED, Math.min(DECIDED, raw));
}

/**
 * "+0.35", or "#3" for mate in three.
 * @param {Score} score
 * @param {boolean} flip True when the score is the opponent's and the learner's is wanted.
 */
function show(score, flip = false) {
	const sign = flip ? -1 : 1;
	if ('mate' in score) return `#${sign * score.mate}`;
	const cp = sign * score.cp;
	return `${cp < 0 ? '-' : '+'}${(Math.abs(cp) / 100).toFixed(2)}`;
}

/** @param {number} cp */
const pawns = (cp) => (cp / 100).toFixed(2);

/**
 * @param {string} fen
 * @param {string} san
 */
function toUci(fen, san) {
	const made = new Chess(fen).move(san, { strict: true });
	return made.from + made.to + (made.promotion ?? '');
}

/**
 * @param {string} fen
 * @param {string} uci
 */
function toSan(fen, uci) {
	return new Chess(fen).move({
		from: uci.slice(0, 2),
		to: uci.slice(2, 4),
		promotion: uci[4]
	}).san;
}

/**
 * A line of engine moves in standard notation, with move numbers.
 * @param {string} fen
 * @param {string[]} pv
 */
function line(fen, pv) {
	const chess = new Chess(fen);
	/** @type {string[]} */
	const out = [];
	for (const uci of pv) {
		const white = chess.turn() === 'w';
		const number = chess.moveNumber();
		const san = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
		out.push(white ? `${number}.${san}` : out.length ? san : `${number}…${san}`);
	}
	return out.join(' ');
}

/**
 * How one move measures up against the engine's choice in its position.
 * @param {string} fen
 * @param {string} san
 */
async function measure(fen, san) {
	const top = await best(fen);
	const uci = toUci(fen, san);
	const played = uci === top.move ? top : await best(fen, uci);
	// A search kept to one move can come out a little ahead of the open search. That is noise.
	const behind = Math.max(0, value(top.score) - value(played.score));
	const bestSan = toSan(fen, top.move);
	const isBest = uci === top.move;
	return {
		score: played.score,
		behind,
		isBest,
		bestSan,
		/** The same in words, e.g. "0.20 behind Bb5". */
		versus: isBest
			? 'engine’s choice'
			: behind === 0
				? `level with ${bestSan}`
				: `${pawns(behind)} behind ${bestSan}`
	};
}

/** @type {string[]} */
const problems = [];
/** @type {string[]} */
const exceptions = [];
/** Moves already checked in another line that starts the same way. They are reported once. */
const seen = new Set();

/**
 * Checks one move of a line and returns the rows to print for it.
 * @param {Opening} opening
 * @param {string} where The line's id, or "trunk".
 * @param {Step} step
 * @param {string} fen The position before the move.
 * @param {number} index
 */
async function checkStep(opening, where, step, fen, index) {
	const white = index % 2 === 0;
	const mine = white === (opening.side === 'white');
	const number = Math.floor(index / 2) + 1;
	const label = white ? `${number}. ${step.san}` : `${number}…${step.san}`;
	const at = `${opening.id} / ${where} / ${label}`;
	const repeat = seen.has(`${fen} ${step.san}`);
	seen.add(`${fen} ${step.san}`);
	/**
	 * @param {string[]} list
	 * @param {string} text
	 */
	const report = (list, text) => {
		if (!repeat) list.push(text);
	};
	const lesson = await measure(fen, step.san);
	const versus = lesson.versus;

	if (!mine) {
		// What the learner's position is worth after the opponent's move.
		const note = lesson.isBest
			? 'best'
			: lesson.behind === 0
				? `level with ${lesson.bestSan}`
				: `gives up ${pawns(lesson.behind)} (best ${lesson.bestSan})`;
		return [`  ${label.padEnd(12)} ${show(lesson.score, true).padStart(7)}  ${note}`];
	}

	let verdict = versus;
	if (lesson.behind >= REAL) {
		verdict += '  PROBLEM: the lesson move is a mistake';
		report(problems, `${at}: the lesson move is ${versus}`);
	} else if (lesson.behind > CLOSE) {
		if (step.alternatives?.some((a) => toUci(fen, a.san) === toUci(fen, lesson.bestSan))) {
			verdict += '  EXCEPTION: listed as an alternative';
			report(exceptions, `${at}: ${versus}, which is listed as an alternative`);
		} else {
			verdict += '  PROBLEM: not listed as an alternative';
			report(problems, `${at}: ${versus}, which is not listed as an alternative`);
		}
	}
	const rows = [`  ${label.padEnd(12)} ${show(lesson.score).padStart(7)}  ${verdict}`];

	for (const [kind, others] of /** @type {const} */ ([
		['alternative', step.alternatives ?? []],
		['mistake', step.mistakes ?? []]
	])) {
		for (const other of others) {
			const m = await measure(fen, other.san);
			const ok = kind === 'mistake' ? m.behind >= REAL : m.behind < REAL;
			const what = `${kind} ${other.san}`;
			rows.push(
				`      ${what.padEnd(20)} ${show(m.score).padStart(7)}  ${m.versus}${ok ? '' : '  PROBLEM'}`
			);
			if (!ok) {
				report(
					problems,
					kind === 'mistake'
						? `${at}: the mistake ${other.san} loses only ${pawns(m.behind)}`
						: `${at}: the alternative ${other.san} loses ${pawns(m.behind)}`
				);
			}
		}
	}
	return rows;
}

/**
 * @param {Opening} opening
 * @param {string} where
 * @param {Step[]} steps
 * @param {number} from The first step to report. Earlier ones are only played.
 */
async function checkSteps(opening, where, steps, from) {
	const chess = new Chess();
	/** @type {Promise<string[]>[]} */
	const rows = [];
	steps.forEach((step, index) => {
		if (index >= from) rows.push(checkStep(opening, where, step, chess.fen(), index));
		chess.move(step.san, { strict: true });
	});
	return (await Promise.all(rows)).flat();
}

/** @param {Opening} opening */
async function checkOpening(opening) {
	// Every search is asked for before any is awaited, so all the engines stay busy.
	const trunk = checkSteps(opening, 'trunk', opening.trunk, 0);
	const lines = opening.lines.map((l) =>
		checkSteps(opening, l.id, [...opening.trunk.slice(0, l.from), ...l.moves], l.from)
	);
	const out = [
		`${opening.name} (${opening.id}), playing ${opening.side}`,
		'Scores are in pawns, from the learner’s side, after the move.',
		'',
		'trunk',
		...(await trunk)
	];
	for (const [i, l] of opening.lines.entries()) {
		out.push('', `${l.id}: ${l.title} (after ${l.from} shared moves)`, ...(await lines[i]));
	}
	return out.join('\n');
}

/** Shows the engine's best lines in one position. */
async function position() {
	let fen = options.fen;
	if (fen === undefined) {
		const chess = new Chess();
		// Move numbers and marks such as "!" and "?" are dropped, so a line can be pasted from a lesson.
		const sans = (options.moves ?? '')
			.replace(/\d+\s*(\.+|…)/g, ' ')
			.replace(/[!?]/g, '')
			.split(/\s+/)
			.filter(Boolean);
		for (const san of sans) chess.move(san);
		fen = chess.fen();
	}
	const chess = new Chess(fen);
	console.log(fen);
	if (chess.isGameOver()) {
		console.log(chess.isCheckmate() ? 'Checkmate.' : 'The game is over: a draw.');
		return;
	}
	console.log(
		`${chess.turn() === 'w' ? 'White' : 'Black'} to move. Scores are for the side to move.`
	);
	for (const found of await search(fen, [], Number(options.lines))) {
		console.log(`${show(found.score).padStart(7)}  ${line(fen, found.pv.slice(0, 10))}`);
	}
}

async function lessons() {
	/** @param {string} path */
	const load = (path) => {
		/** @type {unknown} */
		const data = JSON.parse(readFileSync(path, 'utf8'));
		return /** @type {Opening} */ (data);
	};
	// A name that ends in .json is a draft somewhere else. Any other name is an opening's id.
	const drafts = positionals.filter((p) => p.endsWith('.json'));
	const ids = positionals.filter((p) => !p.endsWith('.json'));
	const all = readdirSync(DATA)
		.filter((f) => f.endsWith('.json'))
		.map((f) => load(`${DATA}/${f}`));
	const unknown = ids.filter((id) => !all.some((o) => o.id === id));
	if (unknown.length) throw new Error(`No opening called ${unknown.join(', ')}`);
	const chosen = positionals.length
		? [...all.filter((o) => ids.includes(o.id)), ...drafts.map(load)]
		: all;

	for (const opening of chosen) {
		const report = await checkOpening(opening);
		if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
		console.log(`${report}\n`);
	}
	console.log(
		`Checked at depth ${depth}. The lesson move may be ${pawns(CLOSE)} behind the engine’s choice, ` +
			`a mistake loses at least ${pawns(REAL)}, and an alternative loses less.`
	);
	console.log(`\nExceptions: ${exceptions.length || 'none'}`);
	for (const e of exceptions) console.log(`  ${e}`);
	console.log(`\nProblems: ${problems.length || 'none'}`);
	for (const p of problems) console.log(`  ${p}`);
	if (problems.length) process.exitCode = 1;
}

try {
	await (single ? position() : lessons());
} finally {
	for (const engine of engines) engine.quit();
}
