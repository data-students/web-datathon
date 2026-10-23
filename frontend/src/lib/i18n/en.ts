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
			title: 'Oops! Nothing here.',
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
		soonHint: '(opens Instagram in a new tab)'
	},

	hero: {
		dateline: '6th edition · Barcelona · 14-15 November 2026',
		lede: 'Connect, innovate and turn the world of data on its head, building bridges between strategy and technical creativity to redefine the way we understand the world.',
		artAlt:
			"Animated plan of Barcelona's Eixample in perspective: the grid swells in the distance and settles into chamfered blocks crossed by the Diagonal, on black",
		stats: [
			{ value: '€2000', label: 'In prizes' },
			{ value: '+400', label: 'Participants' },
			{ value: 'Free', label: 'Entry and participation' }
		]
	},

	statement: {
		lines: [
			'A marathon of code and creativity.',
			'48 hours, 3 challenges, 1 goal:',
			'turn data into things that work.'
		]
	},

	sponsors: {
		label: 'They backed us in 2025',
		alt: (name: string) => `${name} logo`
	},

	factsheet: {
		kicker: 'THE SHORT VERSION',
		lead: 'Datathon FME is the weekend competition where you solve problems from the real world using AI, machine learning and data science. All of it combined with workshops, downtime and pure networking.',
		aside:
			'Sign in with your account and send your application. The organising team reviews it before confirming your place.',
		asideCta: 'Create account',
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
			primary: 'One weekend, 48 hours of total immersion.',
			secondary: '14 and 15 November 2026',
			monthLabel: 'November 2026',
			weekdays: ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'],
			selectedLabel: (d: string) => `${d} November 2026, event day`,
			addToCalendar: 'Add Datathon FME to your calendar'
		},
		who: {
			title: 'Who?',
			primary: 'Open to anyone who loves working with data.',
			secondary: 'University students and recent graduates'
		}
	},

	video: {
		accent: 'A recap of the last edition!',
		play: 'Play the recap of the previous edition',
		posterAlt: 'A full lecture hall during the challenge briefing at the previous edition'
	},

	sections: {
		schedule: {
			n: '01',
			title: 'Schedule',
			body: 'Opening, workshops, mentoring, activities and the prize-giving: the whole weekend, hour by hour.',
			cta: 'Download schedule',
			ctaPending: 'Coming soon',
			panel: {
				headline: "We're cooking it up!",
				body: "We're fitting the last pieces together so you don't miss a minute. The moment it's ready, it lands right here. Stay tuned!"
			}
		},
		about: {
			n: '02',
			title: 'About us',
			bodyBefore: "We're the ",
			bodyLink: "Data Students' Association",
			bodyAfter:
				' and, side by side with the FME, we run the sixth edition of the Datathon. Our big goal? Connect young talent and grow data science inside the Catalan ecosystem. If you are studying Data Science and Engineering (or this world simply fascinates you), this is your place. Are you joining us?',
			cta: 'Get in touch',
			imageAlt: 'Participants working through code on a laptop during the event'
		},
		contribute: {
			n: '03',
			title: 'Want to contribute?',
			body: 'Want to back young data science talent? Sponsor the event by dropping us an email. And if you have questions, ideas or suggestions for future projects, we would love to hear them.',
			cta: 'Get in touch',
			imageAlt:
				'An organiser presenting from the lectern at the School of Mathematics and Statistics'
		},
		volunteer: {
			n: '04',
			title: 'Be a volunteer!',
			body: 'The behind the data experience. Join the team that makes Datathon FME happen from the inside. A unique chance to live the event and connect with 100% of our talent community.',
			cta: 'Get in touch',
			imageAlt: 'Volunteers helping participants at the check-in desk'
		}
	},

	midCta: {
		kicker: 'YOUR WEEKEND OF DIGITAL TRANSFORMATION STARTS HERE',
		title: 'Go from analysis to real impact',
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
		body: 'Whatever your question is, we are here to answer it. If you are a student with doubts about registration, a company interested in sponsoring us, or you simply want to send us ideas for future events, write to us without hesitation.',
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
			rejected: 'APPLICATION NOT ACCEPTED'
		},

		greeting: (name: string) => `Hi ${name}!`,
		greetingAnonymous: 'Hi!',
		teamLine: (name: string) => `TEAM: ${name}`,

		sent: {
			title: 'Application sent',
			body: "We have it. We'll email you once it has been reviewed."
		},
		phases: {
			label: 'HOW THE COMPETITION RUNS',
			PROFILE: {
				statement: 'It all starts here: tell us who you are and send us your application!',
				step: 'Send your application'
			},
			REVIEW: {
				statement: 'Our team is reviewing your application. Want to edit your profile meanwhile?',
				step: 'Being verified'
			},
			TEAM: {
				statement: 'You are verified. Now find the team you will build this with',
				step: 'Create or join a team'
			},
			WAIT: {
				statement: 'Everything is set, so now comes the hard part: waiting. Time to prepare',
				step: 'Wait for the competition'
			},
			COMPETE: {
				statement: 'Ready... Steady... Go!',
				step: 'Start the challenge'
			}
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
				'Want to back young data science talent? Sponsor the event by dropping us an email. And if you have any question, or ideas and suggestions for future projects, we would love to hear them.',
			map: {
				title: 'Map',
				body: 'Faculty of Mathematics and Statistics (FME-UPC)',
				action: 'Take me there'
			},
			schedule: {
				title: 'Schedule',
				body: '48 hours of code. Three challenges, optional workshops and social activities.',
				pending: 'Detailed programme still to be published'
			}
		},

		closing: {
			kicker: 'YOUR WEEKEND OF DIGITAL TRANSFORMATION STARTS HERE',
			statement: 'Go from analysis to real impact'
		},

		profile: {
			title: 'Profile',
			createTitle: 'Application',
			stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
			back: 'Back',
			next: 'Next',
			submit: 'Send application',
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
				leading: 'You lead a team. Disband it before choosing another option.',
				solo: 'You signed up without a team. Undo that to choose another option.'
			},
			create: {
				title: 'Create a team',
				codeLabel: 'Team code',
				codeHelp: 'This is the code your teammates use to join.',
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
				declare: 'No problem! You can sign up on your own.',
				help: 'We will help you form a team with other participants who are also looking for teammates.',
				confirm: 'Sign up without a team'
			},
			mine: {
				codeLabel: 'Team code',
				nameLabel: 'Team name',
				membersLabel: 'Members',
				seats: (taken: number, total: number) => `${taken} of ${total} seats taken`,
				you: 'You',
				free: 'Free seat',
				roster: (name: string, others: number) =>
					others === 0
						? name
						: others === 1
							? `${name} and 1 other`
							: `${name} and ${others} others`,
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
			body: 'Our team will ask for this code at the door.',
			generate: 'Generate the QR',
			regenerate: 'Generate a new one',
			expiresIn: (minutes: number) => `Expires in ${minutes} min`,
			renews: 'It renews itself while this page stays open.',
			expired: 'This code has expired',
			alt: 'Personal QR code for entry control'
		},

		form: {
			sections: {
				personal: 'Personal information',
				academic: 'Academic profile',
				experience: 'Experience and links',
				logistics: 'Preferences and logistics',
				consents: 'Consents'
			},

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
						'particular image taken down, write to us at {contact} — before or after ' +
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
			title: 'Sign up!',
			lead: 'Use whichever platform suits you. No new password: we only use your email address to get in touch.',
			photoAlt: 'Datathon participants working on their laptops in a classroom at the FME',
			loading: 'Loading your options...',
			withProvider: (name: string) => `Continue with ${name}`,
			unreachable: 'We could not reach the server.',
			failed: 'We could not sign you in. Please try again.',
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
			mockNotice: "Test data: this progress is made up and isn't saved anywhere.",
			reminders: {
				label: 'Email me 5 minutes before each activity',
				hint: 'Only the ones you have unlocked. You can turn it off any time.',
				failed: "Couldn't save that. Try again."
			},
			progress: {
				title: 'Your progress',
				count: (done: number, total: number) => `${done} of ${total} done`,
				noTier: 'No rank yet',
				nextTier: (left: number, tier: string) => `${left} more to become ${tier}`,
				specialPending:
					"You've done the whole route! Bring your QR to reception and collect the special prize.",
				specialClaimed: "You've done the whole route and collected the special prize."
			},
			mapTitle: 'The Eixample',
			map: 'Eixample missions map',
			tileLabel: (code: string, name: string, state: string) =>
				`Mission ${code}: ${name}, ${state}`,
			listTitle: 'All missions',
			detail: {
				kicker: (code: string) => `Mission ${code}`,
				what: 'What to do',
				prize: 'Prize',
				done: 'Done! Bring your QR to reception to collect your prize.',
				claimed: 'Done, and the prize is yours.',
				open: "It's open. Show your QR to the organisers.",
				scheduled: (day: string, time: string) => `Opens ${day} at ${time} (Barcelona time).`,
				inactive: "It's paused right now. Check back later.",
				locked: (names: string) => `Still locked. Unlock it by doing ${names}.`,
				or: ' or ',
				qr: 'Open my QR'
			},
			items: {
				checkin: {
					name: 'Check-in',
					desc: 'Check in when you arrive at the faculty and pick up your badge.',
					prize: 'Welcome sticker'
				},
				github: {
					name: 'GitHub 101',
					desc: "Hands-on Git and GitHub workshop to get your team's version control in shape.",
					prize: 'Merch from past editions'
				},
				xerrada1: {
					name: 'Talk 1',
					desc: 'First technical talk, on data engineering and algorithms, in the auditorium.',
					prize: 'Exclusive talk sticker'
				},
				xerrada2: {
					name: 'Talk 2',
					desc: 'A talk on machine learning and generative models.',
					prize: 'Bonus merch pack'
				},
				vr: {
					name: 'VR Experience',
					desc: 'Try the virtual reality headsets in the interactive area.',
					prize: 'Fast-track pass for activities'
				},
				wikirace: {
					name: 'Wikirace',
					desc: 'Get from one Wikipedia article to another in as few clicks as you can.',
					prize: 'Datathon merch'
				},
				snack: {
					name: 'Midnight snack',
					desc: 'Recharge with the midnight snack in the dining area.',
					prize: 'Extra midnight snack'
				},
				karaoke: {
					name: 'Karaoke',
					desc: 'Sing solo or with your team and switch off for a while.',
					prize: 'Honorary singer sticker'
				},
				presentacions: {
					name: 'Final presentation',
					desc: "Present your team's project to the jury. When it's your turn, show your QR to the organisers.",
					prize: 'Datathon sticker pack'
				},
				ceremonia: {
					name: 'Closing ceremony',
					desc: 'The winning teams are announced and the Datathon prizes handed out.',
					prize: 'Closing prize'
				}
			},
			specialPrize: 'Special prize for completing the whole route',
			bonus: 'Bonus',
			status: {
				done: 'Done',
				open: 'Open',
				scheduled: 'Scheduled',
				inactive: 'Paused',
				locked: 'Locked'
			},
			tiers: {
				explorer: 'Data Explorer',
				runner: 'Data Runner',
				master: 'Data Master'
			}
		},
		tickets: {
			vr: {
				heading: 'Your turn',
				open: "It's started: you go in during your slot.",
				intro:
					"There are 16 places per turn. Ask for a turn and we'll give you a slot, so you skip the queue.",
				once: "You get one turn and can't change it. If you can't make it, talk to the organisers.",
				request: 'Ask for a turn',
				slot: (day: string, from: string, to: string) => `${day}, ${from} to ${to}`,
				window: (from: string, until: string) =>
					`Your QR works for the VR from ${from} to ${until}.`,
				prizes: 'This only applies to the VR: collect your prizes whenever you like.',
				inMinutes: (n: number) => (n <= 1 ? 'Starts in a minute.' : `Starts in ${n} minutes.`),
				inHours: (h: number, min: number) => `Starts in ${h} h ${min} min.`,
				now: "It's your turn. Show your QR at the VR entrance.",
				missed: 'You missed your slot. Talk to the organisers.',
				cancelled: 'Your turn was cancelled. If that looks wrong, talk to the organisers.',
				used: 'Turn done.',
				full: 'No free slots left. Talk to the organisers.',
				closed: "Turns can't be requested right now.",
				locked: "You can't ask for a turn yet.",
				mock: 'Test data: this turn is made up and not saved anywhere.'
			},
			pitch: {
				title: 'Final presentation',
				presenter: {
					heading: 'Who shows the QR',
					lead: 'Only one person in the team scans their QR in front of the jury. You choose who.',
					until: (day: string, time: string) => `You can change it until ${day} at ${time}.`,
					closed: "It can't be changed any more. If something's wrong, talk to the organisers.",
					none: "You haven't chosen yet. If you don't, we'll pick someone at random from those who checked in.",
					save: 'Save',
					saved: 'Saved.',
					errors: {
						'deadline-passed': 'The deadline has passed.',
						'not-a-member': "That person isn't in the team any more.",
						generic: "Couldn't save. Try again."
					} as Record<string, string>
				},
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
				showYou: 'Show your QR to the jury.',
				show: (name: string) => `${name} shows their QR to the jury.`,
				who: (name: string) => `Showing the QR: ${name}`,
				whoYou: "You're showing the QR.",
				done: 'You have presented. Well done!',
				skipped: 'The jury skipped your turn. Talk to the organisers.',
				qr: 'Open my QR',
				mock: 'Test data: this schedule is made up and not saved anywhere.'
			}
		}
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
