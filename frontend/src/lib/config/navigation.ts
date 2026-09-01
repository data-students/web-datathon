/**
 * Single source of truth for the app's navigable routes.
 *
 * Adding a page means adding one entry here — the top bar, the portal sidebar,
 * the mobile menu and the admin nav all read from this list, so they cannot
 * drift apart.
 *
 * `label` is a key into `t.portal.nav`, not a string: every one of these is read
 * by a participant and so exists in both languages.
 */

/** Mirrors the route groups in src/routes: (app), (app)/(verified) and admin. */
export type AccessTier = 'user' | 'verified' | 'admin';

/** The comps group the sidebar under three headings, plus the language picker. */
export type NavGroup = 'profile' | 'account' | 'settings';

export interface NavItem {
	href: string;
	/** Key in `t.portal.nav`. */
	label: 'profile' | 'team' | 'challenges' | 'qr' | 'verification';
	requires: AccessTier;
	group: NavGroup;
	icon: 'user' | 'users' | 'shuffle' | 'qr' | 'shield-check';
	/** Shown in the compact top bar as well as the sidebar. */
	topBar?: boolean;
}

export const participantNav: readonly NavItem[] = [
	{
		href: '/verification',
		label: 'verification',
		requires: 'user',
		group: 'profile',
		icon: 'shield-check'
	},
	{
		href: '/profile',
		label: 'profile',
		requires: 'user',
		group: 'account',
		icon: 'user',
		topBar: true
	},
	{
		href: '/teams',
		label: 'team',
		requires: 'verified',
		group: 'account',
		icon: 'users',
		topBar: true
	},
	{
		href: '/challenges',
		label: 'challenges',
		requires: 'verified',
		group: 'account',
		icon: 'shuffle',
		topBar: true
	},
	{ href: '/qr', label: 'qr', requires: 'verified', group: 'account', icon: 'qr', topBar: true }
];

/** Staff routes. These are English-only: staff are the people who built it. */
export const adminNav = [
	{ href: '/admin/dashboard', label: 'Dashboard' },
	{ href: '/admin/review', label: 'Review applications' },
	{ href: '/admin/attendance', label: 'Scan attendance' }
] as const;
