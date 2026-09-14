/**
 * What the site tells crawlers, derived from the route config rather than
 * listed a second time.
 *
 * Both files are prerendered from `routes/(public)`, so the host they name is
 * the deployment's own `PUBLIC_APP_URL` instead of a domain typed into a static
 * file.
 */

import { env } from '$env/dynamic/public';
import { participantNav } from '$lib/config/navigation';
import { POLICY_ROUTES } from '$lib/policies';

function siteUrl(): string {
	const url = env.PUBLIC_APP_URL;
	if (!url) {
		throw new Error(
			'PUBLIC_APP_URL is not set — robots.txt and the sitemap need the public address'
		);
	}
	return url.replace(/\/+$/, '');
}

/** Everything a visitor can read without an account. */
const PUBLIC_ROUTES = ['/', ...Object.values(POLICY_ROUTES)];

/**
 * Everything behind a sign-in. Disallow rules match by prefix, so `/admin` also
 * covers `/admin-login`; the dashboard is the one portal screen not in the nav.
 */
const PRIVATE_ROUTES = [
	'/login',
	'/admin',
	'/dashboard',
	...participantNav.map((item) => item.href)
];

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
