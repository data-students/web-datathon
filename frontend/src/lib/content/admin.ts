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
		/* Decided, not sent. The applicant cannot tell these from PENDING. */
		ACCEPTED: 'Accepted · unsent',
		DECLINED: 'Declined · unsent',
		VERIFIED: 'Verified',
		REJECTED: 'Turned down'
	},

	/* The dashboard reads the event, not the people: every figure is a way in. */
	overview: {
		title: 'Overview',
		waiting: 'Waiting on us',
		pool: 'Decided, unsent',
		verified: 'Verified',
		drafts: 'Started, not sent',
		teams: 'Teams',
		next: 'Next in the queue',
		seeAll: 'See all {n}'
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
		prev: 'Previous',
		next: 'Next',
		decide: 'Decision',
		/* The opposite of the old "this is final" warning, and the reason the
		   screen has no confirmation step left. */
		reversible: 'Nothing is sent yet. Change any decision until you send the batch.',
		decisions: {
			ACCEPTED: 'Accept',
			DECLINED: 'Decline'
		},
		decisionHints: {
			ACCEPTED: 'Goes to the pool. They hear when you send the batch.',
			DECLINED: 'Goes to the pool. They hear when you send the batch.'
		},
		shortcuts: 'Keys: A accept · D decline · ← → move through the queue'
	},

	/* The pool: decisions made and not yet sent, shared by every reviewer. */
	pool: {
		title: 'Ready to send',
		body: 'Decisions made and not sent. Everyone hears on the day you send them, and until then any of these can be changed.',
		empty: 'No decisions waiting.',
		emptyBody: 'Applications you accept or decline in the queue collect here.',
		accepted: 'Accepted',
		declined: 'Declined',
		requeue: 'Back to the queue',
		flipToAccepted: 'Move to accepted',
		flipToDeclined: 'Move to declined',
		send: 'Send {n} decisions',
		sendOne: 'Send 1 decision',
		sending: 'Sending',
		confirm:
			'Send {accepted} acceptances and {declined} refusals? Everyone in the pool is emailed now, and that cannot be undone.',
		sent: 'Sent: {verified} accepted, {rejected} turned down.',
		partial: '{failed} could not be sent and are still in the pool.',
		failed: 'Could not send the batch.'
	},

	register: {
		title: 'Register',
		tabs: { people: 'People', teams: 'Teams' },
		all: 'All',
		review: 'Review',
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
		fallbackMissing: '-'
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
