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

import { DATA_MISSIONS_PATH, MISSIONS_ENABLED, PITCH_ENABLED, VR_ENABLED } from '$lib/config/site';

/** Mirrors the route groups in src/routes: (app), (app)/(verified) and admin. */
export type AccessTier = 'user' | 'verified' | 'admin';

/** The comps group the sidebar under three headings, plus the language picker. */
export type NavGroup = 'profile' | 'account' | 'settings';

export interface NavItem {
	href: string;
	/** Key in `t.portal.nav`. */
	label: 'dashboard' | 'profile' | 'team' | 'qr' | 'missions' | 'vr';
	requires: AccessTier;
	group: NavGroup;
	icon: 'home' | 'user' | 'users' | 'qr' | 'map' | 'clock';
	/** Shown in the compact top bar as well as the sidebar. */
	topBar?: boolean;
	/**
	 * Shown with a lock, rather than hidden, to somebody who has not reached
	 * `requires`. For a page whose existence is itself the reason to finish
	 * registering: hiding it would leave people unaware there is anything to
	 * unlock. The page itself still refuses them.
	 */
	showLocked?: boolean;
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
	{ href: '/qr', label: 'qr', requires: 'verified', group: 'account', icon: 'qr', topBar: true },
	// Only on a deployment that has switched the game on.
	...(MISSIONS_ENABLED
		? [
				{
					href: DATA_MISSIONS_PATH,
					label: 'missions',
					requires: 'verified',
					group: 'account',
					icon: 'map',
					topBar: true,
					showLocked: true
				} satisfies NavItem
			]
		: []),
	// The VR turn has its own page only without the game: with it, the turn
	// lives in the `vr` mission, so there is one way in.
	...(VR_ENABLED && !MISSIONS_ENABLED
		? [
				{
					href: '/vr',
					label: 'vr',
					requires: 'verified',
					group: 'account',
					icon: 'clock',
					topBar: true
				} satisfies NavItem
			]
		: [])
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
	return item.requires === 'verified' ? who.isVerified || !!item.showLocked : true;
}

/** Listed, but not yet open to this visitor: drawn with a lock. */
export function isLocked(item: NavItem, who: NavAudience): boolean {
	return item.requires === 'verified' && !who.isVerified;
}

/**
 * Staff routes. These are English-only: staff are the people who built it.
 *
 * A volunteer account only ever sees the two routes the backend lets it call
 * (`confirmAttendance`, `scanMission`); the rest would be a dead link at best
 * and, at worst, imply they can see the 735 participants' data.
 */
export function adminNav(isVolunteer: boolean) {
	if (isVolunteer) {
		// The door is admin-only (Lucía, 2026-11-14): volunteers run Data
		// Missions and Meals instead, so it never shows here.
		return [
			...(MISSIONS_ENABLED ? [{ href: '/admin/missions', label: 'Data Missions' } as const] : []),
			{ href: '/admin/meals', label: 'Meals' } as const
		] as const;
	}

	return [
		{ href: '/admin/dashboard', label: 'Overview' },
		{ href: '/admin/review', label: 'Applications' },
		{ href: '/admin/people', label: 'People' },
		{ href: '/admin/attendance', label: 'Scan attendance' },
		...(MISSIONS_ENABLED ? [{ href: '/admin/missions', label: 'Data Missions' } as const] : []),
		{ href: '/admin/meals', label: 'Meals' } as const,
		...(VR_ENABLED || PITCH_ENABLED
			? [
					{
						href: VR_ENABLED ? '/admin/tickets' : '/admin/tickets/pitch',
						label: 'Turns'
					} as const
				]
			: [])
	] as const;
}
