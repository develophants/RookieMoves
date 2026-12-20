// Asks the Lichess opening explorer what players actually play. The engine
// check says whether a move is good, and this says whether it is common.
//
//   node scripts/lichess-explorer.mjs --moves "1.e4 e5"     what is played from one position
//   node scripts/lichess-explorer.mjs open-game             how common each move of a lesson is
//   node scripts/lichess-explorer.mjs drafts/new.json       the same, for a file not in the app yet
//
// For a lesson it shows, for every move of every line, the share of games in
// which that move was played from its position, and how many games get to each
// line. Then it lists what the lesson leaves out: moves of the opponent that no
// line answers, most common first. A move is listed when it comes up in at
// least --min percent of the games that start with the opening's shared moves
// (1 unless given).
//
// --ratings picks the rating groups, by the lowest rating of each: 0, 1000,
// 1200, 1400, 1600, 1800, 2000, 2200, 2500. The default is 1000,1200,1400,
// which is Lichess 1000 to 1599. Lichess ratings run higher than Chess.com's,
// so this is roughly where a player rated 1000 there is found.
// --speeds picks the time controls, and the default is blitz,rapid,classical.
//
// The explorer needs a Lichess token. Put it in .env as LICHESS_TOKEN: see
// .env.example. Answers are kept in node_modules/.cache, so a second run asks
// Lichess nothing. The app itself never calls Lichess.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Chess } from 'chess.js';

/**
 * @typedef {{ san: string }} Step
 * @typedef {{ id: string, title: string, from: number, moves: Step[] }} Line
 * @typedef {{ id: string, name: string, side: 'white' | 'black', trunk: Step[], lines: Line[] }} Opening
 * @typedef {{ san: string, white: number, draws: number, black: number }} Played
 * @typedef {{ white: number, draws: number, black: number, moves: Played[] }} Answer
 */

const HOST = 'https://explorer.lichess.ovh/lichess';
const DATA = 'src/lib/lessons/data';
const CACHE = 'node_modules/.cache/lichess-explorer';
/** Shares from fewer games than this are marked, because they are mostly noise. */
const FEW = 500;

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		moves: { type: 'string' },
		ratings: { type: 'string', default: '1000,1200,1400' },
		speeds: { type: 'string', default: 'blitz,rapid,classical' },
		min: { type: 'string', default: '1' }
	}
});
const min = Number(options.min);

if (!process.env.LICHESS_TOKEN && existsSync('.env')) process.loadEnvFile('.env');
const token = process.env.LICHESS_TOKEN;
if (!token) {
	console.error('LICHESS_TOKEN is not set. Copy .env.example to .env and fill it in.');
	process.exit(1);
}

const sleep = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
let asked = 0;

/**
 * What was played after a line of moves, from the cache or from Lichess.
 * @param {string[]} sans The moves so far, from move 1.
 * @returns {Promise<Answer>}
 */
async function explore(sans) {
	const chess = new Chess();
	const play = sans.map((san) => {
		const made = chess.move(san, { strict: true });
		return made.from + made.to + (made.promotion ?? '');
	});
	const query = new URLSearchParams({
		variant: 'standard',
		speeds: options.speeds,
		ratings: options.ratings,
		play: play.join(','),
		moves: '30',
		topGames: '0',
		recentGames: '0'
	}).toString();
	const file = `${CACHE}/${createHash('sha256').update(query).digest('hex').slice(0, 24)}.json`;
	if (existsSync(file)) {
		/** @type {unknown} */
		const cached = JSON.parse(readFileSync(file, 'utf8'));
		return /** @type {Answer} */ (cached);
	}

	for (;;) {
		// One request at a time, with a pause, to stay well inside the explorer's limits.
		if (asked++) await sleep(1000);
		if (process.stderr.isTTY) process.stderr.write(`\r${asked} positions asked`);
		const response = await fetch(`${HOST}?${query}`, {
			headers: {
				Authorization: `Bearer ${token}`,
				Accept: 'application/json',
				'User-Agent': 'lesson-authoring-script'
			}
		});
		if (response.status === 429) {
			// Lichess asks for a full minute's wait after this answer.
			console.error('\nThe explorer asked for a pause. Waiting a minute.');
			await sleep(61_000);
			continue;
		}
		if (!response.ok) {
			throw new Error(`The explorer answered ${response.status} ${response.statusText}`);
		}
		/** @type {unknown} */
		const data = await response.json();
		const answer = /** @type {Answer} */ (data);
		mkdirSync(CACHE, { recursive: true });
		writeFileSync(
			file,
			JSON.stringify({
				white: answer.white,
				draws: answer.draws,
				black: answer.black,
				moves: answer.moves.map((m) => ({
					san: m.san,
					white: m.white,
					draws: m.draws,
					black: m.black
				}))
			})
		);
		return answer;
	}
}

/** @param {{ white: number, draws: number, black: number }} of */
const games = (of) => of.white + of.draws + of.black;
/** A move without its check or mate mark, so that two ways of writing it compare equal. */
const plain = (/** @type {string} */ san) => san.replace(/[+#]/g, '');
/**
 * "62.0%"
 * @param {number} part
 * @param {number} whole
 */
const share = (part, whole) => `${whole ? ((part / whole) * 100).toFixed(1) : '0.0'}%`;
/**
 * "3. Bc4" or "3…Bc5"
 * @param {number} index
 * @param {string} san
 */
const label = (index, san) =>
	index % 2 === 0 ? `${Math.floor(index / 2) + 1}. ${san}` : `${Math.floor(index / 2) + 1}…${san}`;
/** @param {string[]} sans A line with move numbers: "1. e4 e5 2. Nf3". */
const written = (sans) =>
	sans.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san)).join(' ') || 'the start';

