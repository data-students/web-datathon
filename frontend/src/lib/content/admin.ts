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
		countdown: (days: number) =>
			days > 1
				? `${days} days to the event`
				: days === 1
					? 'The event is tomorrow'
					: days === 0
						? 'The event starts today'
						: 'The event has started',

		applications: 'Applications',
		/** `{submitted}` of `{total}` accounts have sent their form. */
		submittedOf: '{submitted} submitted of {total} signed up',
		funnelLabel: 'Every account by where its application stands',
		share: '{n} · {pct}%',

		pace: 'Submissions per day',
		paceSummary: '{n} in the last {days} days',
		paceNone: 'None in the last {days} days',
		today: 'Today',
		onDay: (day: string, n: number) => `${day}: ${n} ${n === 1 ? 'submission' : 'submissions'}`,

		yours: 'Your part',
		/** Follows the number, which the screen sets large above it. */
		waitingAfter: (n: number) =>
			n === 1 ? 'application is waiting on your vote.' : 'applications are waiting on your vote.',
		upToDate: 'You have voted on everything unsent.',
		upToDateBody: 'New applications land in your queue as they are sent.',
		progress: 'You have voted on {voted} of {unsent}',
		oldest: 'Oldest waiting since {day}',
		untouched: (n: number) =>
			n === 1 ? '1 application nobody has voted on' : `${n} applications nobody has voted on`,
		ready: (n: number) => (n === 1 ? '1 decision ready to send' : `${n} decisions ready to send`),
		review: 'Continue reviewing',
		openPool: 'Open the pool',

		who: 'Who is applying',
		whoBody: 'Everyone who has sent the form.',
		universities: 'Where they study',
		others: (n: number) => (n === 1 ? '1 more place' : `${n} more places`),
		levels: 'Level',
		years: 'Year',
		yearLabel: (year: string) => `Year ${year}`,
		nobodyYet: 'Nothing to show until somebody sends the form.',

		teams: 'Teams',
		needTeam: (n: number) =>
			n === 1
				? '1 verified participant still needs a team'
				: `${n} verified participants still need a team`,
		solo: (n: number) => (n === 1 ? '1 entering alone' : `${n} entering alone`),
		seats: (taken: number, total: number) => `${taken} of ${total} places`,
		leader: 'leader',
		columns: { name: 'Team', members: 'Members', code: 'Code' }
	},

	queue: {
		title: 'Review queue',
		/** `{n}` waiting, `{total}` submitted in all. */
		position: 'Application {n} of {total}',
		empty: 'You have voted on everyone.',
		emptyBody:
			'An application stays in your queue until you vote on it, even if somebody else already has. New ones appear here as participants send them in.',
		refresh: 'Check again',
		loading: 'Loading the queue',
		failed: 'Could not load the queue.',
		decisionFailed: 'Could not save your vote.',
		retry: 'Try again',
		prev: 'Previous',
		next: 'Next',
		decide: 'Your vote',
		/* Who the application came with. Teams form before anybody is verified,
		   so a group can be taken together. */
		team: 'Team',
		noTeam: 'Not in a team',
		solo: 'Entering without a team',
		teammateInQueue: 'Waiting on your vote — open',
		/* Other reviewers' votes, shown before yours is cast. */
		sofar: 'Votes so far',
		/* The opposite of the old "this is final" warning, and the reason the
		   screen has no confirmation step left. */
		reversible: 'Nothing is sent yet. You can change your vote until the batch goes out.',
		votes: {
			FOR: 'Vote for',
			AGAINST: 'Vote against'
		},
		voteHints: {
			FOR: 'One vote for is enough to put them in the accepted pool.',
			AGAINST: 'They are declined only if nobody votes for them.'
		},
		shortcuts: 'Keys: A for · D against · ← → move through the queue'
	},

	/* The pool: where the votes put people, shared by every reviewer. */
	pool: {
		title: 'Ready to send',
		body: 'Where the votes put them: one vote for is an acceptance. Everyone hears on the day you send the batch, and until then any vote can change.',
		empty: 'No votes cast yet.',
		emptyBody: 'Applications land here as soon as somebody votes on them.',
		accepted: 'Accepted',
		declined: 'Declined',
		/* One side of the pool with nobody on it, while the other side has people. */
		groupEmpty: 'Nobody here yet.',
		yourVote: 'Your vote',
		/** The pressed vote button, read aloud: pressing it again takes it back. */
		retract: 'Take back your vote',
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
		counts: 'Showing {shown} of {total}',
		sortBy: 'Sort by {column}',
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
			degree: 'Degree',
			submitted: 'Submitted',
			year: 'Year',
			team: 'Team',
			votes: 'Votes'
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

	/* The fold at the foot of every staff list longer than LIST_PREVIEW. */
	list: {
		more: (n: number) => `Show ${n} more`,
		less: 'Show less'
	},

	applicant: {
		openCV: 'Open CV',
		noName: 'No name given',
		submitted: 'Submitted',
		notSubmitted: 'Not submitted',
		fallbackMissing: '-'
	},

	/* A vote count, spoken. The screen draws it as two marked numbers. */
	tally: {
		label: '{for} for, {against} against',
		none: 'No votes yet'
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
