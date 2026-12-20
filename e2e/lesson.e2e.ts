import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { Chess } from 'chess.js';

interface Step {
	san: string;
}
const opening = JSON.parse(readFileSync('src/lib/lessons/data/italian-game.json', 'utf8')) as {
	trunk: Step[];
	lines: { id: string; from: number; moves: Step[] }[];
};
const lineIds = opening.lines.map((l) => l.id);
/** Every line's moves, from move 1. */
const lines = opening.lines.map((l) =>
	[...opening.trunk.slice(0, l.from), ...l.moves].map((s) => s.san)
);
/** How many moves all the lines share before the first split. */
let shared = 0;
while (lines.every((moves) => moves[shared] === lines[0][shared])) shared++;

/** The middle of a square on the board. White is at the bottom. */
async function point(page: Page, square: string) {
	const board = page.locator('cg-board');
	await board.scrollIntoViewIfNeeded();
	const box = (await board.boundingBox())!;
	const size = box.width / 8;
	const file = square.charCodeAt(0) - 'a'.charCodeAt(0);
	const rank = Number(square[1]);
	return { x: box.x + (file + 0.5) * size, y: box.y + (8 - rank + 0.5) * size };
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

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name });

/**
 * Starts the browser with the given lines already taken through Learn, and
 * optionally with quiz passes on record, the latest of them some days ago.
 */
async function seed(page: Page, ids: string[], quiz?: { passes: number; daysAgo: number }) {
	await page.addInitScript(
		({ ids, quiz }) => {
			const key = 'rookie-moves:progress:v1';
			// Runs on every page load, so it must not undo what the test has done since.
			if (localStorage.getItem(key)) return;
			const line = { learned: true, levels: {}, cleanRuns: 0 };
			const saved = Object.fromEntries(ids.map((id) => [`italian-game/${id}`, line]));
			const at = Date.now() - (quiz?.daysAgo ?? 0) * 24 * 60 * 60 * 1000;
			const quizzes = quiz
				? { 'italian-game': { at, clean: 6, total: 6, passedAt: at, passes: quiz.passes } }
				: {};
			localStorage.setItem(key, JSON.stringify({ lines: saved, days: [], quizzes }));
		},
		{ ids, quiz }
	);
}

/**
 * Plays a quiz or prep scenario to its end without a mistake. The test is not
 * told which line is being played either: it works it out the way a learner
 * does, from the opponent's moves. `played` is the moves made so far.
 */
async function playScenario(page: Page, played: string[]) {
	for (;;) {
		const number = Math.floor((played.length + 1) / 2) + 1;
		await expect(heading(page, `Find White’s move ${number}`)).toBeVisible();
		if (played.length % 2 === 1) {
			const said = await page.getByText(/^Black played /).textContent();
			played.push(/…(.+)\.$/.exec(said!.trim())![1]);
		}

		const line = lines.find((moves) => played.every((san, i) => moves[i] === san))!;
		const board = new Chess();
		for (const san of played) board.move(san);
		const next = board.move(line[played.length]);
		await move(page, next.from, next.to);
		played.push(next.san);
		await expect(page.getByText('Correct', { exact: true })).toBeVisible();

		if (played.length === line.length) return;
	}
}

/** The moves already on the board when scenario number `s` (from 0) starts. */
const startOf = (s: number) => lines[0].slice(0, s === 0 ? 0 : shared);
const scenarios = Math.min(lines.length, 6);

