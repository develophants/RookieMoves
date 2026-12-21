import { expect, test } from '@playwright/test';
import { harness, heading } from './harness.ts';

// The Open Game is played as Black. These tests cover what differs from an
// opening played as White: the board is turned around, White moves first, and
// the engine has to judge a move from Black's side.
const { lineIds, scenarios, tap, move, seed, waiting, playScenario, startOf } =
	harness('open-game');

test('Learn starts on White’s move and shows the board from Black’s side', async ({ page }) => {
	test.setTimeout(90_000);

	// Home says which side the learner plays, and the map's key follows it.
	await page.goto('/');
	await page
		.getByRole('link', { name: /Open Game/ })
		.filter({ hasText: 'You play Black' })
		.click();
	await expect(page.getByText(/^You play Black\./)).toBeVisible();
	await expect(page.getByText(/^Nc6\s*your move$/)).toBeVisible();
	await expect(page.getByText(/^2\. Nf3\s*opponent’s move$/)).toBeVisible();

	// White moves first, so Learn opens on a move that is explained and not asked for.
	await page.goto('/openings/open-game/scholars-mate');
	await expect(page.getByText('White’s move · why')).toBeVisible();
	await expect(heading(page, '1. e4')).toBeVisible();
	await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
	await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
	await page.getByRole('button', { name: 'Next: your move' }).click();

	// Black's move is numbered the way Black's moves are written.
	await expect(heading(page, 'Find Black’s move 1')).toBeVisible();
	await expect(page.getByText('1…?', { exact: true })).toBeVisible();
	await move(page, 'a7', 'a6');
	await expect(heading(page, 'Play 1…e5')).toBeVisible();
	await expect(page.getByText(/Not that one\./)).toBeVisible();
	await move(page, 'e7', 'e5');
	await expect(page.getByText('Your move · why')).toBeVisible();
	await expect(page.getByText('Take your share of the center.', { exact: false })).toBeVisible();

	// A tap check on White's move. The queen has two targets, and either is right.
	await page.getByRole('button', { name: 'Next: White replies' }).click();
	await expect(
		page.getByText('White’s queen is aiming at 2 things. Tap one of them.')
	).toBeVisible();
	await tap(page, 'f7');
	await expect(page.getByText('Yes, f7.')).toBeVisible();
	await expect(heading(page, '2. Qh5')).toBeVisible();

	const rest = ['b8c6', 'g7g6', 'g8f6', 'f8g7', 'd7d6'];
	for (const [i, m] of rest.entries()) {
		await page.getByRole('button', { name: 'Next: your move' }).click();
		await expect(heading(page, `Find Black’s move ${i + 2}`)).toBeVisible();
		await move(page, m.slice(0, 2), m.slice(2));
		if (i === rest.length - 1) break;
		await expect(page.getByText('Your move · why')).toBeVisible();
		// The note on a move shows with its reason.
		if (m === 'g7g6') {
			await expect(page.getByText('What if the bishop comes out first?')).toBeVisible();
		}
		await page.getByRole('button', { name: 'Next: White replies' }).click();
		await expect(page.getByText('White’s move · why')).toBeVisible();
	}

	// A tap check on Black's own move, answered wrong.
	await expect(page.getByText('Tap what your pawn is aiming at.')).toBeVisible();
	await tap(page, 'a1');
	await expect(page.getByText('Not a1. The answer is e5.')).toBeVisible();

	// The drill starts after White's first move.
	await page.getByRole('button', { name: 'Start the drill' }).click();
	await expect(page.getByText('Your move · Easy')).toBeVisible();
	await expect(heading(page, 'Find Black’s move 1')).toBeVisible();
	await expect(page.getByText('White played 1. e4.')).toBeVisible();
	await expect(page.getByText('1…?', { exact: true })).toBeVisible();
	await expect(waiting(page)).toHaveAttribute('aria-label', 'Black to move after 1. e4.');
});

