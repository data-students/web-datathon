/**
 * Catalan copy for the public site — the event's own language, and the language
 * the approved comp is written in.
 *
 * Copy is taken from templates/LANDING_PAGE.png verbatim except where the comp
 * states something that is not true of this edition. Those corrections are
 * marked `FIXED:` so nobody silently reverts them to match the image.
 */

export const ca = {
	meta: {
		title: 'Datathon FME 2026 — 48 hores de dades a Barcelona',
		description:
			"Sisena edició de la Datathon FME. Un cap de setmana, 3 reptes reals d'IA i ciència de dades a la Facultat de Matemàtiques i Estadística de la UPC. Gratuït.",
		skip: 'Salta al contingut principal'
	},

	nav: {
		home: 'Inici',
		sponsors: 'Patrocinadors',
		schedule: 'Horari',
		about: 'Nosaltres',
		contribute: 'Contribuir',
		volunteers: 'Voluntaris',
		faq: 'FAQ',
		contact: 'Contacte',
		register: 'Inscriu-te!', // FIXED: comp reads "Inscriuret"
		dashboard: 'Ves al Dashboard',
		openMenu: 'Obre el menú',
		closeMenu: 'Tanca el menú',
		searchLabel: 'Cerca a les preguntes freqüents'
	},

	hero: {
		// The first thing a returning visitor needs: this is a different year.
		dateline: '6a edició · Barcelona · 14–15 novembre 2026',
		lede: "Connecta, innova i revoluciona el món de les dades fent ponts entre l'estratègia i la creativitat tècnica per redefinir la manera com entenem el món.",
		artAlt:
			'Superfície de dades animada: corbes de nivell turquesa i traces ambre sobre fons negre',
		stats: [
			{ value: '2000€', label: 'En Premis' },
			{ value: '+400', label: 'Participants' },
			{ value: 'Gratuït', label: 'Inscripció i participació' }
		]
	},

	statement: {
		lines: [
			'Marató de codi i creativitat.',
			'48 hores, 3 reptes, 1 objectiu:',
			'transformar dades en solucions reals.'
		]
	},

	// The comp shows the 2025 logo wall with no label. The 2026 roster is not
	// closed, so the label says which edition these companies backed.
	sponsors: {
		label: 'Ens van fer costat el 2025',
		alt: (name: string) => `Logotip de ${name}`
	},

	factsheet: {
		kicker: 'FITXA TÈCNICA',
		lead: "La Datathon FME és la competició de cap de setmana on resoldreu problemes de l'entorn real utilitzant IA, machine learning i ciència de dades. Tot combinat amb tallers, desconnexió i pur networking.",
		aside:
			"El primer pas és crear el teu compte. Abans de res, necessitem que t'enregistris a la plataforma per poder gestionar la teva participació i el teu equip.",
		asideCta: 'Crear Usuari',
		where: {
			title: 'On?',
			primary: 'Facultat de Matemàtiques i Estadística (FME–UPC)',
			secondary: 'C/ Pau Gargallo 14, Barcelona.',
			mapAlt: "Mapa de la zona del Campus Sud de la UPC, amb l'FME marcada"
		},
		when: {
			title: 'Quan?',
			primary: "Un cap de setmana, 48 hores d'immersió total.",
			secondary: '14 i 15 de novembre de 2026', // FIXED: comp reads 15–16, and 2025 in its FAQ
			monthLabel: 'Novembre 2026',
			weekdays: ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'],
			selectedLabel: (d: string) => `${d} de novembre de 2026, dia de l'esdeveniment`
		},
		who: {
			title: 'Qui?',
			primary: 'Obert a qualsevol entusiasta del món de les dades.',
			secondary: 'Universitaris i graduats recents'
		}
	},

	video: {
		lead: 'Vídeo,',
		accent: "Resum de l'última edició!",
		play: "Reprodueix el resum de l'edició anterior",
		posterAlt: "Sala d'actes plena durant la presentació dels reptes de l'edició anterior"
	},

	sections: {
		schedule: {
			n: '01',
			title: 'Horari',
			body: "No et perdis cap detall del cap de setmana. Consulta aquí totes les activitats, tallers i lliuraments programats per esprémer l'experiència al màxim.",
			cta: 'Descarregar Horari', // FIXED: comp reads "Descargar", which is Spanish
			ctaPending: 'Disponible properament',
			// No hours are decided yet, so the panel commits to none. What it can say
			// honestly is what the weekend is made of — every line below is a fact
			// already in PRODUCT.md — and that the timings are still being closed.
			panel: {
				status: 'Programa en construcció',
				duration: '48 h',
				span: 'De dissabte 14 a diumenge 15 de novembre',
				listTitle: 'Què hi haurà',
				items: [
					'Obertura i presentació dels 3 reptes',
					'Tallers tècnics',
					'Mentoria durant tot el cap de setmana',
					'Activitats i networking',
					'Lliurament, presentacions i premis'
				],
				note: 'Estem tancant els horaris. Publicarem el programa complet en aquesta mateixa pàgina.'
			}
		},
		about: {
			n: '02',
			title: 'Sobre nosaltres',
			// FIXED: comp reads "cinquena edició"; this is the sixth.
			bodyBefore: "Som l'",
			bodyLink: "Associació d'Estudiants de Dades",
			bodyAfter:
				" i, colze a colze amb l'FME, impulsem la sisena edició de la Datathon. El nostre gran objectiu? Connectar el talent jove i fer créixer la ciència de dades dins l'ecosistema català. Si estàs estudiant Ciència i Enginyeria de Dades (o t'apassiona aquest món), aquest és el teu lloc. T'hi uneixes?",
			cta: 'Contactar',
			imageAlt: "Participants treballant amb codi en un portàtil durant l'esdeveniment"
		},
		contribute: {
			n: '03',
			title: 'Vols contribuir?',
			body: "Vols donar suport al talent jove en ciència de dades? Fes-te patrocinador de l'esdeveniment escrivint-nos un correu. A més, si tens qualsevol dubte o vols proposar-nos idees i suggeriments per a pròxims projectes, ens encantarà escoltar-te.",
			cta: 'Contactar',
			imageAlt: "Una organitzadora presentant des de l'atril de la Facultat de Matemàtiques i Estadística"
		},
		volunteer: {
			n: '04',
			title: 'Sigues Voluntari/a!', // FIXED: comp reads "Voluntai/a!"
			body: "Behind-the-data experience. Uneix-te a l'equip que fa possible la Datathon FME des de dins. Una oportunitat única per viure l'esdeveniment i connectar amb el 100% de la nostra comunitat de talent.",
			cta: 'Contactar',
			imageAlt: "Equip de voluntaris atenent participants a la taula d'acreditacions"
		}
	},

	midCta: {
		// FIXED: comp drops every accent and cedilla in this line.
		kicker: 'EL TEU CAP DE SETMANA DE TRANSFORMACIÓ DIGITAL COMENÇA AQUÍ',
		title: "Passa de l'anàlisi a l'impacte real",
		primary: 'Crear Usuari',
		secondary: 'Veure Estat'
	},

	faq: {
		lead: 'Preguntes',
		accent: 'Freqüents', // FIXED: comp reads "Frequesnts"
		search: 'Cerca per paraula clau…',
		expandAll: 'Veure tot',
		collapseAll: 'Plega-ho tot',
		empty: 'Cap pregunta coincideix amb',
		emptyHint: 'Prova amb una altra paraula, o escriu-nos directament.',
		results: (n: number) => (n === 1 ? '1 pregunta' : `${n} preguntes`)
	},

	contact: {
		title: 'Contacta amb nosaltres',
		body: "Tinguis la consulta que tinguis, estem aquí per respondre-te-la. Si ets un estudiant amb dubtes sobre les inscripcions, una empresa interessada a patrocinar-nos, o simplement vols fer-nos arribar idees per a pròxims esdeveniments, escriu-nos sense dubtar-ho.",
		channels: {
			general: 'Email General',
			sponsors: 'Email Patrocinadors',
			registrations: 'Email Inscripcions',
			office: 'Oficines'
		},
		form: {
			title: 'Formulari de contacte',
			subtitle: "Adreça'ns les teves dades per posar-nos en contacte",
			audience: 'A qui vols dirigir-te?',
			audiencePlaceholder: 'Selecciona la teva Direcció',
			audienceOptions: {
				general: 'Consulta general',
				sponsors: 'Patrocini',
				registrations: 'Inscripcions',
				volunteer: 'Voluntariat'
			},
			name: 'Nom complet', // FIXED: comp reads "Nom complert"
			email: 'E-mail',
			phone: 'Telèfon',
			message: 'Tens alguna pregunta?',
			optional: '(opcional)',
			submit: 'Envia',
			// No form endpoint exists in this SPA, so the button composes a real email
			// instead of pretending to POST somewhere.
			submitHint: "S'obrirà el teu client de correu amb el missatge redactat.",
			required: 'Aquest camp és obligatori',
			invalidEmail: 'Escriu una adreça de correu vàlida'
		}
	},

	footer: {
		follow: 'SEGUEIX-NOS',
		columns: {
			nav: 'NAVEGACIÓ', // FIXED: comp reads "NAVEGATION"
			about: 'SOBRE DATATHON',
			privacy: 'PRIVACITAT'
		},
		nav: { profile: 'Perfil', team: 'Equip', challenges: 'Reptes', qr: 'Codi QR' },
		about: {
			aboutUs: 'Qui som',
			volunteers: 'Voluntaris',
			contribute: 'Contribuir',
			aed: "Associació d'Estudiants de Dades"
		},
		// "Política de cookies" is on the comp but no such document exists; the three
		// below are the ones AED has actually published.
		privacy: {
			privacy: 'Política de privacitat',
			terms: "Condicions generals d'ús",
			legal: 'Avís legal'
		},
		social: { linkedin: 'LinkedIn', instagram: 'Instagram', youtube: 'YouTube' },
		wordmarkAlt: 'Datathon FME'
	}
};
