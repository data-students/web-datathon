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

import { MAX_TEAM_SIZE } from '$lib/config/teams';

/* Standings as they read inside a team warning: "Jordi and Nil already verified". */
const DISCORD = {
	ACCEPTED: 'accepted',
	VERIFIED: 'already verified',
	DECLINED: 'declined',
	REJECTED: 'turned down',
	AMBIGUOUS: 'ambiguous',
	PENDING: 'not voted yet',
	WAITLIST: 'on the waitlist',
	WITHDRAWN: 'gave up their place',
	DRAFT: 'no form yet'
} as const;

export const admin = {
	nav: {
		label: 'Staff',
		signOut: 'Sign out'
	},

	status: {
		DRAFT: 'Draft',
		/* Sent after the places ran out. Out of the queue until admitted. */
		WAITLIST: 'Waitlist',
		PENDING: 'Waiting',
		/* Decided, not sent. The applicant cannot tell these from PENDING. */
		ACCEPTED: 'Accepted · unsent',
		DECLINED: 'Declined · unsent',
		/* Votes on both sides. Stays PENDING on the server, so it cannot be sent. */
		AMBIGUOUS: 'Ambiguous',
		VERIFIED: 'Verified',
		REJECTED: 'Turned down',
		/* Gave up their place. Final, and out of their team. */
		WITHDRAWN: 'Withdrew'
	},

	/* The messages that go to everybody in one status, once each. */
	announcements: {
		reminder: {
			title: 'Pre-event email',
			body: 'Where and when, how their team stands, what to bring. Goes to everyone verified.',
			counts: (sent: number, total: number) => `${sent} of ${total} with a place have it`,
			allSent: 'Everyone with a place has it. Anybody verified later can be sent the rest.'
		},
		draft: {
			title: 'Unsent forms',
			body: 'One note to whoever started the form and never sent it. Goes out once per person.',
			counts: (sent: number, total: number) => `${sent} of ${total} unsent forms have it`,
			allSent: 'Everyone with an unsent form has had it.'
		},
		send: (n: number) => (n === 1 ? 'Send to 1 person' : `Send to ${n} people`),
		confirm: (n: number) =>
			`Email ${n === 1 ? '1 person' : `${n} people`} now? Each one is emailed once; this cannot be undone.`,
		confirmSend: 'Send now',
		preview: 'Send me a test',
		previewed: (n: number, to: string) => `${n} test ${n === 1 ? 'email' : 'emails'} sent to ${to}`,
		previewFailed: 'Could not send the test.',
		failed: 'Could not start the send.',
		loadFailed: 'Could not read who has had it.'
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

		/* Who the charts describe, set by the control beside the heading. */
		who: { confirmed: 'Who is coming', applied: 'Who applied' },
		cohort: { confirmed: 'Confirmed', applied: 'All applicants' },
		cohortLabel: 'Count',
		nobody: {
			confirmed: 'Nobody has a confirmed place yet.',
			applied: 'Nothing to show until somebody sends the form.'
		},
		universities: 'Where they study',
		others: (n: number) => (n === 1 ? '1 more place' : `${n} more places`),
		studying: 'What they study',
		levels: 'Level',
		bachelorYears: "Bachelor's",
		masterYears: "Master's & others",
		otherLevels: 'Other',
		yearLabel: (year: string) => `Year ${year}`,
		gender: 'Gender',
		first: 'First hackathon',
		firstLabel: { YES: 'First one', NO: 'Been before' },
		heard: 'How they heard',
		unanswered: 'No answer',

		teams: 'Teams',
		openTeams: 'See every team',
		situation: {
			TEAM_4: 'Team of 4',
			TEAM_3: 'Team of 3',
			TEAM_2: 'Team of 2',
			TEAM_1: 'On their own in a team',
			SOLO: 'Entering alone',
			NONE: 'Not decided'
		},

		logistics: 'For the orders',
		shirts: 'Shirt sizes',
		diets: 'Dietary needs',
		noDiets: 'Nobody has listed one.',
		dietNotes: (n: number) => (n === 1 ? '1 dietary note to read' : `${n} dietary notes to read`),
		accessNotes: (n: number) =>
			n === 1 ? '1 accessibility note to read' : `${n} accessibility notes to read`,

		statsPdf: 'Stats PDF'
	},

	/* Everybody and every team, for looking things up. */
	people: {
		title: 'People',
		views: { everyone: 'Everyone', teams: 'Teams' }
	},

	/* One person's record, opened beside the list it was opened from. */
	panel: {
		label: 'Application',
		close: 'Close',
		prev: 'Previous person',
		next: 'Next person',
		position: (at: number, total: number) => `${at} of ${total}`,
		openInReview: 'Open in review',
		withdraw: 'Record withdrawal',
		confirmWithdraw: (name: string) =>
			`Record that ${name} gave up their place? They leave their team and are emailed. This is final.`,
		withdrew: (name: string) => `${name} withdrew`,
		withdrawFailed: 'Could not record the withdrawal.',
		withdrawnOn: (day: string, held: string, by: string) =>
			`Withdrew on ${day}, from ${held}, ${by ? `recorded by ${by}` : 'from the portal'}.`
	},

	/* The review screen: two views over the same people. */
	review: {
		title: 'Applications',
		views: { queue: 'Review', pool: 'Ready to send' },
		keys: 'A for · D against · N note · ← → move · 1–4 teammate · C CV · / find'
	},

	queue: {
		title: 'Your queue',
		left: (left: number, total: number) => (left ? `${left} left of ${total}` : 'All voted'),
		find: 'Find in queue',
		noMatch: 'Nobody in your queue matches.',
		empty: 'You have voted on everyone.',
		emptyBody:
			'New applications land here as they are sent. Decisions go out from Ready to send, and split votes wait there until they are settled.',
		refresh: 'Check again',
		loading: 'Loading the queue',
		failed: 'Could not load the queue.',
		decisionFailed: 'Could not save your vote.',
		retry: 'Try again',
		prev: 'Previous',
		next: 'Next',
		withoutTeam: 'Without a team',
		/* Shown over a record opened from outside the queue. */
		outside: {
			DRAFT: 'has not sent the form yet.',
			WAITLIST: 'is on the waitlist, outside the queue.',
			WITHDRAWN: 'gave up their place.',
			sent: 'was sent with an earlier batch.',
			voted: 'is outside your queue because you already voted.'
		},
		back: 'Back to queue',
		closed: {
			DRAFT: 'Nothing to vote on until the form is sent.',
			WITHDRAWN: 'Gave up their place from the portal. Their seat is free for the waitlist.',
			WAITLIST: (since: string) =>
				`On the waitlist since ${since}. Admit them when a place frees up, and they join the queue.`,
			sent: 'Already sent. Votes are closed.'
		},
		/* Moving somebody off the waitlist and into the queue. */
		admit: 'Admit to the queue',
		admitted: (name: string) => `${name} joined the queue`,
		admitFailed: 'Could not admit them from the waitlist.',
		votes: {
			FOR: 'For',
			AGAINST: 'Against'
		},
		voted: {
			FOR: 'Voted for',
			AGAINST: 'Voted against'
		},
		/* The line that confirms a vote, with a way to take it back. */
		done: {
			FOR: (name: string) => `Voted for ${name}`,
			AGAINST: (name: string) => `Voted against ${name}`,
			none: (name: string) => `Took back your vote on ${name}`
		},
		undo: 'Undo'
	},

	/* Teammates, and where they stand next to the person on screen. */
	team: {
		label: 'Team',
		places: (n: number, max: number) => `${n}/${max}`,
		solo: 'Without a team, paired on the day',
		undecided: 'Has not said how they are taking part',
		noForm: 'no form',
		leader: 'leader',
		discord: DISCORD,
		discordLabel: 'The team does not all stand the same way',
		/** "Jordi and Nil already verified · Ona no form yet". */
		describe: (discord: { standing: string; names: string[] }[]) =>
			discord
				.map(({ standing, names }) => {
					const who =
						names.length < 2
							? names.join('')
							: `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
					const word = (DISCORD as Record<string, string>)[standing] ?? standing;
					return `${who} ${word}`;
				})
				.join(' · ')
	},

	/* The application itself, as the record in the middle of the screen. */
	record: {
		age: (years: number) => `${years} y/o`,
		sent: (when: string) => `Sent ${when}`,
		studies: 'Studies',
		experience: 'Experience',
		level: 'Level',
		year: (year: string) => `Year ${year}`,
		where: 'Where',
		degree: 'Degree',
		fieldHint: 'Estimated from the degree name',
		firstHackathon: 'First hackathon',
		joining: 'Joining as',
		links: 'CV and links',
		readCv: 'Read CV',
		noLinks: 'None given',
		chars: (n: number) => `${n} chars`,
		unanswered: 'Not answered.',
		rest: 'Logistics and consents',
		notes: (n: number) => (n === 1 ? '1 note' : `${n} notes`)
	},

	cv: {
		title: (name: string) => `CV · ${name}`,
		close: 'Close',
		newTab: 'Open in a new tab',
		loading: 'Loading the CV',
		failed: 'Could not load the CV.'
	},

	/* A reviewer's reason for their vote. Staff read them; applicants never do. */
	notes: {
		label: 'Your note',
		placeholder: 'Why for or against? Only staff read this.',
		unsaved: 'Saved when you vote',
		saved: 'Note saved',
		failed: 'Could not save your note.',
		title: 'Staff notes',
		you: 'You',
		side: { FOR: 'For', AGAINST: 'Against' }
	},

	/* Where the votes put people. Each pile is sent on its own. */
	pool: {
		accepted: 'Accepted',
		ambiguous: 'Ambiguous',
		declined: 'Declined',
		groupEmpty: 'Nobody here.',
		yourVote: 'Your vote',
		/** The pressed vote button, read aloud: pressing it again takes it back. */
		retract: 'Take back your vote',
		send: {
			ACCEPTED: (n: number) => (n === 1 ? 'Send 1 acceptance' : `Send ${n} acceptances`),
			DECLINED: (n: number) => (n === 1 ? 'Send 1 refusal' : `Send ${n} refusals`)
		},
		confirm: {
			ACCEPTED: (n: number) =>
				`Send ${n === 1 ? '1 acceptance' : `${n} acceptances`} now? Each person is emailed immediately, and this cannot be undone.`,
			DECLINED: (n: number) =>
				`Send ${n === 1 ? '1 refusal' : `${n} refusals`} now? Each person is emailed immediately, and this cannot be undone.`
		},
		confirmSend: (n: number) => `Send ${n}`,
		cancel: 'Cancel',
		sending: 'Sending',
		/* The progress card in the corner, while a pile goes out and after. */
		progress: {
			running: {
				ACCEPTED: 'Sending acceptances',
				DECLINED: 'Sending refusals',
				REMINDER: 'Sending the pre-event email',
				DRAFT: 'Sending the unsent-form note'
			},
			done: {
				ACCEPTED: 'Acceptances sent',
				DECLINED: 'Refusals sent',
				REMINDER: 'Pre-event email sent',
				DRAFT: 'Unsent-form note sent'
			},
			count: (sent: number, total: number) => `${sent} of ${total}`,
			notSent: (n: number) =>
				n === 1
					? '1 was not sent. Send the pile again to retry.'
					: `${n} were not sent. Send the pile again to retry.`,
			held: (n: number) =>
				`The mail provider asked us to slow down, so sending stopped. ${n} still to go: wait half an hour, then send again.`,
			keepWorking: 'You can keep working; this carries on in the background.',
			dismiss: 'Dismiss'
		},
		busy: 'Another pile is being sent. Wait for it to finish.',
		/* One person's decision, sent ahead of the pile. */
		one: {
			action: 'Send just this one',
			send: 'Send',
			confirm: {
				ACCEPTED: (name: string) => `Email ${name} their acceptance now? This cannot be undone.`,
				DECLINED: (name: string) => `Email ${name} their refusal now? This cannot be undone.`
			},
			sent: (name: string) => `Sent to ${name}`
		},
		failed: 'Could not send the pile.'
	},

	/* Everybody who signed up. */
	register: {
		all: 'All',
		/* The status filters. Parked or sent is in the pill on each row. */
		standings: {
			PENDING: 'Waiting',
			ACCEPTED: 'Accepted',
			AMBIGUOUS: 'Ambiguous',
			DECLINED: 'Declined',
			VERIFIED: 'Verified',
			REJECTED: 'Turned down',
			WAITLIST: 'Waitlist',
			WITHDRAWN: 'Withdrew',
			DRAFT: 'Draft'
		},
		search: 'Name, email, degree or team',
		searchLabel: 'Search applicants',
		anyField: 'Any field',
		anyUniversity: 'Any university',
		anyTeam: 'Any team situation',
		inTeam: 'In a team',
		solo: 'Without a team',
		undecided: 'Not said yet',
		fieldLabel: 'Field',
		universityLabel: 'University',
		teamLabel: 'Team situation',
		levelLabel: 'Level',
		anyLevel: 'Any level',
		genderLabel: 'Gender',
		anyGender: 'Any gender',
		counts: (shown: number, total: number) => `${shown} of ${total}`,
		sortBy: 'Sort by {column}',
		empty: 'Nobody matches these filters.',
		clear: 'Clear filters',
		loading: 'Loading the register',
		failed: 'Could not load the register.',
		columns: {
			name: 'Name',
			university: 'University',
			degree: 'Degree',
			year: 'Year',
			team: 'Team',
			status: 'Status',
			votes: 'Votes',
			submitted: 'Sent'
		},
		teams: {
			empty: 'No teams yet.',
			emptyBody: 'Teams appear here as participants create or join them.',
			search: 'Team, member or code',
			searchLabel: 'Search teams',
			filterLabel: 'Team size',
			all: 'All',
			size: (n: number) => `${n}/${MAX_TEAM_SIZE}`,
			open: 'With free places',
			noPlace: 'Someone without a place',
			noPlaceHint: 'A member turned down, withdrawn or without a form, still holding a seat.',
			noMatch: 'No team matches these filters.',
			columns: { name: 'Team', size: 'Places', members: 'Members', code: 'Code' },
			leader: 'leader',
			delete: 'Delete team',
			confirmDelete: 'Delete "{name}"? Its members go back to having no team.',
			deleteFailed: 'Could not delete the team.'
		}
	},

	/* The spreadsheet of everybody, from the Everyone view. */
	exporting: {
		button: 'Download Excel',
		working: 'Preparing',
		hint: 'Everybody and every answer, with teams, in one .xlsx',
		failed: 'Could not build the spreadsheet.',
		filename: (day: string) => `datathon-applications-${day}.xlsx`,
		sheets: { people: 'Applicants', teams: 'Teams' },
		columns: {
			id: 'Account id',
			email: 'Account email',
			standing: 'Standing',
			status: 'Status (raw)',
			submitted: 'Sent at',
			created: 'Signed up at',
			for: 'Votes for',
			against: 'Votes against',
			mine: 'Your vote',
			team: 'Team',
			teamCode: 'Team code',
			teamRole: 'Team role',
			teamSize: 'Team size',
			discord: 'Teammates standing differently',
			joining: 'Joining as',
			field: 'Field (estimated from degree)',
			cv: 'CV attached',
			privacyVersion: 'Privacy policy version',
			notesFor: 'Notes for',
			notesAgainst: 'Notes against',
			members: 'Members',
			leader: 'Leader',
			standings: 'Standings',
			agreed: 'All on one side'
		},
		roles: { leader: 'Leader', member: 'Member' },
		yes: 'Yes',
		no: 'No'
	},

	/* `degree_field`, which the server fills from the free-text degree. */
	fields: {
		DATA_AI: 'Data & AI',
		SOFTWARE: 'Software',
		MATHS_STATS: 'Maths & stats',
		ENGINEERING: 'Engineering',
		BUSINESS: 'Business',
		OTHER: 'Other'
	},

	applicant: {
		noName: 'No name given',
		noProfile: 'No application yet.',
		notSubmitted: 'Not sent',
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
