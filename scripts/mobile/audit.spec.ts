import { appendFileSync } from 'node:fs';
import { test, expect, login, loginStaff, account, audit, settled, type Audit } from './fixtures';

const screens: [string, string, string][] = [
	['draft', '/profile', 'wizard'],
	['solo', '/dashboard', 'dashboard'],
	['solo', '/teams', 'teams, no team'],
	['solo', '/profile', 'profile editor'],
	['solo', '/data-missions', 'missions and VR'],
	['solo', '/qr', 'qr'],
	['picker', '/teams', 'challenge pick'],
	['signer', '/teams', 'pitch sign-up']
];
const staffScreens = ['/admin/missions', '/admin/missions/scan', '/admin/tickets', '/admin/tickets/pitch', '/admin/tickets/pitch/scan', '/admin/tickets/log', '/admin/tickets/scores'];

function check(a: Audit) {
	expect(a.overflow.doc, a.overflow.offenders.join('\n')).toBeLessThanOrEqual(a.overflow.win);
	expect(a.tiny, 'tap targets under 44px').toEqual([]);
	expect(a.smallInputs, 'fields under 16px zoom the page on iOS').toEqual([]);
}

const report = (project: string, screen: string, a: object) => {
	if (process.env.AUDIT_OUT) appendFileSync(process.env.AUDIT_OUT, JSON.stringify({ project, screen, ...a }) + '\n');
};

for (const [role, path, label] of screens) {
	test(`audit: ${label}`, async ({ page }, info) => {
		await login(page, account(role, info.project.name));
		await page.goto(path);
		await settled(page);
		const a = await audit(page);
		report(info.project.name, label, a);
		check(a);
	});
}
for (const path of staffScreens) {
	test(`audit staff: ${path}`, async ({ page }, info) => {
		await loginStaff(page);
		await page.goto(path);
		await page.locator('main, h1').first().waitFor();
		await page.waitForTimeout(1200);
		const a = await audit(page);
		report(info.project.name, path, a);
		check(a);
	});
}

test('audit: login, signed out', async ({ page }) => {
	await page.goto('/login');
	await page.locator('main, h1').first().waitFor();
	check(await audit(page));
});

test('landing does not scroll sideways', async ({ page }) => {
	await page.goto('/');
	await page.locator('h1').first().waitFor();
	await page.waitForTimeout(500);
	const { overflow } = await audit(page);
	expect(overflow.doc, overflow.offenders.join('\n')).toBeLessThanOrEqual(overflow.win);
});
