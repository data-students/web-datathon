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
		invalidBody: 'Not a code from this event. Ask them to open their QR in the Datathon portal.',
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
	},

	/* Data Missions: the activity game. Every staff account can run it. */
	missions: {
		title: 'Data Missions',
		mock: 'Mock data: scans and changes live in this tab only and nothing is saved.',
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

	/** VR turns and the presentations' queue. Off unless PUBLIC_TICKETS_ENABLED. */
	tickets: {
		title: 'Turns',
		mock: 'Mock data: turns and changes live in this tab only and nothing is saved.',
		tabs: { vr: 'VR', scores: 'VR scores', pitch: 'Presentations', log: 'Log' },
		loadFailed: 'Could not load the turns.',
		retry: 'Try again',
		refresh: 'Refresh',
		reason: 'Reason',
		reasonHint: 'Required. It goes in the log with your name.',
		apply: 'Apply',
		cancel: 'Cancel',
		change: 'Change',
		errors: {
			'reason-required': 'Write a reason first.',
			'slot-full': 'That slot is full. Pick another one.',
			'tickets-exist': 'Somebody already has a turn, so the slots cannot be redrawn. Use Shift.',
			'not-found': 'It no longer exists. Refresh.',
			published: 'The order is published: change juries with Rebalance instead.',
			'not-published': 'Publish the order first.',
			'jury-problems': 'A challenge is in two juries, or a jury number repeats.',
			'challenge-started': 'A challenge that has started cannot change jury.',
			'unassigned-challenge': 'Every challenge with teams needs a jury.',
			'not-a-member': 'That person is not in the team any more.',
			'no-jury': 'That jury does not exist.',
			empty: 'Draw the order first.',
			'bad-kills': 'Kills are a whole number from 0 to 999.',
			'not-checked-in': 'Only people checked in on this slot get a score. A no-show counts as 0.',
			'not-in-play': 'That game is not open for them. Refresh.',
			closed: 'The result is closed. Reopen it first, with a reason.',
			'cannot-close': 'It can close once every slot is over and there is a winner.',
			'scores-unavailable':
				'Scores are not stored yet: they need the database change in DB_CHANGES_PROPUESTOS (A2). Rehearse with mock.',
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
			closeHint: 'Closed, nobody can change a score until somebody reopens it with a reason.',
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
				lead: 'Random order inside each jury. Teams with nobody checked in are left out. Draw again as often as you like until you publish.',
				start: 'First turn',
				minutes: 'Minutes per team',
				submit: 'Draw the order',
				excluded: 'Left out',
				reasons: {
					'no-challenge': 'no challenge',
					'no-jury': 'its challenge has no jury',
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
				start: 'Start presentation'
			},
			actions: {
				start: 'Start presentation (no scan)',
				skip: 'Skip',
				requeue: 'Back in the queue, at the end',
				force_on: 'Let them scan now',
				force_off: 'Put on hold',
				auto: 'Back to normal',
				move: 'Move to another place'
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
			logNames: {
				auto_start: 'Started automatically',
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
			empty: 'No manual changes yet.'
		}
	}
} as const;
