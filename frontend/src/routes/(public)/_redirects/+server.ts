import { redirectsFile } from '$lib/seo';

// Written into the build as a file named `_redirects`, which Cloudflare Pages
// reads as its rewrite rules. Other static hosts ignore it.
export const prerender = true;

export const GET = () =>
	new Response(redirectsFile(), { headers: { 'content-type': 'text/plain' } });
