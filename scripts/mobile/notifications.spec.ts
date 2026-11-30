import { test, expect, login, account, settled } from './fixtures';

// Discord linking, push permission and notification preferences are designed in
// PLAN_AVISOS_PUSH_DISCORD.md but do not exist in the code yet. Their tests are
// listed so they cannot be forgotten; fill them in along with the feature.
test.fixme('Discord: link, test DM, retry and unlink', async () => {});
test.fixme('push: explanation first, permission only after the button', async () => {});
test.fixme('push: iOS Safari not installed shows Discord and install steps', async () => {});
test.fixme('preferences: each toggle persists after a reload', async () => {});

// What holds today, and must keep holding when push arrives: nothing asks for
// permission by itself. A refusal is very hard for a participant to undo.
test('no screen asks for notification permission on its own', async ({ page }, info) => {
	await page.addInitScript(() => {
		(window as any).__asked = 0;
		if ('Notification' in window) {
			Notification.requestPermission = () => {
				(window as any).__asked++;
				return Promise.resolve('default');
			};
		}
	});
	await login(page, account('solo', info.project.name));
	for (const path of ['/dashboard', '/data-missions', '/teams', '/qr']) {
		await page.goto(path);
		await settled(page);
		expect(await page.evaluate(() => (window as any).__asked), path).toBe(0);
	}
});