test('a drill as Black gives feedback on wrong moves, judged from Black’s side', async ({
	page
}) => {
	test.setTimeout(90_000);

	await page.goto('/openings/open-game/scholars-mate');
	await page.getByRole('button', { name: 'Drill' }).click();
	await page.getByRole('button', { name: 'Medium' }).click();
	await expect(page.getByText('Your move · Medium')).toBeVisible();
	await expect(heading(page, 'Find Black’s move 1')).toBeVisible();

	// Moves nobody wrote about go to the engine. Another sound first move is fine.
	await move(page, 'd7', 'd6');
	await expect(page.getByText(/is a reasonable move/)).toBeVisible({ timeout: 20_000 });
	await page.getByRole('button', { name: 'Take back and play the lesson move' }).click();
	await move(page, 'e7', 'e5');
	await expect(page.getByText('Correct', { exact: true })).toBeVisible();
	await expect(heading(page, 'Find Black’s move 2')).toBeVisible();
	await expect(page.getByText('White played 2. Qh5.')).toBeVisible();

	// A mistake the lesson's author wrote about.
	await move(page, 'g7', 'g6');
	await expect(page.getByText('That loses a rook')).toBeVisible();
	await page.getByRole('button', { name: 'Take back and try again' }).click();

	// A sound move the author wrote about.
	await move(page, 'd8', 'e7');
	await expect(page.getByText('Not this lesson’s move')).toBeVisible();
	await expect(page.getByText(/guards both e5 and f7/)).toBeVisible();
	await page.getByRole('button', { name: 'Take back and play the lesson move' }).click();

	// Giving away a bishop is a mistake. The engine's score has to be read from Black's side.
	await move(page, 'f8', 'a3');
	await expect(page.getByText('A mistake', { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText(/White’s best reply is 3\. /)).toBeVisible();
	await page.getByRole('button', { name: 'Take back and try again' }).click();

	await move(page, 'b8', 'c6');
	for (const [i, m] of ['g7g6', 'g8f6', 'f8g7', 'd7d6'].entries()) {
		await expect(heading(page, `Find Black’s move ${i + 3}`)).toBeVisible();
		await move(page, m.slice(0, 2), m.slice(2));
	}

	// One of six moves was missed on Medium, which is capped at 70%.
	await expect(page.getByText('Line complete · Medium')).toBeVisible();
	await expect(page.getByText('5 of 6')).toBeVisible();
	await expect(page.getByText('0% → 58%')).toBeVisible();

	await page.goto('/openings/open-game');
	await expect(
		page.getByRole('link', { name: /The Scholar.s Mate/ }).filter({ hasText: 'Fresh' })
	).toBeVisible();
});

test('the quiz asks for Black’s moves, and a clean try is a pass', async ({ page }) => {
	test.setTimeout(150_000);

	await seed(page, lineIds);
	await page.goto('/openings/open-game');
	await page.getByRole('link', { name: 'Start the quiz' }).click();
	await expect(page.getByText('Open Game quiz · first try')).toBeVisible();
	await page.getByRole('button', { name: 'Start the quiz' }).click();

	// The first scenario starts from move 1, where White has already moved.
	await expect(heading(page, 'Find Black’s move 1')).toBeVisible();
	await expect(waiting(page)).toHaveAttribute('aria-label', 'Black to move after 1. e4.');
	await expect(page.getByText('1…?', { exact: true })).toBeVisible();

	for (let s = 0; s < scenarios; s++) {
		await expect(heading(page, `Scenario ${s + 1} of ${scenarios}`)).toBeVisible();
		await playScenario(page, startOf(s));
		if (s < scenarios - 1) {
			await expect(heading(page, 'Clean.')).toBeVisible();
			await page.getByRole('button', { name: 'Next scenario' }).click();
		}
	}

	await expect(heading(page, 'Passed. Two more master it.')).toBeVisible();
	await expect(page.getByText('Open Game quiz · pass 1 of 3')).toBeVisible();
	await expect(page.getByText('Clean', { exact: true })).toHaveCount(scenarios);

	await page.goto('/');
	await expect(page.getByText('Quiz passed 1 of 3 · opens tomorrow')).toBeVisible();
});

test('a miss in the quiz and the help in quiz prep read right for Black', async ({ page }) => {
	test.setTimeout(120_000);

	await seed(page, lineIds, { drilled: lineIds });
	await page.goto('/openings/open-game/quiz');
	await page.getByRole('button', { name: 'Start the quiz' }).click();
	await move(page, 'e7', 'e5');
	await expect(waiting(page)).toHaveAttribute('aria-label', /^Black to move after 2\. [^ ]+\.$/);

	// Giving a bishop away is a miss, whichever second move White chose.
	await move(page, 'f8', 'a3');
	await expect(page.getByText('Miss', { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(heading(page, /^The lesson move is 2…/)).toBeVisible();
	await expect(page.getByText(/You played 2…Ba3\./)).toBeVisible();
	await expect(page.getByText(/This try can’t be a pass now\./)).toBeVisible();

	// Quiz prep: the first hint gives the idea, and the second shows the move.
	await page.goto('/openings/open-game/quiz/prep');
	await page.getByRole('button', { name: 'Start quiz prep' }).click();
	await expect(heading(page, 'Find Black’s move 1')).toBeVisible();
	await page.getByRole('button', { name: 'Give me a hint' }).click();
	await expect(page.getByText('Your move · prep · hint 1 of 2')).toBeVisible();
	await expect(
		page.getByText(
			'White took space in the center. Take the same amount with a pawn. The piece to move is ringed.',
			{ exact: false }
		)
	).toBeVisible();
	await page.getByRole('button', { name: 'Show me the move' }).click();
	await expect(heading(page, '1…e5')).toBeVisible();
	await move(page, 'e7', 'e5');
	await expect(page.getByText('Right', { exact: true })).toBeVisible();

	// Looking back ends at White's first move, where the game began.
	await page.getByRole('button', { name: 'Previous' }).click();
	await expect(page.getByText('Looking back · White’s move')).toBeVisible();
	await expect(heading(page, '1. e4')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
	await page.getByRole('button', { name: 'Back to 1…e5' }).click();
	await expect(page.getByText('Right', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Next: White replies' }).click();

	// A wrong move is taken back without a verdict.
	await move(page, 'a7', 'a6');
	await expect(page.getByText('Not that one. Try again')).toBeVisible();
	await expect(heading(page, /2…a6 is not the lesson move$/)).toBeVisible();
	await expect(waiting(page)).toHaveAttribute('aria-label', /a6 was taken back\.$/);

	await playScenario(page, ['e4', 'e5'], true);
	await expect(heading(page, /^That was .+\.$/)).toBeVisible();
	await expect(page.getByText(/to go\. Nothing is scored\./)).toBeVisible();
});
