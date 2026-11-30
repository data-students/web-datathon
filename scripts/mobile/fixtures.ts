import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const PB = process.env.PB_URL!;
const seed = () => JSON.parse(readFileSync(process.env.SEED_OUT!, 'utf8'));

export const test = base.extend<{ guard: void }>({
	guard: [
		async ({ context }, use) => {
			// A wrong URL must fail here, never reach api.datathon.cat.
			await context.route(
				(url) => url.hostname !== '127.0.0.1',
				(route) => route.abort()
			);
			await use();
		},
		{ auto: true }
	]
});
export { expect };

async function store(page: Page, token: string, record: unknown) {
	await page.addInitScript(
		([t, r]) => localStorage.setItem('pocketbase_auth', JSON.stringify({ token: t, record: r })),
		[token, record] as const
	);
}

/** Signs in through the real password route of the throwaway server. */
export async function login(page: Page, email: string) {
	const r = await page.request.post(`${PB}/api/collections/users/auth-with-password`, {
		data: { identity: email, password: 'datathon123' }
	});
	expect(r.ok(), `login ${email}`).toBeTruthy();
	const { token, record } = await r.json();
	await store(page, token, record);
}

/** Staff sign in by mailed code, so these sessions come from impersonation. */
export async function loginStaff(page: Page) {
	const { staffToken, staffRecord } = seed();
	await store(page, staffToken, staffRecord);
	// An impersonation token cannot be refreshed; the guard's refresh is answered here.
	await page.route('**/api/collections/admins/auth-refresh', (route) =>
		route.fulfill({ json: { token: staffToken, record: staffRecord } })
	);
}

export const account = (role: string, project: string) => `${role}-${project}@datathon.test`;

export interface Audit {
	overflow: { doc: number; win: number; offenders: string[] };
	tiny: { el: string; w: number; h: number }[];
	smallInputs: { el: string; size: number }[];
}

/** Measures the current screen: sideways scroll, tap targets, iOS focus zoom. */
export const audit = (page: Page): Promise<Audit> =>
	page.evaluate(() => {
		const name = (e: Element) =>
			`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
		const shown = (e: Element) => {
			const s = getComputedStyle(e);
			const r = e.getBoundingClientRect();
			return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 1 && r.height > 1;
		};
		const win = document.documentElement.clientWidth;
		const doc = document.documentElement.scrollWidth;
		const offenders = [...document.querySelectorAll('body *')]
			.filter((e) => shown(e) && e.getBoundingClientRect().right > win + 1)
			.filter((e) => !e.closest('.scroll-row, [class*="overflow-x"]'))
			.slice(0, 8)
			.map((e) => `${name(e)} right=${Math.round(e.getBoundingClientRect().right)}`);

		// A link inside a sentence is exempt, as WCAG 2.5.8 exempts it.
		const inline = (e: Element) => {
			if (getComputedStyle(e).display !== 'inline') return false;
			const parent = e.parentElement!;
			return [...parent.childNodes].some(
				(n) => n !== e && n.nodeType === Node.TEXT_NODE && n.textContent!.trim()
			);
		};
		const tiny = [
			...document.querySelectorAll(
				'a[href],button,select,textarea,summary,label,input:not([type=hidden]),[role=option],svg [role=button]'
			)
		]
			.filter(shown)
			.filter((e) => !(e instanceof HTMLButtonElement && e.disabled))
			.filter((e) => e.getAttribute('tabindex') !== '-1' || e.tagName !== 'BUTTON')
			.filter((e) => !inline(e))
			// Out of this review: the site-wide footer. The map's pins are drawn at
			// map scale and every one has a full-size button in the list below it.
			.filter((e) => !e.closest('footer, svg'))
			// A label that wraps its control is the target; the box inside is not.
			.filter((e) => !(e instanceof HTMLInputElement && e.closest('label')))
			.filter((e) => !(e.tagName === 'LABEL' && !e.querySelector('input')))
			.map((e) => ({ e, r: e.getBoundingClientRect() }))
			.filter(({ r }) => r.height < 44 || r.width < 44)
			.map(({ e, r }) => ({ el: name(e), w: Math.round(r.width), h: Math.round(r.height) }));

		const smallInputs = [...document.querySelectorAll('input,select,textarea')]
			.filter(shown)
			.filter((e) => !['checkbox', 'radio', 'file'].includes((e as HTMLInputElement).type))
			.map((e) => ({ el: name(e), size: parseFloat(getComputedStyle(e).fontSize) }))
			.filter(({ size }) => size < 16);

		return { overflow: { doc, win, offenders }, tiny, smallInputs };
	});

/** Waits until a screen has drawn and stopped saying it is loading. */
export async function settled(page: Page) {
	await page.locator('h1').first().waitFor();
	await expect(page.getByText(/^(S'està carregant|Carregant|Loading)/)).toHaveCount(0, { timeout: 15_000 });
	await page.waitForTimeout(300);
}
