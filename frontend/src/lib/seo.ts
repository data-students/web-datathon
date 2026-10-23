/**
 * What the site tells crawlers, derived from the route config rather than
 * listed a second time.
 *
 * Both files are prerendered from `routes/(public)`, so the host they name is
 * the deployment's own `PUBLIC_APP_URL` instead of a domain typed into a static
 * file.
 */

import { SITE_URL } from '$lib/config/site';
import { participantNav } from '$lib/config/navigation';
import { POLICY_ROUTES } from '$lib/policies';

function siteUrl(): string {
	if (!SITE_URL) {
		throw new Error(
			'PUBLIC_APP_URL is not set: robots.txt and the sitemap need the public address'
		);
	}
	return SITE_URL;
}

/** Everything a visitor can read without an account. */
const PUBLIC_ROUTES = ['/', ...Object.values(POLICY_ROUTES)];

/**
 * Everything behind a sign-in: the two sign-in pages, the staff area, the
 * dashboard (the one portal screen not in the nav) and the nav itself. Each is
 * also a prefix — `/admin` covers `/admin/review`, `/challenges` covers
 * `/challenges/{id}`.
 */
// A Set, because `/dashboard` is both a door of its own and a nav entry, and
// every duplicate here is a duplicate line in robots.txt and _redirects.
const PRIVATE_ROUTES = [
	...new Set([
		'/login',
		'/admin-login',
		'/admin',
		'/dashboard',
		...participantNav.map((item) => item.href)
	])
];

/**
 * The page every unprerendered route boots from — the adapter's `fallback`.
 * Static hosts drop the extension, so it is addressed as `/404`.
 */
const APP_SHELL = '/404';

export function robotsTxt(): string {
	return [
		'User-agent: *',
		...PRIVATE_ROUTES.map((path) => `Disallow: ${path}`),
		'',
		`Sitemap: ${siteUrl()}/sitemap.xml`,
		''
	].join('\n');
}

export function sitemapXml(): string {
	const base = siteUrl();
	const urls = PUBLIC_ROUTES.map((path) => `\t<url><loc>${base}${path}</loc></url>`).join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/**
 * Cloudflare Pages rules that serve the app shell, with status 200, on every
 * route behind a sign-in.
 *
 * None of those routes is prerendered, so without this the host answers them
 * from `404.html` with a 404: the app still boots, but a portal link reads as
 * broken to anything that checks the status. The rules name the portal's own
 * routes rather than `/*`, because Pages applies them before its static files —
 * a catch-all would also rewrite the prerendered pages and every asset — and so
 * that a URL that exists nowhere still answers 404.
 */
export function redirectsFile(): string {
	// Exact paths before splats: Pages matches the former without a scan.
	const patterns = [...PRIVATE_ROUTES, ...PRIVATE_ROUTES.map((path) => `${path}/*`)];
	return patterns.map((pattern) => `${pattern} ${APP_SHELL} 200`).join('\n') + '\n';
}
