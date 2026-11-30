import { defineConfig, devices } from '@playwright/test';
import { PROJECTS } from './devices.mjs';

export default defineConfig({
	testDir: '.',
	testMatch: '*.spec.ts',
	timeout: 60_000,
	expect: { timeout: 10_000 },
	workers: 2,
	reporter: [['list']],
	use: { baseURL: process.env.WEB_URL, trace: 'off' },
	projects: PROJECTS.map(({ name, device }) => ({
		name,
		// Every descriptor is forced to Chromium: Playwright's WebKit needs system
		// libraries this machine does not have.
		use: { ...devices[device], browserName: 'chromium' as const, defaultBrowserType: 'chromium' as const, locale: 'ca-ES' }
	}))
});
