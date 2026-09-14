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
		imageAlt: 'A participant coding on a laptop at Datathon FME, with the name and dates of the edition'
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
		searchLabel: 'Search the frequently asked questions'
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
			'The first step is creating your account. Before anything else we need you registered on the platform so we can manage your entry and your team.',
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
		lead: 'Video,',
		accent: 'a recap of the last edition!',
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
			profile: 'Profile',
			team: 'Team',
			challenges: 'Challenges',
			qr: 'QR',
			verification: 'Verification status',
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

		phases: {
			label: 'HOW THE COMPETITION RUNS',
			position: (name: string) => `${name}, you are currently on step`,
			PROFILE: {
				lead: 'Welcome to the Datathon. Your next step is:',
				statement: 'We will take the Datathon one step at a time',
				step: 'Create your profile',
				hint: 'You have not sent us your application yet. Fill in the profile and send it.'
			},
			REVIEW: {
				lead: 'Welcome to the Datathon. Your next step is:',
				statement: 'Our team is reviewing your application. Want to edit your profile meanwhile?',
				step: 'Being verified',
				hint: 'Your application reached our team. You can keep editing your profile.'
			},
			TEAM: {
				lead: 'Time to form your group. Your next step is:',
				statement: 'You are verified. Now find the team you will build this with',
				step: 'Create or join a team',
				hint: 'Create a team, join one with a code, or ask us to place you in one.'
			},
			WAIT: {
				lead: 'Now you wait for the Datathon. Want to keep looking around?',
				statement: 'Everything is set, so now comes the hard part: waiting. Time to prepare',
				step: 'Wait for the competition',
				hint: 'All in order. Generate your QR so you have it ready on the day.'
			},
			COMPETE: {
				lead: 'The Datathon challenge starts now!',
				statement: 'Ready... Steady... Go!',
				step: 'Start the challenge',
				hint: 'Our team will ask for your personal QR at the door.'
			}
		},

		actions: {
			createProfile: 'Create profile',
			editProfile: 'Edit profile',
			verification: 'Verification status',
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

		verification: {
			title: 'Verification status',
			draft: {
				title: 'Profile not finished',
				body: 'You have not finished creating your profile, so our team cannot assess your application yet.',
				cta: 'Complete your profile'
			},
			pending: {
				title: 'Being verified',
				body: 'Our team is assessing your profile.',
				cta: 'Want to edit your profile?'
			},
			verified: {
				title: 'Account verified',
				body: 'Your profile has been verified.',
				cta: 'Want to edit your profile?'
			},
			rejected: {
				title: 'Application not accepted',
				body: 'We could not offer you a place this time. Write to us if you would like to know why.',
				cta: 'Write to us'
			},
			fields: { degree: 'Degree', university: 'University', course: 'Year' }
		},

		profile: {
			title: 'Profile',
			createTitle: 'Create profile',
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
			missingIntro: 'To send your application you still need to answer:',
			photo: {
				title: 'Profile picture',
				upload: 'Upload image',
				remove: 'Remove',
				help: 'PNG or JPG, up to 5 MB'
			}
		},

		team: {
			title: 'Team',
			status: {
				title: 'Team status',
				none: 'You are not part of a team yet',
				badgeNone: 'NO TEAM YET',
				badgeTeam: 'TEAM FORMED',
				badgeSolo: 'ENTERING ALONE',
				badgeRandom: 'AWAITING PLACEMENT',
				next: 'From here you can:',
				alternatives: 'You can also enter on your own, or ask us to place you in a random team.'
			},
			blocked: {
				inTeam: 'You are already in a team. Leave it first to choose another option.',
				solo: 'You are entered on your own. Undo that declaration to choose another option.',
				random: 'You asked to be placed in a team. Undo that declaration to choose another option.'
			},
			create: {
				title: 'Create a team',
				codeLabel: 'Team code',
				codeHelp: 'This is the code your teammates use to join.',
				copy: 'Copy code',
				copied: 'Code copied',
				nameLabel: 'Team name',
				namePlaceholder: 'Your team name',
				inviteLabel: 'Invite people',
				inviteHelp: (n: number) => (n === 1 ? '1 seat left' : `${n} seats left`),
				invitePlaceholder: 'Comma-separated addresses',
				sendInvites: 'Send invitations',
				invited: 'Invited',
				revoke: 'Cancel invitation',
				submit: 'Create team',
				full: 'The team is full'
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
				title: 'Entering alone',
				declare: 'I declare that I want to take part on my own',
				confirm: 'Confirm solo entry',
				help: 'This declaration keeps you out of the Datathon teams: you will compete individually.',
				nameLabel: 'Entry name',
				namePlaceholder: 'The name you will compete under',
				submit: 'Send'
			},
			random: {
				title: 'Random team placement',
				declare: 'I declare that I want to be placed in a random team',
				confirm: 'Confirm random placement',
				help: 'This declaration keeps you out of the Datathon teams: we will place you in a random one once the competition begins.',
				submit: 'Send'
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
				birthdate: {
					label: 'Date of birth',
					help: 'You must be 18 or over on the day of the event.'
				},
				gender: { label: 'Gender you identify with' },
				country: { label: 'Country', help: 'Two-letter code, for example ES.' },
				city: { label: 'City' },
				study_level: { label: 'Level of study you are doing RIGHT NOW' },
				email_academic: { label: 'University email' },
				university: { label: 'University' },
				university_other: { label: 'Which university?' },
				degree_raw: { label: 'Name of your degree' },
				study_year: { label: 'Current year' },
				first_hackathon: { label: 'Is this your first datathon or hackathon?' },
				skill_level: { label: 'Your programming and data science level' },
				motivation: { label: 'Why should you have a place?' },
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
				photo: { label: 'Profile picture', help: 'PNG or JPG, up to 5 MB.' },
				privacy_accepted_at: { label: 'I accept the {privacy} and the {terms}' },
				consent_catering: {
					label: 'I allow my dietary and accessibility needs to be shared with the catering company'
				},
				consent_image: {
					label: 'I allow my image to be used in event photographs and video'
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
				study_year: { '1': 'First', '2': 'Second', '3': 'Third', '4': 'Fourth', '5': 'Fifth' },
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
			requiredError: 'This answer is required',
			policy: { privacy: 'privacy policy', terms: 'terms of use' },
			optional: 'Optional'
		},

		login: {
			title: 'Sign in',
			lead: 'Sign in to finish your registration and follow where you stand.',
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
			none: 'No way in is configured. Set OAUTH_*_CLIENT_ID and OAUTH_*_CLIENT_SECRET, or PB_DEV_SEED, in .env.',
			back: 'Back to the home page'
		},
		common: {
			loading: 'Loading…',
			retry: 'Try again',
			error: 'Something went wrong',
			required: 'Required'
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
