import { expect, test } from '@playwright/test';
import { harness, heading, testSignIn } from './harness.ts';

const { seed, lineIds } = harness('italian-game');

let names = 0;
const uniqueName = () => `Home tester ${Date.now()} ${++names}`;

test('a first visit lands on the welcome page, which starts the first lesson', async ({ page }) => {
	await page.goto('/');
	await expect(heading(page, 'Learn chess openings by understanding them.')).toBeVisible();
	for (const name of ['Know why', 'Real opponents', 'Drill until it sticks', 'Then prove it']) {
		await expect(heading(page, name)).toBeVisible();
	}
	await expect(page.getByRole('img', { name: /^Example: after 3\. Bc4/ })).toBeVisible();
	await page.getByRole('link', { name: 'Start your first lesson' }).click();
	await expect(page).toHaveURL(`/openings/italian-game/${lineIds[0]}`);
});

test('signed out with a line learned, Home continues it and says nothing is saved', async ({
	page
}) => {
	await seed(page, lineIds.slice(0, 1));
	await page.goto('/');
	const notice = page.getByRole('region', { name: 'Progress is not being saved' });
	await expect(notice).toContainText('Not signed in.');
	await expect(heading(page, /, ready to drill$/)).toBeVisible();
	await expect(
		page.getByText('Italian Game · Easy shows the idea behind each move.')
	).toBeVisible();
	await expect(page.getByText('1 line learned', { exact: true })).toBeVisible();
	await expect(page.getByText('In the Italian Game.')).toBeVisible();
	await expect(heading(page, 'Started this visit')).toBeVisible();
	await expect(heading(page, /^New line: /)).toBeVisible();

	// Put away, the notice stays away for the visit.
	await notice.getByRole('button', { name: 'Dismiss' }).click();
	await expect(notice).toHaveCount(0);
	await page.reload();
	await expect(heading(page, /, ready to drill$/)).toBeVisible();
	await expect(notice).toHaveCount(0);

	await page.getByRole('link', { name: 'Continue', exact: true }).click();
	await expect(page).toHaveURL(`/openings/italian-game/${lineIds[0]}`);
});

test('signed in with nothing started, Home offers a first opening', async ({ page }) => {
	await page.goto('/');
	await testSignIn(page, uniqueName());
	await expect(heading(page, 'Pick your first opening')).toBeVisible();
	await expect(page.getByRole('link', { name: /Start the first line/ })).toHaveCount(3);
	await expect(page.getByText('Recommended first · White')).toBeVisible();
	await expect(page.getByText('Nothing here yet.')).toBeVisible();
});

test('signed in with a line drilled, Home moves it up a level and shows the streak', async ({
	page
}) => {
	await seed(page, lineIds.slice(0, 1), { drilled: lineIds.slice(0, 1) });
	await page.goto('/');
	await testSignIn(page, uniqueName());
	await expect(heading(page, /, now on Medium$/)).toBeVisible();
	await expect(page.getByText(/^Easy done · Medium next$/)).toBeVisible();
	await expect(heading(page, 'Your repertoire')).toBeVisible();
	await expect(heading(page, /-day streak$|^No streak yet$/)).toBeVisible();
	await expect(
		page.getByRole('img', { name: /^Practiced on \d of the last 7 days$/ })
	).toBeVisible();
	await expect(page.getByRole('region', { name: 'Progress is not being saved' })).toHaveCount(0);
});

test('signed in, Home does not pretend nothing is started when progress fails to load', async ({
	page
}) => {
	await page.goto('/');
	await testSignIn(page, uniqueName());
	await expect(heading(page, 'Pick your first opening')).toBeVisible();

	await page.route('**/api/progress', (route) => route.fulfill({ status: 500 }));
	await page.reload();
	await expect(heading(page, 'Your progress didn’t load')).toBeVisible();
	await expect(heading(page, 'Pick your first opening')).toHaveCount(0);
});

test('signed in, Home still says progress did not load after something new is saved', async ({
	page
}) => {
	await page.goto('/');
	await testSignIn(page, uniqueName());
	// Reading the account's progress fails, and saving to it still works.
	await page.route('**/api/progress', (route) =>
		route.request().method() === 'GET' ? route.fulfill({ status: 500 }) : route.continue()
	);
	// A line learned in this tab, sent to the account as the page loads.
	await page.evaluate((line) => {
		const event = {
			id: 'e2e-not-loaded',
			at: Date.now(),
			kind: 'learned',
			opening: 'italian-game',
			line
		};
		sessionStorage.setItem('rookie-moves:visit:v1', JSON.stringify([event]));
	}, lineIds[0]);
	const posted = page.waitForResponse(
		(r) => r.url().endsWith('/api/progress') && r.request().method() === 'POST'
	);
	await page.reload();
	expect((await posted).ok()).toBe(true);

	await expect(page.getByRole('region', { name: 'Progress did not load' })).toBeVisible();
	await expect(page.getByText('Your progress is saved to your account.')).toHaveCount(0);
});
