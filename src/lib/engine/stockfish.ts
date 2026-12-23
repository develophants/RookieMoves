/**
 * Stockfish in a web worker, used only to judge a move the lesson's author did
 * not anticipate. It is loaded on first use, so a learner who stays on the
 * lesson's moves never downloads it.
 */

const ENGINE_URL = '/engine/stockfish-19-lite-single.js';
const DEPTH = 12;
const TIMEOUT_MS = 10_000;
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
			worker = new Worker(ENGINE_URL);
			const onMessage = (e: MessageEvent) => {
				if (String(e.data).startsWith('uciok')) {
					worker?.removeEventListener('message', onMessage);
					resolve();
				}
			};
			worker.addEventListener('message', onMessage);
			worker.addEventListener('error', () => reject(new Error('The engine failed to load')));
			worker.postMessage('uci');
		});
		// A failed load is tried again next time, not kept for the rest of the visit.
		ready.catch(reset);
	}
	return ready;
}

function search(fen: string): Promise<Analysis> {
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
		w.postMessage(`position fen ${fen}`);
		w.postMessage(`go depth ${DEPTH}`);
	});
}

/** Analyzes one position. Calls are run one at a time. */
export function analyze(fen: string): Promise<Analysis> {
	const next = queue.then(async () => {
		await start();
		return search(fen);
	});
	queue = next.catch(() => undefined);
	return next;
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
