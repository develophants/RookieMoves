import { expect, test } from '@playwright/test';
import { harness, heading } from './harness.ts';

const { seed, lineIds } = harness('italian-game');

test('the top links say where you are and lead to the catalog', async ({ page }) => {
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Main' });
	await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');

	await nav.getByRole('link', { name: 'Openings' }).click();
	await expect(page).toHaveURL('/openings');
	await expect(heading(page, 'Openings')).toBeVisible();
	await expect(nav.getByRole('link', { name: 'Openings' })).toHaveAttribute('aria-current', 'page');

	const italian = page.getByRole('link', { name: /^Italian Game/ });
	await expect(italian).toContainText('1. e4 e5 2. Nf3 Nc6 3. Bc4');
	await expect(italian).toContainText('great first opening');
	await italian.click();
	await expect(page).toHaveURL('/openings/italian-game');
	// An opening's own pages sit under Openings.
	await expect(nav.getByRole('link', { name: 'Openings' })).toHaveAttribute('aria-current', 'page');
});

test('the catalog puts the chosen side first and marks openings already started', async ({
	page
}) => {
	await seed(page, lineIds.slice(0, 1));
	await page.goto('/openings');
	const sides = page.getByRole('heading', { level: 2 });
	await expect(sides.first()).toHaveText('Play as White');

	await page.getByRole('button', { name: 'I play Black' }).click();
	await expect(page.getByRole('button', { name: 'I play Black' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(sides.first()).toHaveText('Play as Black');

	await expect(page.getByRole('link', { name: /^Italian Game/ })).toContainText('In repertoire');
	await expect(page.getByRole('link', { name: /^London System/ })).not.toContainText(
		'In repertoire'
	);
});

test('the account menu says what signing out means and closes again', async ({ page }) => {
	await page.goto('/openings');
	const avatar = page.getByRole('button', { name: 'Account: not signed in' });
	await avatar.click();
	await expect(avatar).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByText('Not signed in', { exact: true })).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(avatar).toHaveAttribute('aria-expanded', 'false');
	await expect(avatar).toBeFocused();

	await avatar.click();
	await page.getByRole('heading', { name: 'Openings' }).click();
	await expect(avatar).toHaveAttribute('aria-expanded', 'false');
});

test('on a phone the top links sit on a row of their own', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Main' });
	const home = await nav.getByRole('link', { name: 'Home' }).boundingBox();
	const avatar = await page.getByRole('button', { name: 'Account: not signed in' }).boundingBox();
	expect(home!.y).toBeGreaterThan(avatar!.y + avatar!.height - 1);
});
