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
			body: 'Where and when, the new Saturday schedule, what to bring. Goes to everyone verified.',
			counts: (sent: number, total: number) => `${sent} of ${total} with a place have it`,
			allSent: 'Everyone with a place has it. Anybody verified later can be sent the rest.'
		},
		draft: {
			title: 'Unsent forms',
			body: 'One note to whoever started the form and never sent it. Goes out once per person.',
			counts: (sent: number, total: number) => `${sent} of ${total} unsent forms have it`,
			allSent: 'Everyone with an unsent form has had it.'
		},
		thanks: {
			title: 'Thank-you email',
			body: 'Thanks for coming, the photo album and the feedback form. Goes to everyone who checked in at the door.',
			counts: (sent: number, total: number) => `${sent} of ${total} who checked in have it`,
			allSent: 'Everyone who checked in has it.'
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
				DRAFT: 'Sending the unsent-form note',
				THANKS: 'Sending the thank-you email'
			},
			done: {
				ACCEPTED: 'Acceptances sent',
				DECLINED: 'Refusals sent',
				REMINDER: 'Pre-event email sent',
				DRAFT: 'Unsent-form note sent',
				THANKS: 'Thank-you email sent'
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
		anyAttendance: 'Any check-in status',
		checkedIn: 'Checked in',
		notCheckedIn: 'Not checked in',
		fieldLabel: 'Field',
		universityLabel: 'University',
		teamLabel: 'Team situation',
		attendanceLabel: 'Check-in',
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
			submitted: 'Sent',
			attendance: 'Checked in'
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
			registered: 'Signed up to present',
			notRegistered: 'Not signed up',
			registeredHint:
				'Whether the team asked for the ticket to present (Submissions), whatever it answered on it.',
			noMatch: 'No team matches these filters.',
			columns: {
				name: 'Team',
				size: 'Places',
				members: 'Members',
				code: 'Code',
				challenge: 'Challenge',
				sideChallenge: 'Side challenge',
				evaluateAs: 'Evaluate as',
				repoUrl: 'Repo'
			},
			hasRepo: 'Open repo',
			noRepo: 'Not given yet',
			noChallenge: 'Not chosen yet',
			anyChallenge: 'Any challenge',
			anySideChallenge: 'Any side challenge',
			/** A side challenge is only on the ticket signing up to present
			 * (Sunday), so this reads "none picked" and "not signed up yet" the
			 * same way — the distinction is in the registration tab, not here. */
			noSideChallenge: 'None',
			/** Blank for every team except one on UPC Sostenible, so this only
			 * reads "hasn't said yet" where it is ever shown at all. */
			noEvaluateAs: 'Not given yet',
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
		invalidBody: 'Not a code from this event. Ask them to open their QR in the Datathon portal.',
		expired: 'Code expired',
		offline: 'No connection',
		offlineBody: 'The check-in was not recorded. Try again.',
		shirt: (size: string) => `Shirt: ${size}`,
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
	},

	/* Data Missions: the activity game. Every staff account can run it. */
	missions: {
		title: 'Data Missions',
		scan: {
			title: 'Scan',
			lead: 'Pick what you are doing and, for attendance, the mission. Then open the camera.',
			mission: 'Mission',
			mode: 'What for',
			visit: 'Record attendance',
			prize: 'Prize stand',
			open: 'Open scanner',
			back: 'Change mission',
			tally: 'this session'
		},
		outcome: {
			recorded: 'Done',
			claimed: 'Hand it over',
			already: 'Already done',
			'already-claimed': 'Prize already given',
			scheduled: 'Not open yet',
			inactive: 'Mission paused',
			'not-earned': 'No prize yet',
			'needs-talk': 'No talk yet',
			closed: 'Stand closed',
			invalid: 'Not a valid code',
			offline: 'No connection',
			// VR turns (Turns): only ever for a VR visit.
			'no-ticket': 'No VR turn',
			'too-early': 'Too early',
			'too-late': 'Slot missed',
			'forced-off': 'Turn on hold'
		},
		outcomeBody: {
			recorded: '',
			claimed: '',
			already: 'Nothing changed.',
			'already-claimed': 'One prize each. Nothing changed.',
			scheduled:
				'It opens at {time} (Barcelona). If it has started, open it from Schedule in Data Missions.',
			inactive: 'Switch it back on from Schedule in Data Missions to record it.',
			'not-earned': 'The first level takes 4 missions.',
			'needs-talk':
				'Any prize takes at least one of the three talks. If they went and were not scanned, staff can reopen that talk in Schedule and scan them.',
			closed: 'It opens at {time} (Barcelona). Open it by hand under Prize stand in Data Missions.',
			invalid: 'Not a code from this event. Ask them to open their QR in the Datathon portal.',
			offline: 'Nothing was recorded. Try again.',
			'no-ticket':
				'They need to ask for a turn in Data Missions first. Staff can sort it out in Turns.',
			'too-early': 'Their slot has not started. The time is on their phone.',
			'too-late': 'Their grace time is over. Staff can let them in from Turns.',
			'forced-off': 'Staff put this turn on hold. Change it in Turns.'
		},
		who: 'Participant {id}',
		/** Under the name: missions done and the level, the prize at the stand. */
		level: (done: number, total: number, tier: string) =>
			tier ? `${done}/${total} · ${tier}` : `${done}/${total}`,
		stand: {
			title: 'Prize stand',
			lead: 'One prize per person, for the level they have when they come. "Auto" opens the stand at its time: by default, when the closing ceremony starts.'
		},
		schedule: {
			title: 'Schedule',
			lead: 'Times are Barcelona time. "Auto" opens a mission at its time; the others override it.',
			time: 'Opens',
			state: 'State',
			auto: 'Auto',
			active: 'Open now',
			inactive: 'Paused',
			save: 'Save',
			saved: 'Saved',
			invalidTime: 'Enter a valid date and time.'
		},
		overview: {
			title: 'Overview',
			players: (n: number) => (n === 1 ? 'player' : 'players'),
			done: 'done',
			level: 'Level',
			reached: 'Reached now',
			given: 'Prizes given'
		},
		loadFailed: 'Could not load Data Missions.',
		retry: 'Try again'
	},

	/* One QR scan per person per meal, so nobody goes through twice. */
	meals: {
		title: 'Meals',
		scan: {
			title: 'Scan',
			lead: 'Pick the meal, then open the camera.',
			meal: 'Meal',
			open: 'Open the scanner',
			tally: 'served',
			back: 'Change meal'
		},
		items: {
			breakfast_sat: 'Esmorzar (Sat 11:00)',
			lunch_sat: 'Dinar (Sat 14:00)',
			snack_sat: 'Snacks (Sat 17:00)',
			dinner_sat: 'Sopar (Sat 20:40)',
			breakfast_sun: 'Esmorzar (Sun 9:00)',
			lunch_sun: 'Dinar (Sun 13:00)'
		},
		outcome: {
			recorded: 'Enjoy!',
			already: 'Already served',
			scheduled: 'Not yet',
			invalid: 'Not a valid code',
			offline: 'No connection'
		},
		outcomeBody: {
			recorded: '',
			already: 'Nothing changed.',
			scheduled: 'This meal opens at {time} (Barcelona).',
			invalid: 'Not a code from this event. Ask them to open their QR in the Datathon portal.',
			offline: 'Not recorded. Try again.'
		},
		reset: 'Scan the next one',
		overview: {
			title: 'Who ate, and who needs something different',
			lead: 'Admins only.',
			load: 'Load',
			loading: 'Loading…',
			failed: 'Could not load this meal.',
			retry: 'Try again',
			servedTab: (n: number) => `Served (${n})`,
			restrictionsTab: (n: number) => `Dietary needs (${n})`,
			servedEmpty: 'Nobody yet.',
			restrictionsEmpty: 'No verified participant has a dietary need on file.',
			served: 'Served',
			notServedYet: 'Not yet',
			diet: {
				VEGETARIAN: 'Vegetarian',
				VEGAN: 'Vegan',
				'GLUTEN-FREE': 'Gluten-free',
				'DAIRY-FREE': 'Dairy-free',
				'LACTOSE-FREE': 'Lactose-free',
				'NUT-FREE': 'Nut-free',
				'SEAFOOD-FREE': 'Seafood-free'
			}
		}
	},

	/** VR turns and the presentations' queue. Each tab only with its switch: PUBLIC_VR_ENABLED or PUBLIC_PITCH_ENABLED. */
	tickets: {
		title: 'Turns',
		tabs: { vr: 'VR', door: 'VR door', scores: 'VR scores', pitch: 'Presentations', log: 'Log' },
		loadFailed: 'Could not load the turns.',
		retry: 'Try again',
		refresh: 'Refresh',
		reason: 'Reason (optional, but recommended)',
		reasonHint:
			'Helps make sense of the change later. The log records who, when and what either way.',
		apply: 'Apply',
		cancel: 'Cancel',
		change: 'Change',
		errors: {
			'slot-full': 'That slot is full. Pick another one.',
			'tickets-exist': 'Somebody already has a turn, so the slots cannot be redrawn. Use Shift.',
			'not-found': 'It no longer exists. Refresh.',
			changed:
				'Somebody else changed this a moment ago. This is how it is now: check it and try again.',
			published: 'The order is published: change juries with Rebalance instead.',
			'not-published': 'Publish the order first.',
			'jury-problems': 'A challenge is in two juries, or a jury number repeats.',
			'challenge-started': 'A challenge that has started cannot change jury.',
			'unassigned-challenge': 'Every challenge with teams needs a jury.',
			'not-a-member': 'That person is not in the team any more.',
			'no-jury': 'That jury does not exist.',
			'already-scheduled': 'That team already has a turn.',
			'unknown-side': 'That side challenge does not exist.',
			'rounds-off': 'The side rounds are off on this server (PITCH_ROUNDS_ENABLED).',
			'already-in-queue': 'That team already has a turn in this queue.',
			clash:
				'Too close to another turn of that team. Tick "add it even if…" and say why, or pick a later moment.',
			'bad-sides': 'Each side challenge needs a short id (a-z, 0-9), a name and a jury number.',
			'jury-has-turns': 'A jury you removed still has second turns. Take them away first.',
			empty: 'Draw the order first.',
			'bad-kills': 'Kills are a whole number from 0 to 999.',
			'not-checked-in': 'Only people checked in on this slot get a score. A no-show counts as 0.',
			'not-in-play': 'That game is not open for them. Refresh.',
			closed: 'The result is closed. Reopen it first.',
			'cannot-close': 'It can close once every slot is over and there is a winner.',
			generic: 'That did not work. Try again.'
		} as Record<string, string>,
		scores: {
			lead: 'Most kills in its normal game wins a slot. Only normal games count for the special prize; tiebreaks and finals only settle ties.',
			prize: 'Special prize',
			slot: (from: string, to: string) => `Slot ${from}–${to}`,
			empty: 'No scores yet.',
			nobody: 'Nobody checked in on this slot.',
			player: 'Participant',
			kills: 'Kills',
			add: 'Save',
			correct: 'Correct',
			history: 'History',
			by: (who: string, when: string) => `${who}, ${when}`,
			round: {
				winner: (name: string, kills: number) => `Winner: ${name}, ${kills} kills.`,
				afterTiebreak: (n: number) =>
					n === 1 ? 'Settled by a tiebreak.' : `Settled by ${n} tiebreaks.`,
				tie: (names: string, kills: number, attempt: number) =>
					`Tied at ${kills}: ${names}. Play tiebreak ${attempt} now and write it below.`
			},
			tiebreak: (attempt: number) => `Tiebreak ${attempt}`,
			final: (attempt: number) => `Final, game ${attempt}`,
			global: {
				empty: 'No scores yet.',
				winner: (name: string, kills: number) => `${name}, ${kills} kills`,
				via: {
					kills: 'Most kills.',
					round: 'Tied within one slot: the winner of its tiebreak.',
					final: 'Won the final.',
					'only-accepted': 'The only one who accepted the final.',
					staff: 'Nobody accepted the final: decided by staff.'
				} as Record<string, string>,
				roundTie: (kills: number, slot: string) =>
					`Tied at ${kills} within the ${slot} slot: play that slot's tiebreak first.`,
				finalNeeded: (kills: number, names: string) =>
					`Tied at ${kills} across slots: ${names}. Call them to a final.`,
				stale: 'A score changed since the final was called: call it again for these people.',
				awaiting: 'Final called. Write down what each person says: whoever declines is out.',
				staffDecides: 'Everybody declined. Pick the winner and say how (for example, a draw).',
				finalGame: (attempt: number) => `Final game ${attempt}: write each player's kills.`
			},
			callFinal: 'Call the final',
			accept: 'Accepts',
			decline: 'Declines',
			decide: 'Give the prize',
			close: 'Close the result',
			closeHint: 'Closed, nobody can change a score until somebody reopens it.',
			reopen: 'Reopen',
			closed: (by: string, when: string) => `Closed by ${by}, ${when}.`,
			logNames: {
				final_call: 'VR final: called',
				final_accepted: 'VR final: accepts',
				final_declined: 'VR final: declines',
				final_decide: 'VR final: prize given by staff',
				scores_close: 'VR scores: closed',
				scores_reopen: 'VR scores: reopened'
			} as Record<string, string>
		},
		vr: {
			queue: {
				title: 'Queue',
				open: 'Open: participants can ask for a turn.',
				closed: 'Closed: nobody can ask for a turn.',
				close: 'Close the queue',
				reopen: 'Reopen the queue'
			},
			find: {
				label: 'Find a participant',
				placeholder: 'Name',
				none: 'Nobody with that name has a turn.'
			},
			slots: {
				title: 'Slots',
				lead: 'Barcelona time. Taken counts booked and done; no-shows free nothing up, their slot is over.',
				now: 'Now',
				taken: (n: number, of: number) => `${n}/${of} taken`,
				done: (n: number) => `${n} done`,
				noShow: (n: number) => `${n} no-show${n === 1 ? '' : 's'}`,
				empty: 'Nobody yet.',
				state: 'Slot state',
				show: 'Show people',
				hide: 'Hide people'
			},
			manual: { auto: 'Auto', on: 'Let in', off: 'On hold' },
			status: {
				booked: 'Booked',
				checked_in: 'Done',
				cancelled: 'Cancelled',
				no_show: 'No-show'
			},
			actions: {
				force_on: 'Let in at any time',
				force_off: 'Put on hold',
				auto: 'Back to its slot times',
				mark_checked_in: 'Mark as done',
				mark_no_show: 'Mark as no-show',
				cancel: 'Cancel the turn',
				reassign: 'Move to another slot'
			},
			to: 'Move to',
			seat: 'Seat',
			generate: {
				title: 'Draw the slots',
				lead: 'Replaces every slot. Only possible while nobody has a turn.',
				start: 'From',
				end: 'Until',
				minutes: 'Minutes per slot',
				capacity: 'Places per slot',
				submit: 'Draw slots',
				done: 'Slots drawn.'
			},
			shift: {
				title: 'Running late',
				lead: 'Moves the chosen slot and every one after it. Negative minutes move them earlier.',
				from: 'From the slot at',
				minutes: 'Minutes',
				submit: 'Shift slots',
				done: 'Slots shifted.'
			}
		},
		pitch: {
			state: {
				draft: 'Draft: teams cannot see it yet.',
				draftN: (n: number) => `Draft ${n}: teams cannot see it yet.`,
				published: 'Published: every team sees its jury, room and place.'
			},
			publish: 'Publish the order',
			confirmPublish:
				'Publish the order? Every team will see its jury, room and time, and staff will only be able to move whole challenges after this.',
			juries: {
				title: 'Juries',
				leadDraft: 'How many juries, where, and which challenges each one hears.',
				leadPublished:
					'Changing juries now moves whole challenges that have not started. Teams that move are told.',
				label: 'Name',
				room: 'Room',
				add: 'Add a jury',
				remove: 'Remove',
				challenge: 'Challenge',
				teams: (n: number) => `${n} team${n === 1 ? '' : 's'}`,
				jury: 'Jury',
				none: 'No jury',
				save: 'Save juries',
				rebalance: 'Rebalance',
				saved: 'Juries saved.',
				moved: (n: number) =>
					n ? `Juries saved. ${n} team${n === 1 ? '' : 's'} moved.` : 'Juries saved. Nobody moved.'
			},
			draw: {
				title: 'Draw the order',
				lead: 'Random order inside each jury. Teams that did not sign up, or with nobody checked in, are left out. Draw again as often as you like until you publish.',
				leadRounds:
					"Inside each jury: teams entering a side challenge first (grouped by side challenge), then those that asked for the sponsors' jury, then the rest. Each group in random order. Teams without a ticket, or with nobody checked in, are left out. Draw again as often as you like until you publish.",
				start: 'First turn',
				minutes: 'Minutes per team',
				seed: 'Seed (optional)',
				seedHint: 'Empty for a new random draw. The same seed gives back the same order.',
				lastSeed: (seed: number) => `Last draw: seed ${seed}.`,
				submit: 'Draw the order',
				again: 'Draw again',
				excluded: 'Left out',
				add: 'Add at the end of',
				addSubmit: 'Add',
				reasons: {
					'no-challenge': 'no challenge',
					'no-jury': 'its challenge has no jury',
					'not-registered': 'did not sign up to present',
					'no-checked-in': 'nobody checked in'
				}
			},
			queue: {
				empty: 'No teams in this jury.',
				scanner: 'Open scanner',
				next: 'Next',
				planned: 'Planned',
				expected: 'Now',
				presented: 'Scanned',
				nobody: 'nobody scanned yet',
				status: { pending: 'Waiting', done: 'Started', skipped: 'Skipped' },
				unconfirmed: 'Not confirmed: no QR scanned',
				overdue: (min: number) => `${min} min late and holding the queue`,
				side: (names: string) => `Side: ${names}`,
				evaluationName: (name: string) => `Grade: ${name}`,
				repoUrl: 'Repo',
				start: 'Start presentation',
				kinds: {
					main: 'Drawn',
					side: 'Side round',
					promoted: 'Moved up by the AED'
				} as Record<string, string>,
				conflict:
					'Too close to another turn of this team, as things run now. Hold one of them or move it.',
				second: {
					title: 'Give a team a turn here',
					lead: "A side challenge's top teams present again here, or the AED jury moves a team up to the end of this queue. The team is told by email.",
					team: 'Team',
					kind: 'Why',
					force: 'Add it even if it is too close to another of its turns',
					submit: 'Add turn'
				}
			},
			sides: {
				title: 'Side challenges',
				lead: 'What a team can opt for on its ticket (one at most), and the jury that hears its round. Their juries need no challenge of their own.',
				id: 'Id',
				name: 'Name',
				jury: 'Jury',
				add: 'Add a side challenge',
				remove: 'Remove',
				save: 'Save side challenges',
				saved: 'Saved.'
			},
			actions: {
				start: 'Start presentation (no scan)',
				skip: 'Skip',
				requeue: 'Back in the queue, at the end',
				force_on: 'Let them scan now',
				force_off: 'Put on hold',
				auto: 'Back to normal',
				move: 'Move to another place',
				remove: 'Take this turn away'
			},
			to: { jury: 'Jury', position: 'Place' },
			auto: {
				title: 'Automatic advance',
				lead: (alert: number, auto: number) =>
					`A team that has not started ${alert} min after it is due is flagged here and on its jury's scanner. With automatic advance on, after ${auto} min it stops holding the queue and reads "awaiting confirmation" until a member is scanned. Every automatic move is in the log.`,
				on: 'On',
				off: 'Off',
				turnOn: 'Turn on',
				turnOff: 'Turn off'
			},
			window: {
				manual: { auto: 'Follows the clock', on: 'Kept open', off: 'Closed' } as Record<
					string,
					string
				>,
				state: 'State',
				open: 'Open',
				closed: 'Closed',
				apply: 'Apply'
			},
			registration: {
				title: 'Signing up to present',
				lead: (opens: string, closes: string, teams: number) =>
					`Teams sign up from ${opens} until ${closes}; any member can do it. Teams that do not sign up are left out of the draw. ${teams === 1 ? '1 team has' : `${teams} teams have`} signed up.`
			},
			challengePick: {
				title: 'Challenge choice',
				lead: (closes: string) =>
					`Any team member can change their team's challenge until ${closes}. Close it earlier or keep it open here; after it closes, only staff change a team's challenge.`
			},
			logNames: {
				auto_start: 'Started automatically',
				challenge_pick: 'Challenge chosen by a team member',
				challenge_auto: 'Challenge choice back to the clock',
				challenge_on: 'Challenge choice kept open',
				challenge_off: 'Challenge choice closed',
				registration_register: 'Team signed up by a member',
				registration_change: 'Ticket answers changed by a member',
				generate: 'Order drawn',
				add: 'Team added by hand',
				turn_side: 'Side round turn given',
				turn_promoted: 'Moved up by the AED',
				remove_turn: 'Second turn taken away',
				save_sides: 'Side challenges saved',
				registration_withdraw: 'Team withdrawn by a member',
				registration_auto: 'Sign-up back to the clock',
				registration_on: 'Sign-up kept open',
				registration_off: 'Sign-up closed',
				auto_advance_on: 'Automatic advance on',
				auto_advance_off: 'Automatic advance off',
				mark_done: 'Marked as presented (no scan)',
				change_presenter: 'Changed who shows the QR',
				choose_presenter: 'Picked who shows the QR'
			},
			automatic: 'Automatic'
		},
		pitchScan: {
			jury: 'Jury',
			back: 'Change jury',
			next: (team: string) => `Next: ${team}`,
			overdue: (team: string, min: number) =>
				`${team} is ${min} min late. Start them from Turns, or skip them.`,
			none: 'Nobody left in this jury.',
			tally: 'this session',
			outcome: {
				recorded: 'Go ahead',
				joined: 'Recorded',
				already: 'Already recorded',
				'not-yet': 'Not their turn yet',
				'wrong-jury': 'Wrong jury',
				'no-team': 'No turn',
				skipped: 'Skipped',
				'forced-off': 'On hold',
				'not-published': 'Order not published',
				invalid: 'Not a valid code',
				offline: 'No connection'
			},
			outcomeBody: {
				recorded: '',
				joined: 'Their team has already started: they are down as presenting.',
				already: 'Nothing changed.',
				'not-yet': '{n} team(s) to go before them.',
				'wrong-jury': 'They present to jury {jury}.',
				'no-team': 'Their team has no presentation turn.',
				skipped: 'Put them back in the queue from Turns if they should present.',
				'forced-off': 'Staff put this team on hold. Change it in Turns.',
				'not-published': 'Publish the order in Turns first.',
				invalid: 'Not a code from this event. Ask them to open their QR in the Datathon portal.',
				offline: 'Nothing was recorded. Try again.'
			}
		},
		log: {
			title: 'Log',
			lead: 'Every manual change, newest first. It cannot be edited.',
			when: 'When',
			who: 'Who',
			what: 'What',
			target: 'On',
			why: 'Why',
			noReason: 'Sense motiu',
			empty: 'No manual changes yet.'
		}
	}
} as const;
