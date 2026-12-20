import { expect, test } from '@playwright/test';

test('every page links to the source code, which the GPL requires', async ({ page }) => {
	for (const path of ['/', '/openings/italian-game', '/openings/open-game/quiz']) {
		await page.goto(path);
		await expect(page.getByRole('link', { name: 'Source code on GitHub' })).toHaveAttribute(
			'href',
			'https://github.com/develophants/RookieMoves'
		);
	}
});
