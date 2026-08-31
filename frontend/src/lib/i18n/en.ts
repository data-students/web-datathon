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
		title: 'Datathon FME 2026 — 48 hours of data in Barcelona',
		description:
			'The sixth Datathon FME. One weekend, three real AI and data science challenges at the UPC School of Mathematics and Statistics in Barcelona. Free to enter.',
		skip: 'Skip to main content'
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

	hero: {
		dateline: '6th edition · Barcelona · 14–15 November 2026',
		lede: 'Connect, innovate and turn data on its head — bridging strategy and technical craft to redefine how we read the world.',
		artAlt: 'Animated data surface: turquoise contour lines and amber traces on black',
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
		lead: 'Datathon FME is the weekend-long competition where you solve real-world problems with AI, machine learning and data science — with workshops, downtime and proper networking around it.',
		aside:
			'The first step is creating your account. Before anything else we need you registered on the platform so we can manage your entry and your team.',
		asideCta: 'Create account',
		where: {
			title: 'Where?',
			primary: 'School of Mathematics and Statistics (FME–UPC)',
			secondary: 'C/ Pau Gargallo 14, Barcelona.',
			mapAlt: 'Map of the UPC South Campus area, with the FME marked'
		},
		when: {
			title: 'When?',
			primary: 'One weekend, 48 hours of total immersion.',
			secondary: '14–15 November 2026',
			monthLabel: 'November 2026',
			weekdays: ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'],
			selectedLabel: (d: string) => `${d} November 2026, event day`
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
			body: "Don't miss a thing. Every activity, workshop and submission deadline of the weekend will be listed here, so you can get the most out of it.",
			cta: 'Download schedule',
			ctaPending: 'Coming soon',
			panel: {
				status: 'Programme in progress',
				duration: '48 h',
				span: 'From Saturday 14 to Sunday 15 November',
				listTitle: "What's in it",
				items: [
					'Opening and the three challenge briefings',
					'Technical workshops',
					'Mentors on hand all weekend',
					'Activities and networking',
					'Submission, presentations and prizes'
				],
				note: 'We are still locking the timings. The full programme will be published on this page.'
			}
		},
		about: {
			n: '02',
			title: 'About us',
			bodyBefore: "We're the ",
			bodyLink: "Data Students' Association",
			bodyAfter:
				' and, side by side with the FME, we run the sixth edition of the Datathon. Our goal? Connect young talent and grow data science inside the Catalan ecosystem. If you study Data Science and Engineering — or the field simply grabs you — this is your place. Coming?',
			cta: 'Get in touch',
			imageAlt: 'Participants working through code on a laptop during the event'
		},
		contribute: {
			n: '03',
			title: 'Want to contribute?',
			body: 'Want to back young data science talent? Sponsor the event by dropping us an email. And if you have questions, ideas or suggestions for future projects, we would love to hear them.',
			cta: 'Get in touch',
			imageAlt: 'An organiser presenting from the lectern at the School of Mathematics and Statistics'
		},
		volunteer: {
			n: '04',
			title: 'Be a volunteer!',
			body: 'The behind-the-data experience. Join the team that makes Datathon FME happen from the inside — a rare way to live the event and meet every single person in our talent community.',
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
		body: "Whatever you need to ask, we're here to answer it. Whether you're a student unsure about registration, a company interested in sponsoring us, or you simply want to send us ideas for future events — write to us.",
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
			invalidEmail: 'Enter a valid email address'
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
