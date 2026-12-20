import { expect, test, type Page } from '@playwright/test';

/** Clicks two squares on the board, e.g. move(page, 'e2', 'e4'). White is at the bottom. */
async function move(page: Page, from: string, to: string) {
	const box = (await page.locator('cg-board').boundingBox())!;
	const size = box.width / 8;
	for (const square of [from, to]) {
		const file = square.charCodeAt(0) - 'a'.charCodeAt(0);
		const rank = Number(square[1]);
		await page.mouse.click(box.x + (file + 0.5) * size, box.y + (8 - rank + 0.5) * size);
	}
}

test('a learner can drill a line, with feedback on wrong moves', async ({ page }) => {
	await page.goto('/openings/italian-game/blackburne-trap');

	// A new line opens in Learn mode on the first move.
	await expect(page.getByRole('heading', { name: '1. e4' })).toBeVisible();

	await page.getByRole('button', { name: 'Drill' }).click();
	await expect(page.getByRole('heading', { name: 'Play 1. e4' })).toBeVisible();

	await move(page, 'e2', 'e4');
	await expect(page.getByText('Correct')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Play 2. Nf3' })).toBeVisible();
	await move(page, 'g1', 'f3');
	await expect(page.getByRole('heading', { name: 'Play 3. Bc4' })).toBeVisible();
	await move(page, 'f1', 'c4');
	await expect(page.getByRole('heading', { name: 'Play 4. Nxd4' })).toBeVisible();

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
	await expect(page.getByRole('heading', { name: 'Play 5. c3' })).toBeVisible();
	await move(page, 'c2', 'c3');
	await expect(page.getByRole('heading', { name: 'Play 6. Nxc3' })).toBeVisible();
	await move(page, 'b1', 'c3');

	// Two of six moves were missed on Easy, which is capped at 40%.
	await expect(page.getByText('Line complete · Easy')).toBeVisible();
	await expect(page.getByText('5 of 6')).toBeVisible();
	await expect(page.getByText('0% → 33%')).toBeVisible();

	// Progress survives a reload and shows on the opening's page.
	await page.goto('/openings/italian-game');
	await expect(page.getByRole('link', { name: /The Blackburne trap/ })).toContainText('Fresh');
});
