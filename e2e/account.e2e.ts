import { expect, test, type Page } from '@playwright/test';
import { harness, testSignIn } from './harness.ts';

// The dev server's database is in memory and lasts as long as the server, so
// every test signs in under a name of its own.

const { lineIds, count, seed } = harness('italian-game');
const OVERVIEW = '/openings/italian-game';
const VISIT_KEY = 'rookie-moves:visit:v1';

const learnedCount = (page: Page, n: number) =>
	expect(page.getByText(`${n} of ${count} lines learned.`)).toBeVisible();
const signedOut = (page: Page) =>
	expect(page.getByText(/You are not signed in, so your progress lasts only until/)).toBeVisible();
const saved = (page: Page) =>
	expect(page.getByText('Your progress is saved to your account.')).toBeVisible();

let names = 0;
const uniqueName = () => `Tester ${Date.now()} ${++names}`;

/** Marks one line learned in this tab, the way Learn does, without playing it through. */
async function learnInTab(page: Page, line: string) {
	await page.evaluate(
		([key, line]) => {
			const visit = JSON.parse(sessionStorage.getItem(key) ?? '[]') as unknown[];
			visit.push({
				id: `e2e-${Math.random().toString(16).slice(2, 14)}`,
				at: Date.now(),
				kind: 'learned',
				opening: 'italian-game',
				line
			});
			sessionStorage.setItem(key, JSON.stringify(visit));
		},
		[VISIT_KEY, line]
	);
	await page.reload();
}

/** Opens the account menu and goes to the account page. */
async function openAccount(page: Page, name: string) {
	await page.getByRole('button', { name: `Account: ${name}` }).click();
	await page.getByRole('link', { name: 'Your account' }).click();
	await expect(page).toHaveURL('/account');
}

test('signed out, progress lasts for the tab and no longer', async ({ page, context }) => {
	await page.goto(OVERVIEW);
	await signedOut(page);
	await learnedCount(page, 0);

	await learnInTab(page, lineIds[0]);
	await learnedCount(page, 1);
	await page.reload();
	await learnedCount(page, 1);

	// Another tab is another visit.
	const other = await context.newPage();
	await other.goto(OVERVIEW);
	await learnedCount(other, 0);
});

test('signing in keeps the visit, and the account shows it on another device', async ({
	page,
	browser
}) => {
	const name = uniqueName();
	await page.goto(OVERVIEW);
	await learnInTab(page, lineIds[0]);
	await learnedCount(page, 1);

	await testSignIn(page, name);
	// Back on the page where signing in began, with the visit's progress.
	await expect(page).toHaveURL(OVERVIEW);
	await saved(page);
	await learnedCount(page, 1);
	await expect.poll(() => page.evaluate((k) => sessionStorage.getItem(k), VISIT_KEY)).toBeNull();

	// Progress made while signed in goes to the account as well.
	await learnInTab(page, lineIds[1]);
	await learnedCount(page, 2);
	await expect.poll(() => page.evaluate((k) => sessionStorage.getItem(k), VISIT_KEY)).toBeNull();

	const laptop = await browser.newContext();
	const second = await laptop.newPage();
	await second.goto(OVERVIEW);
	await learnedCount(second, 0);
	await testSignIn(second, name);
	await learnedCount(second, 2);

	// Signing out leaves nothing behind in the browser.
	await second.getByRole('button', { name: `Account: ${name}` }).click();
	await expect(
		second.getByText('Progress is saved to your account', { exact: true })
	).toBeVisible();
	await second.getByRole('button', { name: 'Sign out' }).click();
	await signedOut(second);
	await second.goto(OVERVIEW);
	await learnedCount(second, 0);
	await laptop.close();
});

test('progress the prototype kept in the browser moves into the account', async ({
	page,
	browser
}) => {
	const name = uniqueName();
	await seed(page, lineIds.slice(0, 3));
	await page.goto(OVERVIEW);
	await learnedCount(page, 3);

	await testSignIn(page, name);
	await learnedCount(page, 3);
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('rookie-moves:progress:v1')))
		.toBeNull();

	const laptop = await browser.newContext();
	const second = await laptop.newPage();
	await second.goto(OVERVIEW);
	await testSignIn(second, name);
	await learnedCount(second, 3);
	await laptop.close();
});

