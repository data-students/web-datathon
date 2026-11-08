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
	label: 'dashboard' | 'profile' | 'team' | 'qr';
	requires: AccessTier;
	group: NavGroup;
	icon: 'home' | 'user' | 'users' | 'qr';
	/** Shown in the compact top bar as well as the sidebar. */
	topBar?: boolean;
}

export const participantNav: readonly NavItem[] = [
	{
		href: '/dashboard',
		label: 'dashboard',
		requires: 'user',
		group: 'profile',
		icon: 'home',
		topBar: true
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
		// Teams form alongside the application, so the screen is open from the
		// first sign-in; the registration form carries the same panel as a step.
		requires: 'user',
		group: 'account',
		icon: 'users',
		topBar: true
	},
	{ href: '/qr', label: 'qr', requires: 'verified', group: 'account', icon: 'qr', topBar: true }
];

/** What the visitor's own record says about which tiers they have reached. */
export interface NavAudience {
	isVerified: boolean;
}

/**
 * Whether this visitor should be offered this route.
 *
 * The top bar, the mobile sheet and the sidebar each used to inline their own
 * copy of this test, which is three places for one rule to drift.
 */
export function canSee(item: NavItem, who: NavAudience): boolean {
	return item.requires === 'verified' ? who.isVerified : true;
}

/** Staff routes. These are English-only: staff are the people who built it. */
export const adminNav = [
	{ href: '/admin/dashboard', label: 'Overview' },
	{ href: '/admin/review', label: 'Applications' },
	{ href: '/admin/people', label: 'People' },
	{ href: '/admin/attendance', label: 'Scan attendance' }
] as const;
