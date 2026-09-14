import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// There are no server routes: every page talks to PocketBase from the
		// browser, so the build is files. The public pages are prerendered (see
		// routes/(public)/+layout.ts) and everything else boots from the fallback,
		// named 404.html because that is the file every static host serves for an
		// unknown path without further configuration.
		adapter: adapter({ fallback: '404.html' })
	}
};

export default config;
