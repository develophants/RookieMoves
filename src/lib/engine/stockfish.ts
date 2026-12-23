/**
 * Stockfish in a web worker, used only to judge a move the lesson's author did
 * not anticipate. It is loaded on first use: in a drill when a move leaves the
 * lesson, and in the quiz before it starts, since the quiz cannot run without it.
 */

const ENGINE_URL = '/engine/stockfish-19-lite-single.js';
const DEPTH = 12;
const TIMEOUT_MS = 10_000;
/** Long enough to download the engine's 1.8 MB on a slow phone connection. */
const LOAD_TIMEOUT_MS = 60_000;
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
/** A move that costs this many centipawns or more is called a mistake. */
export const MISTAKE_CP = 150;
const MATE = 100_000;

export interface Analysis {
	/** Centipawns from the point of view of the side to move. */
	score: number;
	/** Best move in UCI form, e.g. "d8g5". */
	best?: string;
}

export interface Verdict {
	kind: 'mistake' | 'reasonable';
	/** The opponent's best reply to the move that was judged. */
	reply?: { from: string; to: string };
}

let worker: Worker | undefined;
let ready: Promise<void> | undefined;
let queue: Promise<unknown> = Promise.resolve();

/** Ends the engine, so the next analysis starts a fresh one. */
function reset() {
	worker?.terminate();
	worker = undefined;
	ready = undefined;
}

function start(): Promise<void> {
	if (!ready) {
		ready = new Promise<void>((resolve, reject) => {
			const timer = setTimeout(
				() => reject(new Error('The engine took too long to load')),
				LOAD_TIMEOUT_MS
			);
			const fail = () => {
				clearTimeout(timer);
				reject(new Error('The engine failed to load'));
			};
			try {
				worker = new Worker(ENGINE_URL);
				const onMessage = (e: MessageEvent) => {
					if (String(e.data).startsWith('uciok')) {
						clearTimeout(timer);
						worker?.removeEventListener('message', onMessage);
						resolve();
					}
				};
				worker.addEventListener('message', onMessage);
				worker.addEventListener('error', fail);
				worker.postMessage('uci');
			} catch {
				fail();
			}
		});
		// A failed load is tried again next time, not kept for the rest of the visit.
		ready.catch(reset);
	}
	return ready;
}

function search(fen: string, depth: number): Promise<Analysis> {
	return new Promise((resolve, reject) => {
		const w = worker!;
		let score = 0;
		const timer = setTimeout(() => {
			w.removeEventListener('message', onMessage);
			// A stopped search still answers later, and the next search would take that answer for its own.
			reset();
			reject(new Error('The engine took too long'));
		}, TIMEOUT_MS);
		const onMessage = (e: MessageEvent) => {
			const line = String(e.data);
			const found = /\bscore (cp|mate) (-?\d+)/.exec(line);
			if (line.startsWith('info') && found) {
				const n = Number(found[2]);
				// "mate 0": the side to move is already checkmated.
				if (found[1] === 'cp') score = n;
				else score = n === 0 ? -MATE : Math.sign(n) * (MATE - Math.abs(n));
			} else if (line.startsWith('bestmove')) {
				clearTimeout(timer);
				w.removeEventListener('message', onMessage);
				const best = line.split(' ')[1];
				resolve({ score, best: best && best !== '(none)' ? best : undefined });
			}
		};
		w.addEventListener('message', onMessage);
		try {
			w.postMessage(`position fen ${fen}`);
			w.postMessage(`go depth ${depth}`);
		} catch {
			// A worker that cannot take a message is broken. The next analysis starts a new one.
			clearTimeout(timer);
			w.removeEventListener('message', onMessage);
			reset();
			reject(new Error('The engine stopped working'));
		}
	});
}

/** Analyzes one position. Calls are run one at a time. */
export function analyze(fen: string, depth = DEPTH): Promise<Analysis> {
	const next = queue.then(async () => {
		await start();
		return search(fen, depth);
	});
	queue = next.catch(() => undefined);
	return next;
}

/**
 * Whether the engine loads and answers, starting it if need be. The quiz asks
 * before it starts, and again when a move could not be checked, to tell an
 * engine that has stopped from one move it could not judge in time.
 */
export async function engineWorks(): Promise<boolean> {
	try {
		await analyze(START_FEN, 1);
		return true;
	} catch {
		return false;
	}
}

/**
 * Compares the move a learner played with the lesson's move. Both positions
 * have the opponent to move, so a higher score is worse for the learner.
 */
export async function judge(fenAfterLesson: string, fenAfterPlayed: string): Promise<Verdict> {
	const lesson = await analyze(fenAfterLesson);
	const played = await analyze(fenAfterPlayed);
	const reply = played.best
		? { from: played.best.slice(0, 2), to: played.best.slice(2, 4) }
		: undefined;
	return { kind: played.score - lesson.score >= MISTAKE_CP ? 'mistake' : 'reasonable', reply };
}
