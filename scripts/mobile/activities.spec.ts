import { test, expect, login, account, settled } from './fixtures';

test('menu sheet opens, holds focus and gives it back', async ({ page }, info) => {
	await login(page, account('solo', info.project.name));
	await page.goto('/dashboard');
	await settled(page);
	const menu = page.locator('nav button[aria-expanded]:visible').last();
	await menu.tap();
	const sheet = page.getByRole('dialog');
	await expect(sheet).toBeVisible();
	await expect(sheet.locator('button').first()).toBeFocused();
	expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
	await sheet.locator('button').first().tap();
	await expect(sheet).toHaveCount(0);
	await expect(menu).toBeFocused();
	expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
});

test('a mission opens by tap', async ({ page }, info) => {
	await login(page, account('solo', info.project.name));
	await page.goto('/data-missions');
	await settled(page);
	const row = page.locator('button[aria-pressed]').first();
	await row.tap();
	await expect(row).toHaveAttribute('aria-pressed', 'true');
});

test('VR: picks an hour, then can reach the QR', async ({ page }, info) => {
	await login(page, account('solo', info.project.name));
	await page.goto('/data-missions');
	await settled(page);
	// The VR row is the only one open: the game selects it by itself.
	const turn = page.locator('section[aria-labelledby="vr-turn"]');
	await expect(turn).toBeVisible();
	await turn.locator('ul button').first().tap();
	const qr = turn.getByRole('link');
	await expect(qr).toHaveAttribute('href', '/qr');
	await expect(turn.locator('summary')).toBeVisible();
	await turn.locator('summary').tap();
	await expect(turn.locator('ul button').first()).toBeVisible();
	await qr.tap();
	await expect(page).toHaveURL(/\/qr$/);
	await settled(page);
	await expect(page.locator('main img, main canvas, main svg').first()).toBeVisible();
});

test('team without challenge picks one by tap', async ({ page }, info) => {
	await login(page, account('picker', info.project.name));
	await page.goto('/teams');
	await settled(page);
	// The challenge-presentation split (2026-11-13) gave this card its own
	// `id="challenge"` section rather than an aria-labelledby one.
	const pick = page.locator('section#challenge');
	await pick.locator('ul button').first().scrollIntoViewIfNeeded();
	await pick.locator('ul button').first().tap();
	await expect(page.locator('section[aria-labelledby="pitch-signup"] dd').first()).toBeVisible();
});

test('team signs up to present', async ({ page }, info) => {
	await login(page, account('signer', info.project.name));
	await page.goto('/teams');
	await settled(page);
	const signup = page.locator('section[aria-labelledby="pitch-signup"]');
	await signup.locator('input[name="pitch-sponsor"]').first().check();
	const before = await signup.locator('p').count();
	await signup.getByRole('button').first().tap();
	await expect(signup.locator('svg').first()).toBeVisible();
	expect(await signup.locator('p').count()).toBeGreaterThanOrEqual(before);
	await expect(signup.getByRole('button')).toHaveCount(2);
});

test('turn card fits with a long room name (stubbed queue)', async ({ page }, info) => {
	await login(page, account('signer', info.project.name));
	const at = new Date(Date.now() + 600_000).toISOString();
	const turn = {
		jury: 'j1', kind: 'main', juryLabel: 'Jurat del challenge amb nom llarg', room: 'Aula Magna Vèrtex, planta segona',
		status: 'pending', ahead: 0, scheduledAt: at, estimatedAt: at, onTime: false, active: true, meScanned: false, unconfirmed: false
	};
	await page.route('**/api/tickets/pitch/me', (r) =>
		r.fulfill({ json: { serverNow: new Date().toISOString(), published: true, turn, extra: [], challenge: null, registration: null } })
	);
	await page.goto('/teams');
	await settled(page);
	const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
	expect(width[0]).toBeLessThanOrEqual(width[1]);
	await expect(page.locator('.bg-teal-300').first()).toBeVisible();
});
