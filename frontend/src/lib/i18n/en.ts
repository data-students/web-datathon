/**
 * English copy for the public site.
 *
 * Written directly, not machine-translated from `ca.ts`: English readers here are
 * mostly exchange students who do not know the Catalan university vocabulary, so
 * a few phrases say more than the Catalan does ("FME–UPC" gets spelled out).
 * The shape must stay identical — `Dictionary` is typed off the Catalan file.
 */

import type { Dictionary } from './index.svelte';

export const en: Dictionary = {
	meta: {
		title: 'Datathon FME 2026: 48 hours of data in Barcelona',
		description:
			'The sixth Datathon FME. One weekend, three real AI and data science challenges at the UPC School of Mathematics and Statistics in Barcelona. Free to enter.',
		skip: 'Skip to main content',
		imageAlt:
			'A participant coding on a laptop at Datathon FME, with the name and dates of the edition'
	},

	errorPage: {
		notFound: {
			title: 'Nothing here.',
			body: 'The link may be old, or a letter slipped in somewhere.'
		},
		failed: {
			title: 'Something broke.',
			body: "It's not you. Trying again usually does it."
		},
		home: 'Back to home',
		retry: 'Try again'
	},

	nav: {
		home: 'Home',
		sponsors: 'Sponsors',
		schedule: 'Schedule',
		about: 'About',
		contribute: 'Contribute',
		volunteers: 'Volunteers',
		faq: 'FAQ',
		contact: 'Contact',
		register: 'Sign up',
		dashboard: 'Go to Dashboard',
		openMenu: 'Open menu',
		closeMenu: 'Close menu',
		searchLabel: 'Search the frequently asked questions',
		language: 'Language'
	},

	registration: {
		soon: 'Sign-ups soon',
		soonHint: '(opens Instagram in a new tab)',
		fewLeft: 'Only a few places left',
		fewLeftNudge: "Sign up before they're gone",
		waitlist: 'All places are taken',
		waitlistNudge: 'Join the waitlist',
		waitlistShort: 'Waitlist',
		dismiss: 'Hide this notice'
	},

	hero: {
		dateline: '6th edition · Barcelona · 14-15 November 2026',
		lede: 'A weekend to solve real challenges with data, as a team.',
		artAlt:
			"Animated plan of Barcelona's Eixample in perspective: the grid swells in the distance and settles into chamfered blocks crossed by the Diagonal, on black",
		stats: [
			{ value: '+€2000', label: 'In prizes' },
			{ value: '+400', label: 'Participants' },
			{ value: 'Free', label: 'Entry and participation' }
		]
	},

	statement: {
		lines: ['A weekend of code.', '48 hours and 3 challenges', 'to solve with real data.']
	},

	sponsors: {
		label: 'Sponsors and partners',
		sponsors: 'Sponsors',
		collaborators: 'Partners',
		alt: (name: string) => `${name} logo`
	},

	factsheet: {
		kicker: 'THE SHORT VERSION',
		lead: 'Datathon FME is a weekend competition: you solve real problems with AI, machine learning and data science. There are also workshops, time to switch off and plenty of people to meet.',
		aside:
			'Sign in with your account and send your application. The organising team reviews it before confirming your place.',
		asideCta: 'Create account',
		asideWaitlist:
			'All places are taken. You can still send your application: it joins the waitlist, and if somebody gives up their place we review yours.',
		asideSoon:
			"Sign-ups open soon. We'll announce it on Instagram, so follow us and you won't miss the day they open.",
		asideSoonCta: 'Follow us on Instagram',
		where: {
			title: 'Where?',
			primary: 'School of Mathematics and Statistics (FME-UPC)',
			secondary: 'C/ Pau Gargallo 14, Barcelona.',
			mapAlt: 'Map of the UPC South Campus area, with the FME marked'
		},
		when: {
			title: 'When?',
			primary: 'One weekend, 48 hours.',
			secondary: '14 and 15 November 2026',
			monthLabel: 'November 2026',
			weekdays: ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'],
			selectedLabel: (d: string) => `${d} November 2026, event day`,
			addToCalendar: 'Add Datathon FME to your calendar'
		},
		who: {
			title: 'Who?',
			primary: 'For anyone who likes working with data.',
			secondary: 'University students and recent graduates'
		}
	},

	video: {
		accent: 'A recap of the last edition',
		play: 'Play the recap of the previous edition',
		posterAlt: 'A full lecture hall during the challenge briefing at the previous edition'
	},

	sections: {
		schedule: {
			n: '01',
			title: 'Schedule',
			body: 'Opening, workshops, mentoring, {missions} activities and the prize-giving: the whole weekend, hour by hour.',
			cta: 'Download schedule',
			file: '/schedule-datathon-fme.pdf',
			panel: {
				label: 'Schedule by day',
				days: [
					{
						name: 'Saturday',
						date: '14 Nov',
						items: [
							{ time: '8:30', what: 'Check-in at Vèrtex' },
							{ time: '9:00', what: 'Opening ceremony and the challenges presented' },
							{ time: '10:30', what: 'Walk over to the FME' },
							{ time: '11:00', what: 'Breakfast at the FME' },
							{ time: '12:00', what: 'GitHub 101' },
							{ time: '14:00', what: 'Lunch' },
							{ time: '15:00', what: 'First round of talks', note: 'Qualcomm' },
							{ time: '16:00', what: 'Second round of talks', note: 'Innovamat' },
							{ time: '16:30', what: 'VR activity (until 19:00)' },
							{ time: '17:00', what: 'Snacks' },
							{ time: '19:00', what: 'Third round of talks', note: 'Novartis' },
							{ time: '21:00', what: 'Dinner' },
							{ time: '22:00', what: 'Wikirace' },
							{ time: '0:00', what: 'Midnight snack' },
							{ time: '0:30', what: 'Karaoke' }
						]
					},
					{
						name: 'Sunday',
						date: '15 Nov',
						items: [
							{ time: '9:00', what: 'Breakfast' },
							{ time: '12:00', what: 'Last call for submissions' },
							{ time: '13:00', what: 'Lunch' },
							{ time: '14:00', what: 'Demos' },
							{ time: '17:00', what: 'Jury deliberation and walk over to ETSEIB' },
							{ time: '17:30', what: 'Awards ceremony' },
							{ time: '18:30', what: 'Farewell' }
						]
					}
				]
			}
		},
		about: {
			n: '02',
			title: 'About us',
			bodyBefore: "We're the ",
			bodyLink: "Data Students' Association",
			bodyAfter:
				' and, with the FME, we run the sixth edition of the Datathon. We want young people in data to meet each other and data science to grow in Catalonia. If you study Data Science and Engineering, or you just like data, come along.',
			cta: 'Get in touch',
			imageAlt: 'Participants working through code on a laptop during the event'
		},
		contribute: {
			n: '03',
			title: 'Want to contribute?',
			body: 'Want to support young people in data science? Email us to sponsor the event. You can also write if you have questions or ideas for future editions.',
			cta: 'Get in touch',
			imageAlt:
				'An organiser presenting from the lectern at the School of Mathematics and Statistics'
		},
		volunteer: {
			n: '04',
			title: 'Be a volunteer',
			body: 'Join the team that runs Datathon FME. You see the event from the inside and get to know the whole community.',
			cta: 'Get in touch',
			imageAlt: 'Volunteers helping participants at the check-in desk'
		}
	},

	midCta: {
		kicker: '14 AND 15 NOVEMBER · BARCELONA',
		title: 'Solve a real challenge with data',
		primary: 'Create account',
		secondary: 'Check your status'
	},

	faq: {
		lead: 'Frequently asked',
		accent: 'questions',
		search: 'Search by keyword…',
		expandAll: 'See all',
		collapseAll: 'Collapse all',
		empty: 'No question matches',
		emptyHint: 'Try another word, or just write to us.',
		results: (n: number) => (n === 1 ? '1 question' : `${n} questions`)
	},

	contact: {
		title: 'Get in touch',
		body: 'Write to us about anything: registration questions, sponsorship or ideas for future editions.',
		channels: {
			general: 'General email',
			sponsors: 'Sponsorship email',
			registrations: 'Registration email',
			office: 'Offices'
		},
		form: {
			title: 'Contact form',
			subtitle: 'Leave us your details and we will get back to you',
			audience: 'Who would you like to reach?',
			audiencePlaceholder: 'Select a recipient',
			audienceOptions: {
				general: 'General enquiry',
				sponsors: 'Sponsorship',
				registrations: 'Registration',
				volunteer: 'Volunteering'
			},
			name: 'Full name',
			email: 'E-mail',
			phone: 'Phone',
			message: 'Anything you want to ask?',
			optional: '(optional)',
			submit: 'Send',
			submitHint: 'This opens your email client with the message ready to send.',
			required: 'This field is required',
			invalidEmail: 'Enter a valid email address',
			fallback: {
				title: "Your email app didn't open?",
				body: (to: string) =>
					`Open the ready-made message wherever you read your email, or copy it and send it to ${to}.`,
				gmail: 'Open in Gmail',
				outlook: 'Open in Outlook',
				copy: 'Copy the message',
				copied: 'Copied!',
				to: 'To',
				subject: 'Subject'
			}
		}
	},

	portal: {
		nav: {
			landmark: 'Participant area',
			dashboard: 'Home',
			profile: 'Profile',
			team: 'Team',
			qr: 'QR',
			missions: 'Data Missions',
			vr: 'Virtual reality',
			locked: (label: string) => `${label} (locked)`,
			/** Names the menu behind the name chip, for a screen reader. */
			accountMenu: 'Your account',
			openMenu: 'Open menu',
			closeMenu: 'Close menu',
			logout: 'Log out',
			groups: {
				profile: 'PROFILE',
				account: 'ACCOUNT',
				language: 'LANGUAGE',
				settings: 'SETTINGS'
			}
		},

		account: {
			verified: 'ACCOUNT VERIFIED',
			unverified: 'ACCOUNT NOT VERIFIED',
			rejected: 'APPLICATION NOT ACCEPTED',
			withdrawn: 'PLACE GIVEN UP'
		},

		greeting: (name: string) => `Hi ${name}!`,
		greetingAnonymous: 'Hi!',
		teamLine: (name: string) => `TEAM: ${name}`,

		phases: {
			label: 'HOW THE COMPETITION RUNS',
			PROFILE: {
				statement: 'It all starts here: tell us who you are and send us your application.',
				step: 'Send your application'
			},
			WAITLIST: {
				statement:
					"The places are gone, but you're on the waitlist. If one frees up, we'll write to you.",
				step: 'On the waitlist'
			},
			REVIEW: {
				statement: 'Our team is reviewing your application. Want to edit your profile meanwhile?',
				step: 'Being verified'
			},
			TEAM: {
				statement: 'You are verified. Now it is time to form a team.',
				step: 'Create or join a team'
			},
			WAIT: {
				statement: 'Everything is set. Now you just wait for the day.',
				step: 'Wait for the competition'
			},
			COMPETE: {
				statement: 'This is it. The Datathon starts now.',
				step: 'Start the challenge'
			}
		},

		withdraw: {
			ask: "Can't make it after all?",
			link: 'Give up your place',
			title: 'Give up your place for good?',
			body: "There's no undo: you'll leave your team and the place goes to someone on the waitlist. Thanks for letting us know.",
			confirm: 'Yes, give up my place',
			cancel: 'Keep it',
			busy: 'Giving it up…',
			failed: "We couldn't record that. Try again or write to us at {email}.",
			done: 'You gave up your place. Thanks for telling us: someone on the waitlist can have it.'
		},

		actions: {
			createProfile: 'Send your application',
			editProfile: 'Edit profile',
			team: 'Create or join a team',
			teamStatus: 'Team status',
			generateQr: 'Generate QR',
			goToQr: 'Go to QR'
		},

		logistics: {
			title: 'Logistics and what comes next',
			intro:
				"Where it is, when it starts and what happens each hour. Download the schedule to your phone: on the day you'll have it to hand even if the wifi lets you down.",
			map: {
				title: 'Map',
				body: 'Faculty of Mathematics and Statistics (FME-UPC)',
				action: 'Take me there'
			}
		},

		profile: {
			title: 'Profile',
			createTitle: 'Application',
			stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
			teamIntro:
				"Coming as a group? Create the team and share its code with your teammates, or join theirs with the code they give you. It's optional: you can also do it later from the Team page.",
			back: 'Back',
			next: 'Next',
			submit: 'Send application',
			submitWaitlist: 'Join the waitlist',
			waitlistNotice:
				"The places are gone. If you send your application now you'll join the waitlist: if somebody gives up their place, we'll review yours like any other.",
			save: 'Save changes',
			saving: 'Saving…',
			saved: 'Changes saved',
			submitting: 'Sending…',
			incomplete: (n: number) =>
				n === 1 ? '1 required answer missing' : `${n} required answers missing`,
			missingIntro: 'To send your application you still need to answer:'
		},

		team: {
			title: 'Team',
			groupsNote:
				"We'll try to take teams in whole, but we can't promise it: every application is reviewed on its own.",
			status: {
				title: 'Team status',
				none: 'You are not part of a team yet',
				badgeNone: 'NO TEAM YET',
				badgeTeam: 'TEAM FORMED',
				badgeSolo: 'ENTERING ALONE',
				next: 'From here you can:',
				alternatives: 'If you do not have a team yet, you can also sign up on your own.'
			},
			blocked: {
				inTeam: 'You are already in a team. Leave it first to choose another option.',
				withdrawn: 'You gave up your place, so you can no longer be part of a team.',
				leading: 'You lead a team. Disband it before choosing another option.',
				solo: 'You signed up without a team. Undo that to choose another option.',
				rejected: "We couldn't offer you a place this time, so you can't form or join a team."
			},
			create: {
				title: 'Create a team',
				codeLabel: 'Team code',
				codeHelp: 'Give this code to your teammates so they can join.',
				copy: 'Copy code',
				copied: 'Code copied',
				nameLabel: 'Team name',
				namePlaceholder: 'Your team name',
				submit: 'Create team'
			},
			join: {
				title: 'Join a team',
				label: 'Enter the team code',
				placeholder: 'e.g. a3k9z',
				submit: 'Join',
				errors: {
					'not-found': 'No team has that code',
					'already-member': 'You are already in this team',
					full: 'That team is already full',
					shape: 'A code is five letters or digits'
				}
			},
			solo: {
				title: 'No team yet?',
				declare: 'No problem. You can sign up on your own.',
				help: 'You can form a team with other participants later on, from the Team page.',
				confirm: 'Sign up without a team'
			},
			mine: {
				codeLabel: 'Team code',
				nameLabel: 'Team name',
				rename: 'Rename',
				renameSave: 'Save',
				renamed: 'Team renamed',
				membersLabel: 'Members',
				seats: (taken: number, total: number) => `${taken} of ${total} seats taken`,
				you: 'You',
				free: 'Free seat',
				states: {
					verified: 'Place confirmed',
					pending: 'Being reviewed',
					rejected: 'No place'
				},
				unnamed: 'Member yet to register',
				leaderNote: 'You created this team',
				leave: 'Leave the team',
				disband: 'Disband the team',
				confirmLeave: 'Leave this team?',
				remove: 'Remove',
				removed: 'Removed from the team',
				confirmRemove: (name: string) => `Remove ${name} from the team?`,
				shareCode: (n: number) =>
					n === 1
						? '1 seat left. Pass the code to whoever should join.'
						: `${n} seats left. Pass the code to whoever should join.`,
				confirmDisband: 'Disbanding removes everyone. Are you sure?'
			},
			cancel: 'Cancel',
			undo: 'Undo this declaration'
		},

		qr: {
			title: 'QR',
			personal: 'Personal QR',
			body: 'Show it at the door, at every {missions} activity and at the final presentation.',
			expiry:
				'It expires every 15 minutes and renews itself. If it does not work, reload the page.',
			alt: 'Personal QR code for entry control'
		},

		form: {
			sections: {
				personal: 'Personal information',
				academic: 'Academic profile',
				experience: 'Experience and links',
				logistics: 'Preferences and logistics',
				team: 'Team',
				consents: 'Consents'
			},

			consentLocked: (email: string) =>
				`You accepted this when you sent your application. To withdraw it, write to us at ${email}.`,

			fields: {
				name: { label: 'Full name' },
				birthdate: { label: 'Date of birth' },
				gender: { label: 'Gender you identify with' },
				country: { label: 'Country', help: 'Type the first few letters and pick from the list.' },
				city: { label: 'City' },
				study_level: { label: 'Level of study you are doing RIGHT NOW' },
				email_academic: { label: 'University email' },
				university: { label: 'University' },
				university_other: { label: 'Name of your school or university' },
				degree_raw: { label: 'Name of your degree' },
				study_year: { label: 'Current year' },
				first_hackathon: { label: 'Is this your first datathon or hackathon?' },
				skill_level: { label: 'What is your programming and data science level?' },
				motivation: {
					label: 'Why should you have a place?',
					help: "Write it in your own words. We're looking for sincere, personal answers, so please don't use AI to write it."
				},
				cv: { label: 'CV', help: 'PDF only.' },
				linkedIn: { label: 'LinkedIn' },
				github: { label: 'GitHub' },
				projects: {
					label: 'Data science or AI projects',
					help: 'A GitHub link is ideal.'
				},
				shirt_size: { label: 'T-shirt size' },
				diet: { label: 'Dietary restrictions' },
				dietary_notes: { label: 'Anything else about your diet?' },
				accessibility_notes: { label: 'Accessibility needs' },
				heard_about: { label: 'How did you hear about the Datathon?' },
				heard_about_other: { label: 'Where did you hear about it?' },
				comments: { label: 'Comments' },
				privacy_accepted_at: { label: 'I accept the {privacy} and the {terms}' },
				consent_catering: {
					label: 'I allow my dietary and accessibility needs to be shared with the catering company'
				},
				image_notice: {
					label:
						'There will be photographers at the Datathon and the event will be filmed. ' +
						'The images will be published on the AED and Datathon channels, and may ' +
						'include our sponsors. If you would rather not appear, or want a ' +
						'particular image taken down, write to us at {contact}, before or after ' +
						'the event.'
				},
				consent_cv_sponsors: {
					label: 'I allow my CV to be shared with the sponsors'
				}
			},

			options: {
				gender: {
					WOMAN: 'Woman',
					MAN: 'Man',
					NON_BINARY: 'Non-binary',
					PREFER_NOT_TO_SAY: 'Prefer not to say'
				},
				study_level: {
					BATXILLERAT: 'Upper secondary school',
					FP_CFGS: 'Higher vocational training',
					GRAU: "Bachelor's degree",
					MASTER: "Master's degree",
					PHD: 'PhD',
					RECENT_GRADUATE: 'Recent graduate'
				},
				university: {
					UPC: 'Universitat Politècnica de Catalunya (UPC)',
					UB: 'Universitat de Barcelona (UB)',
					UPF: 'Universitat Pompeu Fabra (UPF)',
					UAB: 'Universitat Autònoma de Barcelona (UAB)',
					URL: 'Universitat Ramon Llull (URL)',
					UOC: 'Universitat Oberta de Catalunya (UOC)',
					UDG: 'Universitat de Girona (UdG)',
					URV: 'Universitat Rovira i Virgili (URV)',
					UDL: 'Universitat de Lleida (UdL)',
					OTHER: 'Another one'
				},
				study_year: {
					'1': 'First',
					'2': 'Second',
					'3': 'Third',
					'4': 'Fourth',
					'5': 'Fifth',
					'6': 'Sixth'
				},
				first_hackathon: { YES: 'Yes', NO: 'No' },
				shirt_size: { XS: 'XS', S: 'S', M: 'M', L: 'L', XL: 'XL', XXL: 'XXL' },
				diet: {
					VEGETARIAN: 'Vegetarian',
					VEGAN: 'Vegan',
					'GLUTEN-FREE': 'Gluten-free',
					'DAIRY-FREE': 'Dairy-free',
					'LACTOSE-FREE': 'Lactose-free',
					'NUT-FREE': 'Nut-free',
					'SEAFOOD-FREE': 'Seafood-free'
				},
				heard_about: {
					PREVIOUS_EDITION: 'A previous edition',
					SOCIAL_MEDIA: 'Social media',
					UNIVERSITY: 'My university',
					FRIENDS: 'Friends',
					POSTERS: 'Posters',
					OTHER: 'Somewhere else'
				}
			},

			date: { day: 'Day', month: 'Month', year: 'Year' },
			none: '-',
			/* Read by every file question, not only the one that used to be a photo. */
			file: { upload: 'Upload a file', remove: 'Remove' },
			searchCountry: 'Type to search',
			noMatches: 'No matches',
			requiredError: 'This answer is required',
			rejected: 'The server did not accept these answers:',
			timedOut:
				'The server did not answer in time. Check your connection and try again: your answers have not been lost.',
			policy: { privacy: 'privacy policy', terms: 'terms of use' },
			optional: 'Optional'
		},

		login: {
			title: 'Sign up',
			lead: 'Sign in with an account you already have, no new password. We only use your email to write to you.',
			photoAlt: 'Datathon participants working on their laptops in a classroom at the FME',
			loading: 'Loading your options...',
			withProvider: (name: string) => `Continue with ${name}`,
			unreachable: 'We could not reach the server.',
			failed: 'We could not sign you in. Please try again.',
			closed: 'The sign-in window was closed before it finished. Try again whenever you like.',
			wrongPassword: 'That email or password is not right.',
			devTitle: 'Development sign-in',
			devNote:
				'The server has password login open (PB_DEV_SEED). It will not be available in production.',
			email: 'Email',
			password: 'Password',
			submit: 'Sign in',
			submitting: 'Signing in...',
			none: 'No way in is configured. Set OAUTH_*_CLIENT_ID and OAUTH_*_CLIENT_SECRET, or PB_DEV_SEED, in .env.'
		},

		adminLogin: {
			title: 'Staff access',
			lead: 'This door is for the organising team. We will email you a one-time code.',
			sent: (email: string) => `We sent a code to ${email}. It expires shortly.`,
			email: 'Staff email',
			send: 'Send the code',
			sending: 'Sending…',
			code: 'One-time code',
			verify: 'Sign in',
			verifying: 'Checking…',
			changeEmail: 'Use a different address',
			sendFailed: 'We could not send the code. Check the address.',
			codeFailed: 'That code is wrong or has expired.',
			participantDoor: 'Taking part? Sign in here'
		},
		common: {
			loading: 'Loading…',
			retry: 'Try again',
			error: 'Something went wrong',
			required: 'Required'
		},

		missions: {
			title: 'Data Missions',
			locked: {
				title: "You can't play yet",
				titleRejected: "You don't have access",
				intro:
					"Data Missions is the Datathon's game: join activities over the weekend, unlock the Eixample and win prizes.",
				draft:
					"It's only for people with a place. Send us your application and it opens once we verify it.",
				review: "We're reviewing your application. It opens once you're verified.",
				rejected: "It's only for people with a place at this edition."
			},
			discord: {
				lead: 'Follow our Discord to keep up with the whole weekend:',
				link: 'join it'
			},
			progress: {
				title: 'Your progress',
				count: (done: number, total: number) => `${done} of ${total} done`,
				levels: 'Levels',
				reached: 'reached',
				current: 'your level',
				nextTier: (left: number, tier: string) => `${left} more to become ${tier}`,
				prizeRule:
					'One prize, the one for your level. Collect it at the end, at the prize stand, with your QR.',
				prizeClaimed: (tier: string) => `You have your prize: ${tier}.`
			},
			talkNotice: 'To collect the prizes you have to go to at least one of the three talks.',
			mapTitle: 'Unlock the Eixample',
			slogan: {
				lead: 'Join the activities and win prizes.',
				steps: 'Scan · Join · Unlock · Win.'
			},
			map: 'Eixample missions map',
			tileLabel: (code: string, name: string, state: string) =>
				`Mission ${code}: ${name}, ${state}`,
			listTitle: 'All missions',
			detail: {
				kicker: (code: string) => `Mission ${code}`,
				what: 'What to do',
				done: 'Done. It counts towards your level.',
				open: "It's open. Show your QR to the organisers so the activity counts for Data Missions.",
				scheduled: (day: string, time: string) => `Opens ${day} at ${time}.`,
				inactive: "It's paused right now. Check back later.",
				qr: 'Open my QR'
			},
			items: {
				checkin: {
					name: 'Check-in',
					short: 'Check-in',
					desc: 'Check in when you arrive at the Vèrtex building and pick up your badge.'
				},
				github: {
					name: 'GitHub 101',
					short: 'GitHub',
					desc: "Hands-on Git and GitHub workshop to get your team's version control in shape."
				},
				xerrada1: {
					name: 'Talk 1',
					short: 'Talk 1',
					desc: 'First talk, by Qualcomm, in the auditorium.'
				},
				xerrada2: {
					name: 'Talk 2',
					short: 'Talk 2',
					desc: 'Second talk, by Innovamat.'
				},
				xerrada3: {
					name: 'Talk 3',
					short: 'Talk 3',
					desc: 'Third talk, by Novartis.'
				},
				vr: {
					name: 'VR Experience',
					short: 'VR',
					desc: "It's a competition: put the headset on and go for the best score. Staff log everyone's points per slot."
				},
				wikirace: {
					name: 'Wikirace',
					short: 'Wikirace',
					desc: "It's a competition too: get from one Wikipedia article to another in as few clicks as you can, against other participants."
				},
				snack: {
					name: 'Midnight snack',
					short: 'Snack',
					desc: 'Recharge with the midnight snack in the dining area.'
				},
				karaoke: {
					name: 'Karaoke',
					short: 'Karaoke',
					desc: 'Sing solo or with your team and switch off for a while.'
				},
				presentacions: {
					name: 'Final presentation',
					short: 'Pitch',
					desc: "Present your team's project to the jury. When it's your turn, show your QR to the organisers."
				},
				ceremonia: {
					name: 'Closing ceremony',
					short: 'Ceremony',
					desc: 'The winning teams are announced and the Datathon prizes handed out.'
				}
			},
			bonus: 'Bonus',
			status: {
				done: 'Done',
				open: 'Open',
				scheduled: 'Scheduled',
				inactive: 'Paused'
			},
			tiers: {
				explorer: 'Data Explorer',
				runner: 'Data Runner',
				master: 'Data Master'
			},
			tiersShort: {
				explorer: 'Explorer',
				runner: 'Runner',
				master: 'Master'
			}
		},
		tickets: {
			vr: {
				heading: 'Your turn',
				open: "It's started: you go in during your slot.",
				intro:
					'There are 16 places per slot. Pick your time: going with friends? Agree on one and all pick it.',
				once: 'One turn per person. You can change your time until your slot starts.',
				request: 'Give me the first free one',
				slot: (day: string, from: string, to: string) => `${day}, ${from} to ${to}`,
				window: (from: string, until: string) => `Come to the VR between ${from} and ${until}.`,
				prizes: 'This only applies to the VR: it counts towards your level like any other mission.',
				inMinutes: (n: number) => (n <= 1 ? 'Starts in a minute.' : `Starts in ${n} minutes.`),
				inHours: (h: number, min: number) => `Starts in ${h} h ${min} min.`,
				now: "It's your turn. Show your QR at the VR entrance.",
				missed: 'You missed your slot. Talk to the organisers.',
				cancelled: 'Your turn was cancelled. If that looks wrong, talk to the organisers.',
				used: 'Turn done.',
				full: 'No free slots left. Talk to the organisers.',
				closed: "Turns can't be requested right now.",
				locked: "You've already done the VR: no turn needed.",
				hours: 'Pick a time',
				change: 'Change time',
				free: (n: number) => (n === 0 ? 'Full' : n === 1 ? '1 place left' : `${n} places left`),
				yours: 'Yours',
				noHours: 'No slots left to pick.',
				moved: 'Done. Your time has changed.',
				taken: 'Someone took the last place just before you. Pick another time.',
				unavailable: "That slot can't be picked any more. Pick another.",
				fixed: "Your turn can't be changed any more. Talk to the organisers."
			},
			pitch: {
				title: 'Final presentation',
				everyone:
					'Everyone who presents shows their own QR to the jury: that is how {missions} mission 10 counts for you.',
				unpublished: "The presentation order isn't out yet. You'll see it here when it is.",
				noTurn:
					"Your team doesn't have a presentation slot. If that looks wrong, talk to the organisers.",
				jury: (label: string, room: string) => (room ? `${label} · ${room}` : label),
				planned: 'Planned time',
				expected: 'Now expected at',
				onTime: "You're on time.",
				late: (min: number) => `Running about ${min} minutes late.`,
				ahead: (n: number) => `${n} teams to go before you.`,
				one: 'Only 1 team to go before you: head to the room.',
				now: "You're up!",
				show: 'Show the jury your QR codes, one each.',
				done: 'You have presented. Well done.',
				unconfirmed:
					'Awaiting confirmation: your turn has started, but nobody in the team has had their QR scanned yet.',
				meScanned: "Done: you're down as having presented.",
				meMissing:
					"You're not down as having presented yet. If you have, show your QR to the jury.",
				skipped: 'The jury skipped your turn. Talk to the organisers.',
				qr: 'Open my QR',
				extra: {
					side: 'Side challenge round',
					promoted: 'Extra turn: the AED jury moved you up',
					lead: 'You present again, in this other room.'
				},
				challenge: {
					heading: 'Your challenge',
					intro:
						"Choose the challenge you're taking part in: it decides the jury and the room you present in. Anyone in the team can choose or change it, until it closes.",
					until: (when: string) => `You have until ${when}.`,
					choose: 'Choose',
					chosen: 'Chosen',
					full: 'Full',
					chosenNote: (when: string) => `Anyone in the team can change it until ${when}.`,
					finalNote: "It can't be changed any more. If it isn't yours, talk to the organisers.",
					closedNow: 'It has just closed. Talk to the organisers.',
					fullNow: 'That challenge is already full. Choose another one.',
					noneClosed:
						"You have no challenge and it can't be chosen any more. Talk to the organisers to be able to present."
				},
				registration: {
					heading: 'Sign up to present',
					intro:
						"If you want to present, sign the team up: teams that don't sign up don't present. Anyone in the team can do it.",
					opens: (when: string) => `Opens ${when}.`,
					until: (when: string) => `You have until ${when}.`,
					register: 'Sign the team up',
					withdraw: 'Withdraw',
					registered: (who: string) => (who ? `Team signed up by ${who}.` : 'Team signed up.'),
					closedIn: 'Sign-up is closed. The presentation order will appear here.',
					closedOut:
						"Sign-up is closed and you didn't sign up: you won't present. If that's wrong, talk to the organisers.",
					noChallenge: 'You need a challenge first.',
					challenge: 'Challenge',
					challengeFixed: "If it isn't yours, talk to the organisers.",
					closedNow: "It has just closed: it can't be changed.",
					evaluationName: 'Team name to evaluate',
					evaluationNameHint:
						"Some people created more than one GitHub team for the same submission. Write the exact name of the one we should grade — not your Datathon team's name.",
					evaluationNameRequired: 'Write the exact team name we should grade first.',
					ticket: {
						heading: 'Presentation ticket',
						intro:
							"Ask for your ticket to present: teams without one don't present. Anyone in the team can ask for it and change it until it closes.",
						side: 'Side challenge',
						sideHint: 'Optional. One at most.',
						sideNone: 'None',
						sponsor:
							"Do you think the sponsors' jury should see your presentation? If so, tick it. The AED jury will see you anyway and, if they find it very good, can move you up.",
						sponsorYes: "Yes, we'd like that",
						sponsorNo: 'Not for now',
						sponsorLabel: "Sponsors' jury",
						request: 'Ask for the ticket',
						save: 'Save changes',
						withdraw: 'Withdraw the ticket',
						saved: 'Saved.',
						registered: (who: string) =>
							who ? `Ticket asked for by ${who}.` : 'Ticket asked for.',
						changed:
							'Someone in your team has just changed it. You now see what is there: check it and try again.',
						unknownSide: 'That side challenge no longer exists. Pick another option.',
						closedIn: 'Tickets are closed. The presentation order will appear here.',
						closedOut:
							"Tickets are closed and you didn't ask for one: you won't present. If that's wrong, talk to the organisers."
					}
				}
			}
		}
	},
	statsSheet: {
		title: "Who's coming to the Datathon",
		asOf: (day: string) => day,
		figures: {
			participants: 'Confirmed participants',
			places: 'Universities and schools',
			teams: 'Teams',
			firstTimers: 'First datathon'
		},
		universities: 'Where they study',
		fields: 'What they study',
		levels: 'Level',
		bachelorYears: "Bachelor's",
		masterYears: "Master's & others",
		yearName: (year: string) => `Year ${year}`,
		genders: 'Gender',
		others: 'Others',
		unanswered: 'No answer',
		fewerThan: (n: number) => `<${n}`,
		print: 'Save as PDF',
		back: 'Back',
		empty: 'Nobody has a confirmed place yet.',
		filename: (day: string) => `datathon-fme-stats-${day}`
	},

	footer: {
		follow: 'FOLLOW US',
		columns: { nav: 'NAVIGATION', about: 'ABOUT DATATHON', privacy: 'PRIVACY' },
		nav: { profile: 'Profile', team: 'Team', challenges: 'Challenges', qr: 'QR code' },
		about: {
			aboutUs: 'About us',
			volunteers: 'Volunteers',
			contribute: 'Contribute',
			aed: "Data Students' Association"
		},
		privacy: {
			privacy: 'Privacy policy',
			terms: 'Terms and conditions',
			legal: 'Legal notice'
		},
		social: { linkedin: 'LinkedIn', instagram: 'Instagram', youtube: 'YouTube' },
		wordmarkAlt: 'Datathon FME'
	}
};
