import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { Chess } from 'chess.js';

interface Step {
	san: string;
}
interface OpeningFile {
	side: 'white' | 'black';
	trunk: Step[];
	lines: { id: string; from: number; moves: Step[] }[];
}

export const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name });

/** Signs in through the account menu with the test sign-in, under `name`. */
export async function testSignIn(page: Page, name: string) {
	await page.getByRole('button', { name: 'Account: not signed in' }).click();
	const menu = page.locator('#account-menu');
	await expect(
		menu.getByText('This visit’s progress will be gone when you close the tab.')
	).toBeVisible();
	// "Sign in" where Google sign-in is not set up, as in CI; "Test sign-in" beside Google's.
	await menu.getByRole('button', { name: /^(Test sign-in|Sign in)$/ }).click();
	await expect(page.getByRole('heading', { name: 'Keep your progress.' })).toBeVisible();
	await page.getByLabel('Name').fill(name);
	await page.getByRole('button', { name: 'Sign in as a test user' }).click();
	await expect(page.getByRole('button', { name: `Account: ${name}` })).toBeVisible();
}

/**
 * What the tests need to know about one opening, and the helpers that play it.
 * The board is drawn from the learner's side, so the helpers follow `side`.
 */
export function harness(id: string) {
	const opening = JSON.parse(
		readFileSync(`src/lib/lessons/data/${id}.json`, 'utf8')
	) as OpeningFile;
	const black = opening.side === 'black';
	const me = black ? 'Black' : 'White';
	const them = black ? 'White' : 'Black';

	const lineIds = opening.lines.map((l) => l.id);
	/** How many lines the opening has. The quiz asks six of them. */
	const count = lineIds.length;
	/** Every line's moves, from move 1. */
	const lines = opening.lines.map((l) =>
		[...opening.trunk.slice(0, l.from), ...l.moves].map((s) => s.san)
	);
	/** How many moves all the lines share before the first split. */
	let shared = 0;
	while (lines.every((moves) => moves[shared] === lines[0][shared])) shared++;
	const scenarios = Math.min(lines.length, 6);

	/** The middle of a square on the board. The learner's side is at the bottom. */
	async function point(page: Page, square: string) {
		const board = page.locator('cg-board');
		await board.scrollIntoViewIfNeeded();
		const box = (await board.boundingBox())!;
		const size = box.width / 8;
		const file = square.charCodeAt(0) - 'a'.charCodeAt(0);
		const rank = Number(square[1]);
		const column = black ? 7 - file : file;
		const row = black ? rank - 1 : 8 - rank;
		return { x: box.x + (column + 0.5) * size, y: box.y + (row + 0.5) * size };
	}

	/** Presses one square, e.g. to answer a tap check. */
	async function tap(page: Page, square: string) {
		const { x, y } = await point(page, square);
		await page.mouse.click(x, y);
	}

	/** Presses two squares, e.g. move(page, 'e2', 'e4'). */
	async function move(page: Page, from: string, to: string) {
		await tap(page, from);
		await tap(page, to);
	}

	/**
	 * Starts the browser with the given lines already taken through Learn.
	 * Optionally some lines also have a clean run on Easy, which opens them to
	 * quiz prep, and there are quiz passes on record, the latest some days ago.
	 */
	async function seed(
		page: Page,
		ids: string[],
		{ quiz, drilled = [] }: { quiz?: { passes: number; daysAgo: number }; drilled?: string[] } = {}
	) {
		await page.addInitScript(
			({ id, ids, quiz, drilled }) => {
				const key = 'rookie-moves:progress:v1';
				// Runs on every page load, so it must not undo what the test has done since.
				if (localStorage.getItem(key)) return;
				const now = Date.now();
				const line = (lineId: string) =>
					drilled.includes(lineId)
						? {
								learned: ids.includes(lineId),
								levels: { easy: { accuracy: 1, at: now } },
								cleanRuns: 1,
								lastRun: now
							}
						: { learned: true, levels: {}, cleanRuns: 0 };
				const all = [...new Set([...ids, ...drilled])];
				const saved = Object.fromEntries(all.map((lineId) => [`${id}/${lineId}`, line(lineId)]));
				const at = now - (quiz?.daysAgo ?? 0) * 24 * 60 * 60 * 1000;
				const quizzes = quiz
					? { [id]: { at, clean: 6, total: 6, passedAt: at, passes: quiz.passes } }
					: {};
				localStorage.setItem(key, JSON.stringify({ lines: saved, days: [], quizzes }));
			},
			{ id, ids, quiz, drilled }
		);
	}

	/** The board while it waits for the learner's move. Its label names the opponent's last move. */
	const waiting = (page: Page) => page.getByRole('img', { name: new RegExp(`^${me} to move`) });
	/** The opponent's last move, as the board's label writes it: "1…e5" or "2. Nf3". */
	const reply = black ? /after \d+\. ([^ ]+)\./ : /after \d+…([^ ]+)\./;

	/**
	 * Plays a quiz or prep scenario to its end without a mistake. The test is not
	 * told which line is being played either: it works it out the way a learner
	 * does, from the opponent's moves. `played` is the moves made so far.
	 */
	async function playScenario(page: Page, played: string[], prep = false) {
		for (;;) {
			const label = (await waiting(page).getAttribute('aria-label'))!;
			// White moves on even counts, so this is true when the opponent has just moved.
			if ((played.length % 2 === 0) === black) played.push(reply.exec(label)![1]);

			const line = lines.find((moves) => played.every((san, i) => moves[i] === san))!;
			const board = new Chess();
			for (const san of played) board.move(san);
			const next = board.move(line[played.length]);
			await move(page, next.from, next.to);
			played.push(next.san);
			const done = played.length === line.length;

			if (prep) {
				// Prep explains the move and waits to be told to go on.
				await expect(page.getByText('Right', { exact: true })).toBeVisible();
				await expect(page.getByText(/Prep shows the reason after each right move\./)).toBeVisible();
				await page
					.getByRole('button', { name: done ? 'Finish the scenario' : `Next: ${them} replies` })
					.click();
			} else {
				await expect(page.getByText('Correct', { exact: true })).toBeVisible();
			}
			if (done) return;
		}
	}

	/** The moves already on the board when scenario number `s` (from 0) starts. */
	const startOf = (s: number) => lines[0].slice(0, s === 0 ? 0 : shared);

	return { lineIds, count, scenarios, tap, move, seed, waiting, playScenario, startOf };
}