test('Learn asks for each move before explaining it, and every level is open', async ({ page }) => {
	await page.goto('/openings/italian-game/damiano');

	// A new line opens in Learn, with the idea shown and the move hidden.
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();
	await expect(page.getByText('Start by putting a pawn in the middle of the board.')).toBeVisible();

	// A wrong try costs nothing: the move is drawn and the learner plays it.
	await move(page, 'd2', 'd4');
	await expect(heading(page, 'Play 1. e4')).toBeVisible();
	await expect(page.getByText(/Not that one\./)).toBeVisible();
	await move(page, 'e2', 'e4');
	await expect(page.getByText('Put a pawn in the center.', { exact: false })).toBeVisible();

	await page.getByRole('button', { name: 'Next: Black replies' }).click();
	await expect(heading(page, '1…e5')).toBeVisible();
	await page.getByRole('button', { name: 'Next: your move' }).click();

	// A learner new to the opening gets a tap check on the shared moves.
	await move(page, 'g1', 'f3');
	await expect(page.getByText('Tap what your knight is aiming at.')).toBeVisible();
	await tap(page, 'e5');
	await expect(page.getByText('Yes, e5.')).toBeVisible();

	await page.getByRole('button', { name: 'Next: Black replies' }).click();
	await expect(heading(page, '2…f6')).toBeVisible();
	await page.getByRole('button', { name: 'Next: your move' }).click();
	await move(page, 'f3', 'e5');
	await expect(heading(page, '3. Nxe5')).toBeVisible();
	await page.getByRole('button', { name: 'Next: Black replies' }).click();
	await page.getByRole('button', { name: 'Next: your move' }).click();
	await move(page, 'd1', 'h5');
	await expect(heading(page, '4. Qh5+')).toBeVisible();

	// A tap check on the opponent's move, answered wrong.
	await page.getByRole('button', { name: 'Next: Black replies' }).click();
	await expect(page.getByText('Tap what Black’s pawn is aiming at.')).toBeVisible();
	await tap(page, 'a1');
	await expect(page.getByText('Not a1. The answer is h5.')).toBeVisible();

	await page.getByRole('button', { name: 'Next: your move' }).click();
	await move(page, 'h5', 'e5');
	await page.getByRole('button', { name: 'Next: Black replies' }).click();
	await page.getByRole('button', { name: 'Next: your move' }).click();
	await move(page, 'e5', 'h8');
	await expect(page.getByText(/Take the rook\./)).toBeVisible();

	// Easy gives the idea, not the move.
	await page.getByRole('button', { name: 'Start the drill' }).click();
	await expect(page.getByText('Your move · Easy')).toBeVisible();
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();
	await expect(page.getByText('Start by putting a pawn in the middle of the board.')).toBeVisible();

	// A clean run on Easy leads straight on to Medium. No level waits for another day.
	const moves = ['e2e4', 'g1f3', 'f3e5', 'd1h5', 'h5e5', 'e5h8'];
	for (const [i, m] of moves.entries()) {
		await expect(heading(page, `Find White’s move ${i + 1}`)).toBeVisible();
		await move(page, m.slice(0, 2), m.slice(2));
	}
	await expect(page.getByText('Line complete · Easy')).toBeVisible();
	await expect(heading(page, 'A clean run.')).toBeVisible();
	await expect(page.getByText('0% → 40%')).toBeVisible();
	await page.getByRole('button', { name: 'Try it on Medium' }).click();
	await expect(page.getByText('Your move · Medium')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Hard' })).toBeEnabled();

	// The quiz and its prep stay locked until every line has been learned.
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Locked', { exact: true })).toBeVisible();
	await expect(page.getByText(/every line\s+in Learn\.\s+6 lines to go/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toHaveCount(0);
});

test('a learner can drill a line, with feedback on wrong moves', async ({ page }) => {
	// A line can be drilled at any level right away, without Learn or Easy first.
	await page.goto('/openings/italian-game/blackburne-trap');
	await page.getByRole('button', { name: 'Drill' }).click();
	await page.getByRole('button', { name: 'Medium' }).click();
	await expect(page.getByText('Your move · Medium')).toBeVisible();
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();

	await move(page, 'e2', 'e4');
	await expect(page.getByText('Correct', { exact: true })).toBeVisible();
	await expect(heading(page, 'Find White’s move 2')).toBeVisible();
	await move(page, 'g1', 'f3');
	await expect(heading(page, 'Find White’s move 3')).toBeVisible();
	await move(page, 'f1', 'c4');
	await expect(heading(page, 'Find White’s move 4')).toBeVisible();

	// A mistake the lesson's author wrote about.
	await move(page, 'f3', 'e5');
	await expect(page.getByText("That's the trap")).toBeVisible();
	await page.getByRole('button', { name: 'Take back and try again' }).click();

	// A sound move the author wrote about.
	await move(page, 'e1', 'g1');
	await expect(page.getByText('Not this lesson’s move')).toBeVisible();
	await expect(page.getByText('Castling is safe and sensible')).toBeVisible();
	await page.getByRole('button', { name: 'Take back and play the lesson move' }).click();

	// Moves nobody wrote about go to the engine. A quiet pawn move is fine...
	await move(page, 'd2', 'd3');
	await expect(page.getByText(/is a reasonable move/)).toBeVisible({ timeout: 20_000 });
	await page.getByRole('button', { name: 'Take back and play the lesson move' }).click();

	// ...and giving away a bishop is not.
	await move(page, 'c4', 'a6');
	await expect(page.getByText('A mistake', { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText(/best reply is/)).toBeVisible();
	await page.getByRole('button', { name: 'Take back and try again' }).click();

	await move(page, 'f3', 'd4');
	await expect(heading(page, 'Find White’s move 5')).toBeVisible();
	await move(page, 'c2', 'c3');
	await expect(heading(page, 'Find White’s move 6')).toBeVisible();
	await move(page, 'b1', 'c3');

	// One of six moves was missed on Medium, which is capped at 70%.
	await expect(page.getByText('Line complete · Medium')).toBeVisible();
	await expect(page.getByText('5 of 6')).toBeVisible();
	await expect(page.getByText('0% → 58%')).toBeVisible();

	// Progress survives a reload and shows on the opening's page.
	await page.goto('/openings/italian-game');
	await expect(page.getByRole('link', { name: /The Blackburne trap/ })).toContainText('Fresh');
});

test('the quiz mixes the lines, scores each as a Hard run, and counts one pass a day', async ({
	page
}) => {
	test.setTimeout(150_000);

	// Every line has been through Learn, so the quiz is open. Nothing has been drilled.
	await seed(page, lineIds);
	await page.goto('/openings/italian-game');
	await page.getByRole('link', { name: 'Take the quiz' }).click();
	await page.getByRole('button', { name: 'Start the quiz' }).click();

	for (let s = 0; s < scenarios; s++) {
		await expect(page.getByText(`Scenario ${s + 1} of ${scenarios}`)).toBeVisible();
		await playScenario(page, startOf(s));
		if (s < scenarios - 1) {
			await expect(heading(page, 'Clean.')).toBeVisible();
			await page.getByRole('button', { name: 'Next scenario' }).click();
		}
	}

	// A pass is one of the three it takes, and the next has to be on another day.
	await expect(heading(page, 'Quiz passed.')).toBeVisible();
	await expect(page.getByText('Clean', { exact: true })).toHaveCount(scenarios);
	await expect(page.getByText(/pass 1 of 3/)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Take the quiz again' })).toHaveCount(0);

	// Each scenario was a clean Hard run, so those lines are mastered.
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Passed 1 of 3', { exact: true })).toBeVisible();
	await expect(page.getByText(/next try opens tomorrow/)).toBeVisible();
	await expect(page.getByText('Mastered', { exact: true })).toHaveCount(scenarios);
	await expect(page.getByRole('link', { name: 'Take the quiz' })).toHaveCount(0);

	await page.goto('/openings/italian-game/quiz');
	await expect(heading(page, 'Passed 1 of 3')).toBeVisible();
	await expect(page.getByText('Opens tomorrow', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: /quiz/i })).toHaveCount(0);
});

test('after a second pass the quiz waits three days', async ({ page }) => {
	await seed(page, lineIds, { passes: 2, daysAgo: 1 });
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Passed 2 of 3', { exact: true })).toBeVisible();
	await expect(page.getByText(/next try opens in 2 days/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Take the quiz' })).toHaveCount(0);
	// Quiz prep never closes.
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toBeVisible();
});

test('a mastered opening stands for a week, then has to be renewed', async ({ page, browser }) => {
	await seed(page, lineIds, { passes: 3, daysAgo: 2 });
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Mastered', { exact: true })).toBeVisible();
	await expect(page.getByText(/opens again, in 5 days/)).toBeVisible();
	await page.goto('/openings/italian-game/quiz');
	await expect(heading(page, 'Mastered')).toBeVisible();
	await expect(page.getByText('Opens in 5 days', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: /quiz/i })).toHaveCount(0);

	// The same opening a week after the third pass, in a browser of its own.
	const later = await (await browser.newContext()).newPage();
	await seed(later, lineIds, { passes: 3, daysAgo: 7 });
	await later.goto('/openings/italian-game');
	await expect(later.getByText('Renew', { exact: true })).toBeVisible();
	await expect(later.getByText(/stays mastered for another 14 days/)).toBeVisible();
	await later.getByRole('link', { name: 'Renew your mastery' }).click();
	await expect(later.getByText(/Pass it to keep this opening mastered\./)).toBeVisible();
	await expect(later.getByRole('button', { name: 'Take the quiz again' })).toBeVisible();
	await later.context().close();
});

test('quiz prep gives hints and scores nothing', async ({ page }) => {
	test.setTimeout(180_000);

	// Every line has been through Learn, so prep is open.
	await seed(page, lineIds);
	await page.goto('/openings/italian-game');
	await page.getByRole('link', { name: 'Start quiz prep' }).click();
	await page.getByRole('button', { name: 'Start quiz prep' }).click();

	// A hint gives the idea, then the move, and neither costs anything.
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();
	await page.getByRole('button', { name: 'Give me a hint' }).click();
	await expect(page.getByText('Start by putting a pawn in the middle of the board.')).toBeVisible();
	await page.getByRole('button', { name: 'Show the move' }).click();
	await expect(page.getByText('The move is 1. e4. Play it to continue.')).toBeVisible();

	for (let s = 0; s < scenarios; s++) {
		await expect(page.getByText(`Scenario ${s + 1} of ${scenarios}`)).toBeVisible();
		await playScenario(page, startOf(s));
		if (s < scenarios - 1) {
			// Prep names the line as soon as it is over.
			await expect(heading(page, s === 0 ? 'Got there with a hint.' : 'Clean.')).toBeVisible();
			await expect(page.getByText(/That was .+\./)).toBeVisible();
			await page.getByRole('button', { name: 'Next scenario' }).click();
		}
	}

	await expect(heading(page, 'Study session done.')).toBeVisible();
	await expect(page.getByText('1 hint', { exact: true })).toHaveCount(1);
	await expect(page.getByText('Clean', { exact: true })).toHaveCount(scenarios - 1);
	await expect(page.getByText('→')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Go again' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Take the quiz' })).toBeVisible();

	// No line gained a score, and prep did not count as a quiz pass.
	await page.goto('/openings/italian-game');
	for (const status of ['Fresh', 'Mastered', 'Refresh']) {
		await expect(page.getByText(status, { exact: true })).toHaveCount(0);
	}
	await expect(page.getByText(/\b0 of \d+ lines started/)).toBeVisible();
	await expect(page.getByText(/Passed \d of 3/)).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Take the quiz' })).toBeVisible();

	// A study session still counts as a day of practice.
	await page.goto('/');
	await expect(page.getByText('1-day streak')).toBeVisible();
});
