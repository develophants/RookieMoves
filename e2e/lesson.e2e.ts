import { expect, test, type Page } from '@playwright/test';
import { harness, heading } from './harness.ts';

const { lineIds, count, scenarios, tap, move, seed, waiting, playScenario, startOf } =
	harness('italian-game');
/** The engine's own files. Not the module that loads them, which the dev server serves too. */
const ENGINE_FILES = '**/engine/stockfish-19-lite-single.*';

test('Learn asks for each move before explaining it, and every level is open', async ({ page }) => {
	// Learn and two drill runs. The first page load of a run also waits for the dev server to compile.
	test.setTimeout(90_000);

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

	// Asking for an idea makes the run less than clean, so Medium again comes before Hard.
	await page.getByRole('button', { name: 'Give me a hint' }).click();
	for (const [i, m] of moves.entries()) {
		await expect(heading(page, `Find White’s move ${i + 1}`)).toBeVisible();
		await move(page, m.slice(0, 2), m.slice(2));
	}
	await expect(page.getByText('Line complete · Medium')).toBeVisible();
	await expect(heading(page, 'Line complete.')).toBeVisible();
	await expect(page.getByText('40% → 64%')).toBeVisible();
	await expect(
		page.getByText(/A clean run on Medium scores 70, and Hard is offered after that\./)
	).toBeVisible();
	await expect(page.getByRole('button', { name: 'Run it again on Medium' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Try it on Hard' })).toHaveCount(0);

	// The quiz and its prep stay locked until every line has been learned.
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Locked', { exact: true })).toBeVisible();
	await expect(page.getByText(`Left to learn · ${count - 1} of ${count}`)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toHaveCount(0);
	// Quiz prep is open already, on the one line drilled so far.
	await expect(
		page.getByText('A practice quiz with hints, on the line you have drilled so far.', {
			exact: false
		})
	).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toBeVisible();

	// Going to the quiz anyway says what is left to learn.
	await page.goto('/openings/italian-game/quiz');
	await expect(heading(page, 'Learn every line first.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Start the quiz' })).toHaveCount(0);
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
	// With a miss, the same level again is the thing to do.
	await expect(page.getByRole('button', { name: 'Run it again on Medium' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Try it on Hard' })).toHaveCount(0);

	// Progress survives a reload and shows on the opening's page.
	await page.goto('/openings/italian-game');
	await expect(
		page.getByRole('link', { name: /The Blackburne trap/ }).filter({ hasText: 'Fresh' })
	).toBeVisible();
	await expect(page.getByText('Line score', { exact: true })).toBeVisible();
});

test('the quiz mixes the lines, scores each as a Hard run, and closes after a pass', async ({
	page
}) => {
	test.setTimeout(150_000);

	// Every line has been through Learn, so the quiz is open. Nothing has been drilled.
	await seed(page, lineIds);
	await page.goto('/');
	await expect(page.getByText(`${count} lines · all learned`)).toBeVisible();
	await expect(page.getByText('Quiz open · no passes yet')).toBeVisible();

	// A line that has been learned and not drilled is no longer new. It has no score yet.
	await page.goto('/openings/italian-game');
	await expect(page.getByRole('link').getByText('Learned', { exact: true })).toHaveCount(count);
	await expect(page.getByRole('link').getByText('New', { exact: true })).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Practice', exact: true })).toBeVisible();
	await expect(page.getByText('No passes yet')).toBeVisible();
	await page.getByRole('link', { name: 'Start the quiz' }).click();

	// The intro says what a pass takes and what follows one.
	await expect(page.getByText('Italian Game quiz · first try')).toBeVisible();
	await expect(heading(page, 'Six games. You won’t know which line is coming.')).toBeVisible();
	await expect(page.getByText(/Every scenario has to be clean/)).toBeVisible();
	await expect(
		page.getByText(/Three passes, on different days, master the opening\./)
	).toBeVisible();
	await expect(page.getByText(/24 hours, after a first pass\./)).toBeVisible();
	await expect(page.getByText(/Your first move starts the try\./)).toBeVisible();
	await page.getByRole('button', { name: 'Start the quiz' }).click();

	for (let s = 0; s < scenarios; s++) {
		await expect(heading(page, `Scenario ${s + 1} of ${scenarios}`)).toBeVisible();
		await playScenario(page, startOf(s));
		if (s < scenarios - 1) {
			await expect(heading(page, 'Clean.')).toBeVisible();
			await page.getByRole('button', { name: 'Next scenario' }).click();
		}
	}

	// A pass is one of the three it takes, and the quiz closes for 24 hours.
	await expect(heading(page, 'Passed. Two more master it.')).toBeVisible();
	await expect(page.getByText('Italian Game quiz · pass 1 of 3')).toBeVisible();
	await expect(
		page.getByText(/closed for 24 hours and opens again tomorrow at \d{1,2}:\d{2} [AP]M\./)
	).toBeVisible();
	await expect(page.getByText('Clean', { exact: true })).toHaveCount(scenarios);
	await expect(
		page.getByText(
			new RegExp(
				`Didn’t come up this time: .+\\. Your line score went from 0% to ${Math.round((scenarios * 100) / count)}%\\.`
			)
		)
	).toBeVisible();
	await expect(page.getByText(/You are on pass 2 of 3\./)).toBeVisible();
	await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
	// Prep stays on offer after a pass, since it is all there is to do until the quiz opens.
	await expect(page.getByRole('link', { name: 'Quiz prep · not scored' })).toBeVisible();

	// Each scenario was a clean Hard run, so those lines are solid. Only the opening can be mastered.
	await page.getByRole('link', { name: 'Back to Italian Game' }).click();
	await expect(
		page.getByText(/^Passed 1 of 3 · opens tomorrow at \d{1,2}:\d{2} [AP]M$/)
	).toBeVisible();
	await expect(page.getByText('Passed today')).toBeVisible();
	await expect(page.getByText('Solid', { exact: true })).toHaveCount(scenarios);
	await expect(page.getByText(/Mastered/)).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toHaveCount(0);
	// While the quiz is closed, quiz prep is the thing to do.
	await expect(page.getByText(/While the quiz is closed:/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toBeVisible();

	await page.goto('/openings/italian-game/quiz');
	await expect(heading(page, /^The quiz opens tomorrow at \d{1,2}:\d{2} [AP]M\.$/)).toBeVisible();
	await expect(page.getByText(/You passed it today, and that pass is safe\./)).toBeVisible();
	await expect(page.getByRole('link', { name: /Do quiz prep/ })).toBeVisible();
	await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);

	// Signed out, Home asks to sign in so the pass is kept.
	await page.goto('/');
	await expect(heading(page, 'Sign in to keep this pass')).toBeVisible();
	await expect(
		page.getByText(/^The next try opens tomorrow at \d{1,2}:\d{2} [AP]M\./)
	).toBeVisible();
	await expect(page.getByRole('img', { name: 'Passed 1 of 3, not saved' })).toBeVisible();
	await expect(page.getByText('Quiz passed 1 of 3 · not saved')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toBeVisible();
	await expect(heading(page, 'Quizzes')).toHaveCount(0);
});

test('a wrong move in the quiz shows the lesson move, and the try is not a pass', async ({
	page
}) => {
	test.setTimeout(150_000);

	await seed(page, lineIds);
	await page.goto('/openings/italian-game/quiz');
	await page.getByRole('button', { name: 'Start the quiz' }).click();

	await expect(heading(page, 'Find White’s move 1')).toBeVisible();
	await move(page, 'e2', 'e4');
	await expect(waiting(page)).toHaveAttribute('aria-label', 'White to move after 1…e5.');

	// Giving a bishop away is a miss. The quiz does not explain: it draws the lesson move.
	await move(page, 'f1', 'a6');
	await expect(page.getByText('Miss', { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(heading(page, 'The lesson move is 2. Nf3')).toBeVisible();
	await expect(page.getByText(/You played 2\. Ba6\./)).toBeVisible();
	await expect(page.getByText(/This try can’t be a pass now\./)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Start the quiz again' })).toBeVisible();

	// Only the lesson move is accepted now, and the scenario goes on.
	await move(page, 'g1', 'f3');
	await expect(page.getByText('Correct', { exact: true })).toBeVisible();
	await playScenario(page, ['e4', 'e5', 'Nf3']);
	await expect(heading(page, 'One miss.')).toBeVisible();
	await page.getByRole('button', { name: 'Next scenario' }).click();

	for (let s = 1; s < scenarios; s++) {
		await expect(heading(page, `Scenario ${s + 1} of ${scenarios}`)).toBeVisible();
		await playScenario(page, startOf(s));
		if (s < scenarios - 1) await page.getByRole('button', { name: 'Next scenario' }).click();
	}

	// A try with a miss costs nothing and can be repeated at once.
	await expect(heading(page, `${scenarios - 1} of ${scenarios} clean`)).toBeVisible();
	await expect(page.getByText('Italian Game quiz · not a pass this time')).toBeVisible();
	await expect(page.getByText('No passes yet')).toBeVisible();
	await expect(page.getByText('1 miss', { exact: true })).toBeVisible();
	await expect(page.getByText(/· missed move 2$/)).toBeVisible();
	await expect(
		page.getByText(/The miss: in .+ you played 2\. Ba6, and the lesson move is 2\. Nf3\./)
	).toBeVisible();
	await expect(page.getByRole('link', { name: /Practice in quiz prep/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

	await page.goto('/openings/italian-game');
	await expect(page.getByText(/Last try: 5 of 6 clean\./)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toBeVisible();
});

test('a quiz try counts from its first move, and leaving it or reloading is not a pass', async ({
	page
}) => {
	test.setTimeout(90_000);
	await seed(page, lineIds);

	// Leaving before the first move is not a try.
	await page.goto('/openings/italian-game/quiz');
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();
	await page.getByRole('link', { name: 'Leave quiz' }).click();
	await expect(page.getByText('No passes yet')).toBeVisible();
	await expect(page.getByText(/Last try:/)).toHaveCount(0);

	// Leaving after a clean scenario counts as a try that was not passed.
	await page.getByRole('link', { name: 'Start the quiz' }).click();
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await playScenario(page, startOf(0));
	await expect(heading(page, 'Clean.')).toBeVisible();
	await page.getByRole('link', { name: 'Leave quiz' }).click();
	await expect(page.getByText(/Last try: 1 of 6 clean\./)).toBeVisible();

	// So does reloading the page, or closing the tab, after the first move.
	await page.getByRole('link', { name: 'Start the quiz' }).click();
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await move(page, 'e2', 'e4');
	await expect(waiting(page)).toHaveAttribute('aria-label', 'White to move after 1…e5.');
	await page.reload();
	await page.goto('/openings/italian-game');
	await expect(page.getByText(/Last try: 0 of 6 clean\./)).toBeVisible();
	await expect(page.getByText('No passes yet')).toBeVisible();
});

test('starting the quiz again after a miss counts the try, and the scenario left partway counts for nothing', async ({
	page
}) => {
	await seed(page, lineIds);
	await page.goto('/openings/italian-game/quiz');
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await move(page, 'e2', 'e4');
	await expect(waiting(page)).toHaveAttribute('aria-label', 'White to move after 1…e5.');
	await move(page, 'f1', 'a6');
	await expect(page.getByText('Miss', { exact: true })).toBeVisible({ timeout: 20_000 });
	await page.getByRole('button', { name: 'Start the quiz again' }).click();
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();

	await page.getByRole('link', { name: 'Leave quiz' }).click();
	await expect(page.getByText(/Last try: 0 of 6 clean\./)).toBeVisible();
	// As with a drill left partway, the missed scenario is not a run, so no line has a score yet.
	await expect(page.getByRole('link').getByText('Learned', { exact: true })).toHaveCount(count);
});

test('the quiz does not start without the chess engine, and quiz prep needs none', async ({
	page
}) => {
	await seed(page, lineIds, { drilled: lineIds });
	await page.route(ENGINE_FILES, (route) => route.abort());
	await page.goto('/openings/italian-game/quiz');
	await expect(page.getByText(/The quiz can’t start right now\./)).toBeVisible({
		timeout: 20_000
	});
	await expect(page.getByRole('button', { name: 'Start the quiz' })).toHaveCount(0);
	await expect(page.getByRole('link', { name: /Warm up with quiz prep/ })).toBeVisible();

	// Once the engine loads, the quiz can start.
	await page.unroute(ENGINE_FILES);
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('button', { name: 'Start the quiz' })).toBeEnabled({
		timeout: 20_000
	});
	await expect(page.getByText(/The quiz can’t start right now\./)).toHaveCount(0);
});

test('if the chess engine stops during a quiz, the try counts neither way', async ({ page }) => {
	await seed(page, lineIds);
	await page.goto('/openings/italian-game/quiz');
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await move(page, 'e2', 'e4');
	await expect(waiting(page)).toHaveAttribute('aria-label', 'White to move after 1…e5.');

	// The engine breaks: it takes no more messages, and a new one cannot load.
	await page.route(ENGINE_FILES, (route) => route.abort());
	await page.evaluate(() => {
		Worker.prototype.postMessage = () => {
			throw new Error('The engine is broken for this test');
		};
	});
	// No lesson writes about 2. a3, so it goes to the engine.
	await move(page, 'a2', 'a3');
	await expect(page.getByText(/The chess engine stopped during your try/)).toBeVisible({
		timeout: 20_000
	});
	await expect(page.getByText(/The quiz can’t start right now\./)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

	await page.goto('/openings/italian-game');
	await expect(page.getByText('No passes yet')).toBeVisible();
	await expect(page.getByText(/Last try:/)).toHaveCount(0);
});

test('if the chess engine stops after a miss, the try stays not passed', async ({ page }) => {
	await seed(page, lineIds);
	await page.goto('/openings/italian-game/quiz');
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await move(page, 'e2', 'e4');
	await expect(waiting(page)).toHaveAttribute('aria-label', 'White to move after 1…e5.');
	await move(page, 'f1', 'a6');
	await expect(page.getByText('Miss', { exact: true })).toBeVisible({ timeout: 20_000 });
	await move(page, 'g1', 'f3');
	// The heading names Black's reply when it gives the line away, so the board is what to wait on.
	await expect(waiting(page)).toHaveAttribute('aria-label', /^White to move after 2…/);

	// The engine breaks, as in the test before.
	await page.route(ENGINE_FILES, (route) => route.abort());
	await page.evaluate(() => {
		Worker.prototype.postMessage = () => {
			throw new Error('The engine is broken for this test');
		};
	});
	await move(page, 'a2', 'a3');
	await expect(page.getByText(/The try already had a miss/)).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText(/so it doesn’t count as a try/)).toHaveCount(0);

	await page.goto('/openings/italian-game');
	await expect(page.getByText(/Last try: 0 of 6 clean\./)).toBeVisible();
});

test('a closed quiz opens at the minute its wait ends, with the page up', async ({ page }) => {
	await page.clock.install();
	await seed(page, lineIds, { quiz: { passes: 1, daysAgo: 0 }, drilled: lineIds });
	await page.goto('/openings/italian-game/quiz');
	await expect(heading(page, /^The quiz opens tomorrow at \d{1,2}:\d{2} [AP]M\.$/)).toBeVisible();

	await page.clock.fastForward('24:00:00');
	await expect(page.getByRole('button', { name: 'Start the quiz' })).toBeEnabled({
		timeout: 20_000
	});
});

test('after a second pass the quiz waits three days', async ({ page }) => {
	await seed(page, lineIds, { quiz: { passes: 2, daysAgo: 1 }, drilled: lineIds });
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Passed 2 of 3 · opens in 2 days', { exact: true })).toBeVisible();
	await expect(page.getByText('One more to master it')).toBeVisible();
	await expect(
		page.getByText(
			/The next try opens on \w+day\. Pass that one and the Italian Game is mastered\./
		)
	).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toHaveCount(0);
	// Quiz prep never closes.
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toBeVisible();

	await page.goto('/openings/italian-game/quiz');
	await expect(heading(page, 'The quiz opens in 2 days.')).toBeVisible();
	await expect(page.getByText(/The next one masters the Italian Game\./)).toBeVisible();
	await expect(page.getByText(/The next pass masters the opening\./)).toBeVisible();
});

test('a mastered opening stands for a week, then has to be renewed', async ({ page, browser }) => {
	await seed(page, lineIds, { quiz: { passes: 3, daysAgo: 2 } });
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Mastered · stands for 5 more days', { exact: true })).toBeVisible();
	await expect(page.getByText('Passed 3 of 3')).toBeVisible();
	await expect(
		page.getByText(
			/opens again on \w+day, and passing it then makes the mastery stand for 14 days\./
		)
	).toBeVisible();
	await page.goto('/openings/italian-game/quiz');
	await expect(page.getByText('Italian Game · mastered')).toBeVisible();
	await expect(heading(page, 'Mastered. The quiz opens in 5 days.')).toBeVisible();
	await expect(
		page.getByText(
			/The mastery stands until then\. Passing the quiz when it opens makes it stand for 14 days\./
		)
	).toBeVisible();
	await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
	// With nothing due in this opening, another one is the thing to start.
	await expect(page.getByRole('link', { name: 'Start another opening' })).toBeVisible();
	// Signed out, the passes last only as long as the tab.
	await page.goto('/');
	await expect(page.getByText('Mastered · not saved', { exact: true })).toBeVisible();

	// The same opening a week after the third pass, in a browser of its own.
	const later = await (await browser.newContext()).newPage();
	await seed(later, lineIds, { quiz: { passes: 3, daysAgo: 7 } });
	await later.goto('/');
	await expect(heading(later, 'Quizzes')).toBeVisible();
	await expect(later.getByText('Mastered a week ago')).toBeVisible();
	await expect(later.getByText('Mastered · time to renew')).toBeVisible();
	await later.getByRole('link', { name: 'Start the quiz' }).click();
	await expect(later.getByText('Italian Game quiz · renewal')).toBeVisible();
	await expect(heading(later, 'Six games to renew your mastery.')).toBeVisible();
	await expect(
		later.getByText(
			/You mastered this a week ago\. A pass today makes it stand for 14 days\. A try with a miss costs nothing, and the opening stays mastered\./
		)
	).toBeVisible();
	await expect(later.getByText('After a pass the quiz closes for 14 days.')).toBeVisible();
	await expect(
		later.getByText(/Each renewal makes the wait longer, up to 90 days\./)
	).toBeVisible();
	await expect(later.getByText('Mastered · not renewed yet')).toBeVisible();
	await expect(later.getByRole('button', { name: 'Start the quiz' })).toBeVisible();

	await later.goto('/openings/italian-game');
	await expect(later.getByText('Time to renew', { exact: true })).toBeVisible();
	await expect(later.getByText('Renew', { exact: true })).toBeVisible();
	await expect(later.getByText(/It is a suggestion, not a deadline\./)).toBeVisible();
	await expect(later.getByRole('link', { name: 'Start the quiz' })).toBeVisible();
	await later.context().close();
});

test('quiz prep gives two hints, takes wrong moves back, and scores nothing', async ({ page }) => {
	test.setTimeout(180_000);

	// Every line has been drilled, so prep asks all of them.
	await seed(page, lineIds, { drilled: lineIds });
	await page.goto('/openings/italian-game');
	await page.getByRole('link', { name: 'Start quiz prep' }).click();
	await expect(heading(page, 'A practice run, with help.')).toBeVisible();
	await expect(page.getByText('Not scored', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Start quiz prep' }).click();

	// The first hint gives the idea and rings the piece. Neither hint costs anything.
	await expect(heading(page, 'Find White’s move 1')).toBeVisible();
	await expect(page.getByText('Not scored. A hint costs nothing here.')).toBeVisible();
	await page.getByRole('button', { name: 'Give me a hint' }).click();
	await expect(page.getByText('Your move · prep · hint 1 of 2')).toBeVisible();
	await expect(
		page.getByText(
			'Start by putting a pawn in the middle of the board. The piece to move is ringed.',
			{ exact: false }
		)
	).toBeVisible();
	// The second shows the move and keeps the reason back until it is played.
	await page.getByRole('button', { name: 'Show me the move' }).click();
	await expect(page.getByText('Here’s the move')).toBeVisible();
	await expect(page.getByText('Hint 2 of 2')).toBeVisible();
	await expect(heading(page, '1. e4')).toBeVisible();
	await expect(page.getByText(/The reason comes once it’s played\./)).toBeVisible();
	await expect(page.getByRole('button', { name: /hint|Show me/ })).toHaveCount(0);
	await move(page, 'e2', 'e4');
	await expect(page.getByText('Right', { exact: true })).toBeVisible();
	await expect(page.getByText('Put a pawn in the center.', { exact: false })).toBeVisible();

	// Previous only looks back. There is nothing before the first move.
	await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
	await page.getByRole('button', { name: 'Next: Black replies' }).click();
	await move(page, 'g1', 'f3');
	await expect(heading(page, '2. Nf3')).toBeVisible();
	await page.getByRole('button', { name: 'Previous' }).click();
	await expect(page.getByText('Looking back · Black’s move')).toBeVisible();
	await expect(heading(page, '1…e5')).toBeVisible();
	await page.getByRole('button', { name: 'Previous' }).click();
	await expect(page.getByText('Looking back · your move')).toBeVisible();
	await expect(heading(page, '1. e4')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
	await page.getByRole('button', { name: 'Next', exact: true }).click();
	await page.getByRole('button', { name: 'Back to 2. Nf3' }).click();
	await expect(page.getByText('Right', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Next: Black replies' }).click();

	for (let s = 0; s < scenarios; s++) {
		await expect(heading(page, `Scenario ${s + 1} of ${scenarios}`)).toBeVisible();
		if (s === 1) {
			// A wrong move is taken back without a verdict, and the learner tries again.
			await move(page, 'a2', 'a3');
			await expect(page.getByText('Not that one. Try again')).toBeVisible();
			await expect(heading(page, /a3 is not the lesson move$/)).toBeVisible();
			await expect(
				page.getByText('It has been taken back. Have another go, or ask for a hint.')
			).toBeVisible();
			await expect(
				page.getByText('Not scored. In the quiz a wrong move counts as a miss.')
			).toBeVisible();
			await expect(waiting(page)).toHaveAttribute('aria-label', /a3 was taken back\.$/);
			await expect(page.getByRole('button', { name: 'Give me a hint' })).toBeVisible();
		}
		await playScenario(page, s === 0 ? ['e4', 'e5', 'Nf3'] : startOf(s), true);
		if (s < scenarios - 1) {
			// Prep names the line as soon as it is over.
			await expect(heading(page, /^That was .+\.$/)).toBeVisible();
			await expect(
				page.getByText(
					s === 0
						? /with one hint on move 1\./
						: s === 1
							? /with a miss on move \d\./
							: /without a hint or a miss\./
				)
			).toBeVisible();
			await expect(page.getByText(/to go\. Nothing is scored\./)).toBeVisible();
			await page.getByRole('button', { name: 'Next scenario' }).click();
		}
	}

	await expect(heading(page, 'Six scenarios practiced')).toBeVisible();
	await expect(page.getByText('2 hints used', { exact: true })).toHaveCount(1);
	await expect(page.getByText(/^Missed move \d$/)).toHaveCount(1);
	await expect(page.getByText('Clean', { exact: true })).toHaveCount(scenarios - 2);
	await expect(page.getByText('→')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Go again' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Take the quiz' })).toBeVisible();

	// No line gained a score, and prep did not count as a quiz pass.
	await page.goto('/openings/italian-game');
	for (const status of ['Fresh', 'Solid', 'Refresh']) {
		await expect(page.getByRole('link').getByText(status, { exact: true })).toHaveCount(0);
	}
	await expect(
		page.getByText(`${count} of ${count} lines learned.`, { exact: false })
	).toBeVisible();
	await expect(page.getByText(/Passed \d of 3/)).toHaveCount(0);
	await expect(page.getByText('No passes yet')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toBeVisible();

	// Home offers the quiz.
	await page.goto('/');
	await expect(heading(page, 'Quizzes')).toBeVisible();
	await expect(page.getByText('Open · first try')).toBeVisible();
});

/** Plays the Damiano line through Learn, up to its last step. A tap check may come up after a move. */
async function learnDamiano(page: Page) {
	await page.goto('/openings/italian-game/damiano');
	const moves = ['e2e4', 'g1f3', 'f3e5', 'd1h5', 'h5e5', 'e5h8'];
	const check = page.getByText('Tap a square on the board.');
	const answer = async () => {
		const why = page.getByText(/ · why$/);
		await expect(check.or(why)).toBeVisible();
		if (await check.isVisible()) await tap(page, 'a1');
		await expect(why).toBeVisible();
	};
	for (const [i, m] of moves.entries()) {
		await expect(heading(page, `Find White’s move ${i + 1}`)).toBeVisible();
		await move(page, m.slice(0, 2), m.slice(2));
		await answer();
		if (i === moves.length - 1) break;
		await page.getByRole('button', { name: 'Next: Black replies' }).click();
		await answer();
		await page.getByRole('button', { name: 'Next: your move' }).click();
	}
}

test('a line added after a quiz pass does not say the quiz is open', async ({ page }) => {
	// The quiz was passed today, and a new line has come out since.
	await seed(
		page,
		lineIds.filter((id) => id !== 'damiano'),
		{ quiz: { passes: 1, daysAgo: 0 } }
	);
	await learnDamiano(page);
	await expect(page.getByRole('button', { name: 'Finish the line' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Start the drill' }).click();
	await expect(heading(page, 'That’s every line. The quiz is open.')).toHaveCount(0);
	await expect(page.getByText(/^Your move · /)).toBeVisible();
});

test('learning the last line opens the quiz, and says so', async ({ page }) => {
	// Every line but one has been through Learn.
	await seed(
		page,
		lineIds.filter((id) => id !== 'damiano')
	);
	await page.goto('/openings/italian-game');
	await expect(page.getByText(`Left to learn · 1 of ${count}`)).toBeVisible();
	await learnDamiano(page);

	// The last step leads to the news, not straight into a drill.
	await expect(page.getByRole('button', { name: 'Start the drill' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Finish the line' }).click();
	await expect(page.getByText('Line learned · Black defends with f6')).toBeVisible();
	await expect(page.getByRole('img', { name: `${count} of ${count} lines learned` })).toBeVisible();
	await expect(heading(page, 'That’s every line. The quiz is open.')).toBeVisible();
	await expect(
		page.getByText('It shows as “Learned”, with a score of 0, until you drill it.')
	).toBeVisible();
	await expect(page.getByText('The Italian Game quiz', { exact: true })).toBeVisible();
	await expect(
		page.getByText('Six scenarios, no hints, and Black picks the line. Pass it three times')
	).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Quiz prep · not scored' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Back to Italian Game' })).toBeVisible();

	// The drill is still one press away, and the line is learned from now on.
	await page.getByRole('button', { name: 'Drill this line on Easy' }).click();
	await expect(page.getByText('Your move · Easy')).toBeVisible();
	await page.goto('/openings/italian-game');
	await expect(page.getByText('No passes yet')).toBeVisible();
	await expect(page.getByText('Learned, not drilled yet. Easy is the next step.')).toHaveCount(
		count
	);
	await expect(page.getByRole('link', { name: 'Start the quiz' })).toBeVisible();
});

test('quiz prep opens with the first drill, before the quiz, and asks only drilled lines', async ({
	page
}) => {
	// Nothing drilled yet: prep is locked, and says what opens it.
	await page.goto('/openings/italian-game');
	await expect(
		page.getByText('It opens after your first drill, on any level.', { exact: false })
	).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start quiz prep' })).toHaveCount(0);
	await page.goto('/openings/italian-game/quiz/prep');
	await expect(heading(page, 'Drill a line first.')).toBeVisible();

	// One finished drill on Medium, with a miss. Nothing has been through Learn.
	await page.goto('/openings/italian-game/blackburne-trap');
	await page.getByRole('button', { name: 'Drill' }).click();
	await page.getByRole('button', { name: 'Medium' }).click();
	const moves = ['e2e4', 'g1f3', 'f1c4', 'f3d4', 'c2c3', 'b1c3'];
	for (const [i, m] of moves.entries()) {
		await expect(heading(page, `Find White’s move ${i + 1}`)).toBeVisible();
		if (i === 3) {
			await move(page, 'f3', 'e5');
			await expect(page.getByText("That's the trap")).toBeVisible();
			await page.getByRole('button', { name: 'Take back and try again' }).click();
		}
		await move(page, m.slice(0, 2), m.slice(2));
	}
	await expect(page.getByText('Line complete · Medium')).toBeVisible();

	// Prep is open now, while the quiz is still locked, and asks that one line.
	await page.goto('/openings/italian-game');
	await expect(page.getByText('Locked', { exact: true })).toBeVisible();
	await expect(
		page.getByText('A practice quiz with hints, on the line you have drilled so far.', {
			exact: false
		})
	).toBeVisible();
	await page.getByRole('link', { name: 'Start quiz prep' }).click();
	await expect(
		page.getByText('Mixed scenarios from the line you have drilled so far', { exact: false })
	).toBeVisible();
	await page.getByRole('button', { name: 'Start quiz prep' }).click();
	await expect(heading(page, 'Scenario 1 of 1')).toBeVisible();
	await playScenario(page, [], true);
	await expect(heading(page, 'One scenario practiced')).toBeVisible();
	await expect(page.getByText('The Blackburne trap', { exact: false }).first()).toBeVisible();
});
