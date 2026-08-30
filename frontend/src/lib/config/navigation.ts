/**
 * Single source of truth for the app's navigable routes.
 *
 * Adding a page means adding one entry here — the nav, and any future
 * breadcrumb or command palette, all read from this list.
 */

/** Mirrors the route groups in src/routes: (app), (app)/(verified) and admin. */
export type AccessTier = 'user' | 'verified' | 'admin';

export interface NavItem {
	href: string;
	label: string;
	requires: AccessTier;
}

export const navigation: readonly NavItem[] = [
	{ href: '/dashboard', label: 'Dashboard', requires: 'user' },
	{ href: '/profile', label: 'Profile', requires: 'user' },
	{ href: '/teams', label: 'Team', requires: 'verified' },
	{ href: '/challenges', label: 'Challenges', requires: 'verified' },
	{ href: '/qr', label: 'My QR', requires: 'verified' },
	{ href: '/admin/dashboard', label: 'Dashboard', requires: 'admin' },
	{ href: '/admin/review', label: 'Review applications', requires: 'admin' },
	{ href: '/admin/attendance', label: 'Scan attendance', requires: 'admin' }
];
