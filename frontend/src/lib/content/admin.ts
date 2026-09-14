/**
 * Staff copy, in one place.
 *
 * The staff surfaces are English-only for now — `navigation.ts` says so — but
 * that is a schedule, not a decision, and `PRODUCT.md` has them becoming
 * bilingual in a later pass. Hardening English into the markup would make that
 * pass a rewrite of three screens instead of a swap of one import, so the
 * strings live here, shaped exactly like a dictionary section, and the day they
 * move into `ca.ts` / `en.ts` nothing above this file changes.
 *
 * Anything a participant can read stays in `$lib/i18n`. This is only the tool.
 */

export const admin = {
	nav: {
		label: 'Staff',
		signOut: 'Sign out'
	},

	status: {
		DRAFT: 'Draft',
		PENDING: 'Waiting',
		VERIFIED: 'Verified',
		REJECTED: 'Turned down'
	},

	queue: {
		title: 'Review queue',
		/** `{n}` waiting, `{total}` submitted in all. */
		position: 'Application {n} of {total}',
		empty: 'The queue is clear.',
		emptyBody:
			'Every submitted application has been decided. New ones appear here as participants send them in.',
		refresh: 'Check again',
		loading: 'Loading the queue',
		failed: 'Could not load the queue.',
		decisionFailed: 'Could not save the decision.',
		retry: 'Try again',
		skip: 'Skip for now',
		skipHint: 'Leaves it in the queue and moves on.',
		decide: 'Decision',
		final: 'Approving or turning down is final — the applicant cannot be reviewed twice.',
		confirmVerified: 'Approve this application?',
		confirmRejected: 'Turn this application down?',
		confirmYes: 'Yes, save it',
		confirmNo: 'Cancel',
		decisions: {
			VERIFIED: 'Approve',
			REJECTED: 'Turn down',
			DRAFT: 'Send back for changes'
		},
		decisionHints: {
			VERIFIED: 'They can form a team and check in at the door.',
			REJECTED: 'Final. They keep their account but cannot take part.',
			DRAFT: 'Reopens their form so they can fix it and resubmit.'
		},
		shortcuts: 'Keys: A approve · T turn down · S send back · → skip'
	},

	register: {
		title: 'Register',
		tabs: { people: 'People', teams: 'Teams' },
		search: 'Search name or email',
		searchLabel: 'Search applicants',
		university: 'University',
		allUniversities: 'Every university',
		counts: 'Showing {shown} of {total}',
		empty: 'Nobody matches those filters.',
		emptyBody: 'Clear the search or pick a different status.',
		clear: 'Clear filters',
		loading: 'Loading the register',
		failed: 'Could not load the register.',
		columns: {
			name: 'Name',
			email: 'Email',
			status: 'Status',
			university: 'University',
			degree: 'Degree'
		},
		noProfile: 'No application yet.',
		selectHint: 'Pick somebody to see their application.',
		close: 'Close',
		teams: {
			empty: 'No teams yet.',
			emptyBody: 'Teams appear here as verified participants create or join them.',
			code: 'Join code',
			leader: 'Leader',
			members: 'Members',
			none: 'nobody yet',
			delete: 'Delete team',
			confirmDelete: 'Delete "{name}"? Its members go back to having no team.',
			deleteFailed: 'Could not delete the team.'
		}
	},

	applicant: {
		openCV: 'Open CV',
		noName: 'No name given',
		submitted: 'Submitted',
		fallbackMissing: '—'
	},

	door: {
		title: 'Door',
		aim: 'Point the camera at a participant’s QR.',
		confirmed: 'Come in',
		already: 'Already scanned',
		alreadyAt: 'Checked in at {time}',
		invalid: 'Not a valid code',
		invalidBody: 'Expired or from somewhere else. Ask them to reopen their QR.',
		expired: 'Code expired',
		offline: 'No connection',
		offlineBody: 'The check-in was not recorded. Try again.',
		cameraDenied: 'No camera access',
		cameraDeniedBody:
			'Allow the camera in the browser’s address bar, then reload. On iOS, Safari asks once per site.',
		cameraMissing: 'No camera on this device',
		cameraMissingBody: 'Open this page on a phone, or plug in a webcam.',
		starting: 'Starting the camera',
		tally: 'checked in',
		tallyOne: 'checked in',
		reset: 'Scan the next one',
		scanning: 'Ready'
	}
} as const;