/** Shows what is played from one position. */
async function position() {
	// Move numbers and marks such as "!" and "?" are dropped, so a line can be pasted from a lesson.
	const sans = (options.moves ?? '')
		.replace(/\d+\s*(\.+|…)/g, ' ')
		.replace(/[!?]/g, '')
		.split(/\s+/)
		.filter(Boolean);
	const answer = await explore(sans);
	const total = games(answer);
	if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
	console.log(`After ${written(sans)}: ${total.toLocaleString('en-US')} games`);
	console.log('  move      played   White wins   draws   Black wins');
	for (const m of answer.moves) {
		const n = games(m);
		console.log(
			`  ${label(sans.length, m.san).padEnd(9)} ${share(n, total).padStart(6)}   ${share(m.white, n).padStart(10)}  ${share(m.draws, n).padStart(6)}   ${share(m.black, n).padStart(10)}`
		);
	}
}

/**
 * The position after a line of moves, without the move counters, so that two
 * move orders that reach the same position compare equal.
 * @param {string[]} sans
 */
function reached(sans) {
	const chess = new Chess();
	for (const san of sans) chess.move(san, { strict: true });
	return chess.fen().split(' ').slice(0, 4).join(' ');
}

/** @param {number} part A share between 0 and 1. */
const percent = (part) => `${(part * 100).toFixed(part < 0.01 ? 2 : 1)}%`;

/** @param {Opening} opening */
async function lesson(opening) {
	const lines = opening.lines.map((l) => ({
		line: l,
		sans: [...opening.trunk.slice(0, l.from), ...l.moves].map((s) => s.san)
	}));
	/** How many moves every line starts with. Shares of games are counted from there. */
	let shared = 0;
	while (lines.every((l) => shared < l.sans.length && l.sans[shared] === lines[0].sans[shared])) {
		shared++;
	}
	const start = written(lines[0].sans.slice(0, shared));
	/** Every position of every line, with the line it is in. */
	const positions = new Map(
		lines.flatMap((l) => l.sans.map((_, i) => [reached(l.sans.slice(0, i + 1)), l.line.id]))
	);

	const out = [
		`${opening.name} (${opening.id}), playing ${opening.side}`,
		'Each move has the share of games in which it was played from its position.',
		''
	];
	/** Moves already printed, and positions already searched for what the lesson leaves out. */
	const seen = new Set();
	/** @type {{ text: string, part: number }[]} */
	const left = [];
	/** @type {string[]} */
	const transposed = [];

	for (const { line, sans } of lines) {
		out.push(`${line.id}: ${line.title}`);
		/** The share of games, counted from the shared moves, that get to the position at hand. */
		let reach = 1;
		let reachesLine = 1;
		for (const [index, san] of sans.entries()) {
			const before = sans.slice(0, index);
			const answer = await explore(before);
			const total = games(answer);
			const mine = (index % 2 === 0) === (opening.side === 'white');
			const played = answer.moves.find((m) => plain(m.san) === plain(san));
			const key = before.join(' ');

			// What the opponent plays here that no line of the lesson goes on with.
			if (!mine && index >= shared && !seen.has(`left ${key}`)) {
				seen.add(`left ${key}`);
				const covered = new Set(
					lines
						.filter((l) => before.every((b, i) => l.sans[i] === b) && l.sans.length > index)
						.map((l) => plain(l.sans[index]))
				);
				for (const m of answer.moves) {
					const part = total >= FEW ? (reach * games(m)) / total : 0;
					if (part * 100 < min || covered.has(plain(m.san))) continue;
					const text = `${percent(part).padStart(6)}  ${written(before)} ${label(index, m.san)}`;
					const same = positions.get(reached([...before, m.san]));
					if (same) transposed.push(`${text}  (a position of ${same})`);
					else left.push({ text, part });
				}
			}

			if (!mine && index >= shared) reach *= total && played ? games(played) / total : 0;
			if (index === line.from) reachesLine = reach;
			// A move that an earlier line also starts with has been printed already.
			if (seen.has(`${key} ${san}`)) continue;
			seen.add(`${key} ${san}`);
			const top = answer.moves[0];
			const notes = [];
			if (top && plain(top.san) !== plain(san)) {
				notes.push(`most played: ${top.san} ${share(games(top), total)}`);
			}
			if (total < FEW) notes.push(`only ${total} games`);
			out.push(
				`  ${label(index, san).padEnd(12)} ${share(played ? games(played) : 0, total).padStart(6)}  ${mine ? 'you ' : '    '}  ${notes.join(', ')}`
			);
		}
		out.push(
			`  Of the games that start ${start}: ${percent(reachesLine)} get to this line, and ${percent(reach)} follow it to its end.`,
			''
		);
	}

	out.push(
		`Left out: moves of the opponent with no line for them, in at least ${min}% of the games that start ${start}`
	);
	left.sort((a, b) => b.part - a.part);
	out.push(...(left.length ? left.map((l) => `  ${l.text}`) : ['  none']));
	if (transposed.length) {
		out.push('', 'Not left out: another order of moves that gets to a position in the lesson');
		out.push(...transposed.map((t) => `  ${t}`));
	}
	return out.join('\n');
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
		const report = await lesson(opening);
		if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
		console.log(`${report}\n`);
	}
	console.log(`Lichess games at ${options.speeds}, in the rating groups ${options.ratings}.`);
}

await (options.moves !== undefined ? position() : lessons());