test('deleting the account removes its progress', async ({ page }) => {
	const name = uniqueName();
	await page.goto(OVERVIEW);
	await testSignIn(page, name);
	await learnInTab(page, lineIds[0]);
	await learnedCount(page, 1);
	await expect.poll(() => page.evaluate((k) => sessionStorage.getItem(k), VISIT_KEY)).toBeNull();

	await openAccount(page, name);
	// Nothing happens until the box is ticked.
	await page.getByRole('button', { name: 'Delete my account' }).click();
	await expect(page).toHaveURL('/account');
	await page.getByLabel('Yes, delete my account and all my progress.').check();
	await page.getByRole('button', { name: 'Delete my account' }).click();
	await signedOut(page);

	// The same name makes a new, empty account.
	await page.goto(OVERVIEW);
	await testSignIn(page, name);
	await learnedCount(page, 0);
});

test('progress not saved yet stays with its account, not the next one in the tab', async ({
	page
}) => {
	const first = uniqueName();
	await page.goto(OVERVIEW);
	await testSignIn(page, first);
	// Saving fails, so the line waits in the tab.
	await page.route('**/api/progress', (route) =>
		route.request().method() === 'POST' ? route.fulfill({ status: 503 }) : route.continue()
	);
	await learnInTab(page, lineIds[0]);
	await learnedCount(page, 1);
	await expect(page.getByText(/Your latest progress is not saved yet\. It is kept/)).toBeVisible();

	// Signed out, the tab does not show it as this visit's.
	await page.getByRole('button', { name: `Account: ${first}` }).click();
	await page.getByRole('button', { name: 'Sign out' }).click();
	await signedOut(page);
	await page.goto(OVERVIEW);
	await learnedCount(page, 0);

	// Nor does the next account signed in here get it.
	await page.unroute('**/api/progress');
	const second = uniqueName();
	await testSignIn(page, second);
	await saved(page);
	await learnedCount(page, 0);

	// Its own account gets it when it signs in here again.
	await page.getByRole('button', { name: `Account: ${second}` }).click();
	await page.getByRole('button', { name: 'Sign out' }).click();
	await signedOut(page);
	await page.goto(OVERVIEW);
	await testSignIn(page, first);
	await saved(page);
	await learnedCount(page, 1);
});

test('the privacy page says what is kept', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: 'Privacy' }).click();
	await expect(
		page.getByRole('heading', { name: 'What Rookie Moves keeps about you' })
	).toBeVisible();
	await expect(
		page.getByText(/your Google account's id, your email address and your name/)
	).toBeVisible();
});

test('a learner can choose a username, and only one account can have it', async ({
	page,
	browser
}) => {
	const name = uniqueName();
	const username = `rook${Date.now() % 1_000_000_000}`;
	await page.goto('/');
	await testSignIn(page, name);
	await openAccount(page, name);

	const field = page.getByLabel('Username', { exact: true });
	await field.fill('no');
	await page.getByRole('button', { name: 'Save username' }).click();
	await expect(page.getByText(/^Use 3 to 20 letters/)).toBeVisible();

	await field.fill(username);
	await page.getByRole('button', { name: 'Save username' }).click();
	await expect(page.getByText(`Your username is now ${username}.`)).toBeVisible();
	// The header calls them by it at once.
	await expect(page.getByRole('button', { name: `Account: ${username}` })).toBeVisible();

	const other = await browser.newContext();
	const second = await other.newPage();
	await second.goto('/');
	const otherName = uniqueName();
	await testSignIn(second, otherName);
	await openAccount(second, otherName);
	await second.getByLabel('Username', { exact: true }).fill(username.toUpperCase());
	await second.getByRole('button', { name: 'Save username' }).click();
	await expect(second.getByText('That username is taken. Try another.')).toBeVisible();
	await other.close();
});

test('starting over deletes the progress and keeps the account', async ({ page, browser }) => {
	const name = uniqueName();
	await page.goto(OVERVIEW);
	await testSignIn(page, name);
	await learnInTab(page, lineIds[0]);
	await learnedCount(page, 1);
	await expect.poll(() => page.evaluate((k) => sessionStorage.getItem(k), VISIT_KEY)).toBeNull();

	await openAccount(page, name);
	const button = page.getByRole('button', { name: 'Delete all my progress' });
	await expect(button).toBeDisabled();
	await page.getByLabel('Yes, delete all my progress.').check();
	await button.click();
	await expect(page.getByText('Your progress is deleted. You start fresh.')).toBeVisible();

	// Still signed in, with nothing learned, here and on another device.
	await page.goto(OVERVIEW);
	await saved(page);
	await learnedCount(page, 0);
	const laptop = await browser.newContext();
	const second = await laptop.newPage();
	await second.goto(OVERVIEW);
	await testSignIn(second, name);
	await learnedCount(second, 0);
	await laptop.close();
});
