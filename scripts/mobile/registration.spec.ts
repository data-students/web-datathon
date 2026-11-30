import { test, expect, login, account, settled } from './fixtures';

test('country list stays above a simulated keyboard', async ({ page, viewport }, info) => {
	await login(page, account('solo', info.project.name));
	await page.goto('/profile');
	await settled(page);
	const field = page.locator('#field-country');
	await field.scrollIntoViewIfNeeded();
	await field.tap();
	await field.fill('a');
	const list = page.locator('#field-country-listbox');
	await expect(list).toBeVisible();
	// A real keyboard cannot be emulated; this shrinks the visible area by as much.
	await page.setViewportSize({ width: viewport!.width, height: Math.round(viewport!.height * 0.55) });
	await page.waitForTimeout(300);
	const fits = await list.evaluate((e) => {
		const box = e.getBoundingClientRect();
		const view = window.visualViewport!;
		return { bottom: box.bottom, limit: view.offsetTop + view.height, top: box.top };
	});
	expect(fits.bottom).toBeLessThanOrEqual(fits.limit);
	expect(fits.top).toBeGreaterThanOrEqual(0);
});

test('a slow profile cannot wipe what was typed', async ({ page }, info) => {
	await login(page, account('draft', info.project.name));
	await page.route('**/api/collections/profiles/records*', async (route) => {
		await new Promise((done) => setTimeout(done, 2500));
		await route.continue();
	});
	await page.goto('/profile');
	await page.locator('h1').first().waitFor();
	// While the profile is on its way there must be nothing to type into.
	await expect(page.locator('#field-name')).toHaveCount(0);
	await expect(page.locator('#field-name')).toBeVisible({ timeout: 15_000 });
	await page.locator('#field-name').fill('Escrit després de carregar');
	await page.waitForTimeout(500);
	await expect(page.locator('#field-name')).toHaveValue('Escrit després de carregar');
});

test('the whole application can be filled and sent by touch', async ({ page }, info) => {
	await login(page, account(`flow${info.repeatEachIndex}`, info.project.name));
	await page.goto('/profile');
	await settled(page);
	const next = () => page.locator('main').getByRole('button', { name: /^(Següent|Continua|Next)/ }).tap();

	// Personal
	await page.locator('#field-name').fill('Prova Mòbil');
	await page.locator('#field-birthdate').selectOption('14');
	await page.locator('#field-birthdate-month').selectOption('03');
	await page.locator('#field-birthdate-year').selectOption('2002');
	await page.locator('#field-gender').check();
	const country = page.locator('#field-country');
	await country.tap();
	await country.fill('Esp');
	await page.locator('#field-country-listbox [role=option]').first().tap();
	await expect(country).not.toHaveValue('Esp');
	await page.locator('#field-city').fill('Barcelona');
	await next();

	// Academic: the first listed level and university.
	await expect(page.locator('#field-study_level')).toBeVisible();
	await page.locator('#field-study_level').selectOption('GRAU');
	if (await page.locator('#field-email_academic').isVisible()) await page.locator('#field-email_academic').fill('prova@estudiantat.upc.edu');
	if (await page.locator('#field-university').isVisible()) await page.locator('#field-university').selectOption({ index: 1 });
	if (await page.locator('#field-university_other').isVisible()) await page.locator('#field-university_other').fill('Escola de prova');
	await page.locator('#field-degree_raw').fill('Enginyeria de dades');
	if (await page.locator('#field-study_year').isVisible()) await page.locator('#field-study_year').selectOption({ index: 1 });
	await next();

	// Experience
	await page.locator('#field-first_hackathon').check();
	await page.locator('#field-skill_level').fill('Python i SQL');
	await page.locator('#field-motivation').fill('Vull aprendre treballant amb dades reals.');
	await next();

	// Team: optional.
	await expect(page.locator('#field-first_hackathon')).toHaveCount(0);
	await next();

	// Logistics and consent
	await page.locator('#field-shirt_size').check();
	await page.locator('#field-heard_about').selectOption({ index: 1 });
	if (await page.locator('#field-heard_about_other').isVisible()) await page.locator('#field-heard_about_other').fill('Amics');
	await page.locator('#field-privacy_accepted_at').check();
	const box = await page.locator('#field-privacy_accepted_at').locator('xpath=ancestor::label').boundingBox();
	expect(box!.height).toBeGreaterThanOrEqual(44);
	await page.locator('main').getByRole('button', { name: /(Envia|Send|llista|waitlist)/i }).last().tap();
	await page.waitForURL(/\/dashboard$/, { timeout: 20_000 }).catch(async () => {
		const missing = (await page.locator('[role=alert]').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
		throw new Error(`still on the form: ${missing}`);
	});
});
