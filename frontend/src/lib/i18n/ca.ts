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
		title: 'Datathon FME 2026: 48 hores de dades a Barcelona',
		description:
			"Sisena edició de la Datathon FME. Un cap de setmana, 3 reptes reals d'IA i ciència de dades a la Facultat de Matemàtiques i Estadística de la UPC. Gratuït.",
		skip: 'Salta al contingut principal',
		imageAlt:
			"Participant programant en un portàtil durant la Datathon FME, amb el nom i les dates de l'edició"
	},

	// Stands in for a missing page, or for one that failed to render.
	errorPage: {
		notFound: {
			title: 'Aquí no hi ha res.',
			body: "Potser l'enllaç és antic, o s'hi ha colat alguna lletra de més."
		},
		failed: {
			title: 'Alguna cosa ha petat.',
			body: "No és culpa teva. Sovint n'hi ha prou amb tornar-ho a provar."
		},
		home: "Torna a l'inici",
		retry: 'Torna-ho a provar'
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
		register: 'Inscriu-te', // FIXED: comp reads "Inscriuret"
		dashboard: 'Ves al Dashboard',
		openMenu: 'Obre el menú',
		closeMenu: 'Tanca el menú',
		searchLabel: 'Cerca a les preguntes freqüents',
		language: 'Idioma'
	},

	// While registration is closed every sign-up button says this instead, and
	// leads to Instagram, where the opening will be announced.
	registration: {
		soon: 'Inscripcions aviat',
		soonHint: '(obre Instagram en una pestanya nova)',
		// Never the figure: the count is ours, the urgency is theirs.
		fewLeft: 'Queden poques places',
		fewLeftNudge: "Inscriu-te abans que s'esgotin",
		// Once the backend has gone to the waitlist (REGISTRATION_WAITLIST).
		waitlist: 'Places esgotades',
		waitlistNudge: "Apunta't a la llista d'espera",
		// The same ask where a button has little room: the nav.
		waitlistShort: "Llista d'espera",
		dismiss: "Amaga l'avís"
	},

	hero: {
		// The first thing a returning visitor needs: this is a different year.
		dateline: '6a edició · Barcelona · 14-15 novembre 2026',
		lede: 'Un cap de setmana per resoldre reptes reals amb dades, en equip.',
		artAlt:
			"Plànol animat de l'Eixample de Barcelona en perspectiva: la quadrícula oneja a la llunyania i s'aplana en illes amb xamfrà, travessades per la Diagonal, sobre fons negre",
		stats: [
			{ value: '+2000€', label: 'En Premis' },
			{ value: '+400', label: 'Participants' },
			{ value: 'Gratuït', label: 'Inscripció i participació' }
		]
	},

	statement: {
		lines: ['Un cap de setmana de codi.', '48 hores i 3 reptes', 'per resoldre amb dades reals.']
	},

	// The comp shows the logo wall with no label. Each lane is labelled so a
	// collaborator or a past partner is never read as a current sponsor; `label`
	// is for the single-lane strip.
	sponsors: {
		label: 'Patrocinadors i col·laboradors',
		sponsors: 'Patrocinadors',
		collaborators: 'Col·laboradors',
		alt: (name: string) => `Logotip de ${name}`
	},

	factsheet: {
		kicker: 'FITXA TÈCNICA',
		lead: 'La Datathon FME és una competició de cap de setmana: resols problemes reals amb IA, machine learning i ciència de dades. També hi ha tallers, estones per desconnectar i molta gent per conèixer.',
		aside:
			"Entra amb el teu compte i envia la sol·licitud d'inscripció. L'equip organitzador la revisarà abans de confirmar-te la plaça.",
		asideCta: 'Crear Usuari',
		asideWaitlist:
			"Les places s'han esgotat. Encara pots enviar la sol·licitud: entraràs a la llista d'espera i, si algú deixa la seva plaça, revisarem la teva.",
		asideSoon:
			"Les inscripcions obren aviat. Ho anunciarem a Instagram: segueix-nos i no te'n perdràs l'obertura.",
		asideSoonCta: 'Segueix-nos a Instagram',
		where: {
			title: 'On?',
			primary: 'Facultat de Matemàtiques i Estadística (FME-UPC)',
			secondary: 'C/ Pau Gargallo 14, Barcelona.',
			mapAlt: "Mapa de la zona del Campus Sud de la UPC, amb l'FME marcada"
		},
		when: {
			title: 'Quan?',
			primary: 'Un cap de setmana, 48 hores.',
			secondary: '14 i 15 de novembre de 2026', // FIXED: comp reads 15–16, and 2025 in its FAQ
			monthLabel: 'Novembre 2026',
			weekdays: ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'],
			selectedLabel: (d: string) => `${d} de novembre de 2026, dia de l'esdeveniment`,
			addToCalendar: 'Afegeix la Datathon FME al teu calendari'
		},
		who: {
			title: 'Qui?',
			primary: 'Per a tothom a qui li agradin les dades.',
			secondary: 'Universitaris i graduats recents'
		}
	},

	video: {
		accent: "Resum de l'última edició",
		play: "Reprodueix el resum de l'edició anterior",
		posterAlt: "Sala d'actes plena durant la presentació dels reptes de l'edició anterior"
	},

	sections: {
		schedule: {
			n: '01',
			title: 'Horari',
			body: 'Obertura, tallers, mentories, activitats de {missions} i entrega de premis: tot el cap de setmana, hora a hora.',
			cta: 'Descarregar Horari', // FIXED: comp reads "Descargar", which is Spanish
			// Printed from this panel by `scripts/schedule-pdf.mjs` into `static/`.
			file: '/horari-datathon-fme.pdf',
			panel: {
				label: 'Horari per dia',
				days: [
					{
						name: 'Dissabte',
						date: '14/11',
						items: [
							{ time: '8:30', what: 'Check-in al Vèrtex' },
							{ time: '9:00', what: 'Cerimònia inaugural i presentació dels reptes' },
							{ time: '10:30', what: "Excursió a l'FME" },
							{ time: '11:00', what: "Esmorzar a l'FME" },
							{ time: '12:00', what: 'GitHub 101' },
							{ time: '14:00', what: 'Dinar' },
							{ time: '15:00', what: 'Primer torn de xerrades', note: 'Qualcomm' },
							{ time: '16:00', what: 'Segon torn de xerrades', note: 'Innovamat' },
							{ time: '16:30', what: 'Activitat de realitat virtual (fins a les 19:00)' },
							{ time: '17:00', what: 'Snacks' },
							{ time: '19:00', what: 'Tercer torn de xerrades', note: 'Novartis' },
							{ time: '21:00', what: 'Sopar' },
							{ time: '22:00', what: 'Wikirace' },
							{ time: '0:00', what: 'Pica-pica de mitjanit' },
							{ time: '0:30', what: 'Karaoke' }
						]
					},
					{
						name: 'Diumenge',
						date: '15/11',
						items: [
							{ time: '9:00', what: 'Esmorzar' },
							{ time: '12:00', what: 'Últim avís per a les entregues' },
							{ time: '13:00', what: 'Dinar' },
							{ time: '14:00', what: 'Demos' },
							{ time: '17:00', what: "Deliberació del jurat i excursió a l'ETSEIB" },
							{ time: '17:30', what: 'Cerimònia de premis' },
							{ time: '18:30', what: 'Comiat' }
						]
					}
				]
			}
		},
		about: {
			n: '02',
			title: 'Sobre nosaltres',
			// FIXED: comp reads "cinquena edició"; this is the sixth.
			bodyBefore: "Som l'",
			bodyLink: "Associació d'Estudiants de Dades",
			bodyAfter:
				" i, amb l'FME, organitzem la sisena edició de la Datathon. Volem que el talent jove en dades es conegui i que la ciència de dades creixi a Catalunya. Si estudies Ciència i Enginyeria de Dades, o simplement t'agraden les dades, t'hi esperem.",
			cta: 'Contactar',
			imageAlt: "Participants treballant amb codi en un portàtil durant l'esdeveniment"
		},
		contribute: {
			n: '03',
			title: 'Vols contribuir?',
			body: "Vols donar suport al talent jove en ciència de dades? Escriu-nos per patrocinar l'esdeveniment. També ens pots escriure si tens dubtes o idees per a properes edicions.",
			cta: 'Contactar',
			imageAlt:
				"Una organitzadora presentant des de l'atril de la Facultat de Matemàtiques i Estadística"
		},
		volunteer: {
			n: '04',
			title: 'Sigues voluntari/a', // FIXED: comp reads "Voluntai/a!"
			body: "Uneix-te a l'equip que organitza la Datathon FME. Viuràs l'esdeveniment des de dins i coneixeràs tota la comunitat.",
			cta: 'Contactar',
			imageAlt: "Equip de voluntaris atenent participants a la taula d'acreditacions"
		}
	},

	midCta: {
		// The comp's slogan here was marketing filler; the dates say more.
		kicker: '14 I 15 DE NOVEMBRE · BARCELONA',
		title: 'Resol un repte real amb dades',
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
		body: 'Escriu-nos per al que necessitis: dubtes sobre la inscripció, patrocini o idees per a properes edicions.',
		channels: {
			general: 'Email General',
			sponsors: 'Email Patrocinadors',
			registrations: 'Email Inscripcions',
			office: 'Oficines'
		},
		form: {
			title: 'Formulari de contacte',
			subtitle: "Deixa'ns les teves dades i et respondrem",
			audience: 'A qui vols dirigir-te?',
			audiencePlaceholder: 'Tria a qui escrius',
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
			invalidEmail: 'Escriu una adreça de correu vàlida',
			// Shown after a valid submit: a mailto link opens nothing without a mail app.
			fallback: {
				title: "No s'ha obert el teu correu?",
				body: (to: string) =>
					`Obre el missatge ja redactat on facis servir el correu, o copia'l i envia'l a ${to}.`,
				gmail: 'Obre a Gmail',
				outlook: 'Obre a Outlook',
				copy: 'Copia el missatge',
				copied: 'Copiat!',
				to: 'Per a',
				subject: 'Assumpte'
			}
		}
	},

	/**
	 * The logged-in participant area.
	 *
	 * Copy follows the comps in `.templates/registered/`, which are written in
	 * Catalan with a number of Spanish-inflected slips — "solicitud", "mentres",
	 * "aixó", "seguent", "esta", "unirte". Those are corrected here and marked
	 * `FIXED:`, the same convention the landing copy uses. Nothing is invented:
	 * where the comp shows a control with no destination (the schedule download,
	 * the photo drive, the search box, "Report"), it is absent rather than dead.
	 */
	portal: {
		nav: {
			landmark: 'Àrea de participant',
			dashboard: 'Inici',
			profile: 'Perfil',
			team: 'Equip',
			qr: 'QR',
			missions: 'Data Missions',
			vr: 'Realitat virtual',
			/** A nav item drawn with a lock, named for a screen reader. */
			locked: (label: string) => `${label} (bloquejat)`,
			/** Names the menu behind the name chip, for a screen reader. */
			accountMenu: 'El teu compte',
			openMenu: 'Obre el menú',
			closeMenu: 'Tanca el menú',
			logout: 'Tanca la sessió', // FIXED: comp reads the English "Log out"
			groups: {
				profile: 'PERFIL',
				account: 'COMPTE', // FIXED: comp reads "ACCOUNT"
				language: 'IDIOMA', // FIXED: comp reads "LENGUAGE" (sic)
				settings: 'AJUSTOS' // FIXED: comp reads "SETTINGS"
			}
		},

		account: {
			verified: 'COMPTE VERIFICAT', // FIXED: comp reads "CONTA VERIFICADA"
			unverified: 'COMPTE NO VERIFICAT',
			rejected: 'SOL·LICITUD NO ACCEPTADA',
			withdrawn: 'PLAÇA ALLIBERADA'
		},

		greeting: (name: string) => `Hola ${name}!`,
		greetingAnonymous: 'Hola!',
		teamLine: (name: string) => `EQUIP: ${name}`,

		/** The five steps of the competition, in order. */
		phases: {
			label: 'PROCÉS DE LA COMPETICIÓ',
			PROFILE: {
				// FIXED: "Benvingut a la Datathon el teu seguent pas es:"
				// The comp said "crear el teu perfil", which hid that somebody reads it.
				statement: "Tot comença aquí: explica'ns qui ets i envia'ns la sol·licitud.",
				step: 'Envia la teva sol·licitud'
			},
			// Not a step of its own: it stands where REVIEW does, with other words.
			WAITLIST: {
				statement:
					"Les places s'han esgotat, però ja ets a la llista d'espera. Si se n'allibera alguna, t'escriurem.",
				step: "A la llista d'espera"
			},
			REVIEW: {
				statement: "L'equip està revisant la teva sol·licitud. Vols editar el perfil mentrestant?", // FIXED: "esta revisant … mentres tant"
				step: 'En procés de verificació' // FIXED: comp reads "Procés de Vericiat" (sic)
			},
			TEAM: {
				// FIXED: "Moment crear el grup per la Datathon"
				statement: 'Ja estàs verificat/da. Ara toca formar equip.', // FIXED: "Verifica/da! Moment de unirse a l'equip amb el que fer aixó possible"
				step: 'Crea un equip o uneix-te a un altre'
			},
			WAIT: {
				statement: 'Ja està tot llest. Ara només queda esperar el dia.', // FIXED: "esta tot llest toca el mes dificil, esperar"
				step: 'Espera la competició'
			},
			COMPETE: {
				statement: 'Ja hi som. Comença la Datathon.',
				step: 'Comença el repte'
			}
		},

		/** Giving up a place. Final, so it asks once before it goes. */
		withdraw: {
			ask: 'Ja no pots venir?',
			link: 'Renuncia a la plaça',
			title: 'Segur que vols renunciar a la plaça?',
			body: "No hi ha marxa enrere: sortiràs del teu equip i la plaça passarà a algú de la llista d'espera. Gràcies per avisar-nos.",
			confirm: 'Sí, renuncio a la plaça',
			cancel: 'Millor no',
			busy: 'Renunciant…',
			failed: 'No hem pogut registrar la renúncia. Torna-ho a provar o escriu-nos a {email}.',
			done: "Has renunciat a la plaça. Gràcies per avisar-nos: algú de la llista d'espera la podrà aprofitar."
		},

		actions: {
			createProfile: 'Enviar la sol·licitud',
			editProfile: 'Editar perfil',
			team: 'Crear o unir-me a un equip',
			teamStatus: "Estat de l'equip",
			generateQr: 'Generar QR',
			goToQr: 'Anar al QR'
		},

		logistics: {
			title: 'Full de ruta i logística',
			intro:
				"On és, quan comença i què passa a cada hora. Descarrega't l'horari al mòbil: el dia de l'esdeveniment el tindràs a mà encara que la wifi falli.",
			map: {
				title: 'Mapa',
				body: 'Facultat de Matemàtiques i Estadística (UPC)',
				action: 'Anar-hi'
			}
		},

		profile: {
			title: 'Perfil',
			createTitle: "Sol·licitud d'inscripció",
			stepOf: (n: number, total: number) => `Pas ${n} de ${total}`,
			teamIntro:
				"Veniu en grup? Crea l'equip i passa el codi als teus companys, o uneix-te al seu amb el codi que et donin. És opcional: també ho pots fer més endavant des de la pàgina Equip.",
			back: 'Enrere',
			next: 'Següent',
			submit: 'Enviar la sol·licitud',
			submitWaitlist: "Apuntar-me a la llista d'espera",
			waitlistNotice:
				"Les places s'han esgotat. Si envies la sol·licitud ara, entraràs a la llista d'espera: si algú deixa la seva plaça, revisarem la teva com qualsevol altra.",
			save: 'Desar els canvis',
			saving: 'Desant…',
			saved: 'Canvis desats',
			submitting: 'Enviant…',
			incomplete: (n: number) =>
				n === 1 ? 'Falta 1 resposta obligatòria' : `Falten ${n} respostes obligatòries`,
			missingIntro: 'Per enviar la sol·licitud has de respondre:'
		},

		team: {
			title: 'Equip',
			// Veure qui ve amb qui ajuda, però no és una promesa: cada sol·licitud
			// es decideix per separat.
			groupsNote:
				'Intentarem que els equips entrin sencers, però no ho podem garantir: revisem cada sol·licitud per separat.',
			status: {
				title: "Estat de l'equip",
				none: 'Encara no tens equip',
				badgeNone: 'SENSE EQUIP',
				badgeTeam: 'EQUIP FORMAT',
				badgeSolo: 'PARTICIPACIÓ INDIVIDUAL',
				next: 'A continuació pots:',
				alternatives: "Si encara no tens equip, també pots inscriure't pel teu compte."
			},
			blocked: {
				inTeam: "Ja formes part d'un equip. Surt-ne primer si vols una altra opció.",
				// Per a qui lidera, "sortir" vol dir desfer l'equip i treure'n tothom.
				// El missatge ho diu, perquè el botó que ho fa és a l'altra targeta.
				withdrawn: 'Has renunciat a la plaça, així que ja no pots formar part de cap equip.',
				leading: "Lideres un equip. L'has de desfer abans de triar una altra opció.",
				solo: "T'has inscrit sense equip. Desfés-ho per triar una altra opció.",
				rejected:
					"Aquesta vegada no t'hem pogut oferir plaça, així que no pots formar ni unir-te a cap equip."
			},
			create: {
				title: 'Crear equip',
				codeLabel: "Codi d'equip",
				codeHelp: "Passa aquest codi als teus companys perquè s'hi uneixin.",
				copy: 'Copiar codi',
				copied: 'Codi copiat',
				nameLabel: "Nom de l'equip",
				namePlaceholder: 'El nom del teu equip',
				submit: 'Crear equip'
			},
			join: {
				title: 'Unir-me a un equip',
				label: "Introdueix el codi d'equip",
				placeholder: 'ex: a3k9z',
				submit: 'Unir-me',
				errors: {
					'not-found': 'No hi ha cap equip amb aquest codi',
					'already-member': "Ja formes part d'aquest equip",
					full: 'Aquest equip ja és ple',
					shape: 'Un codi té cinc lletres o xifres'
				}
			},
			/* The FAQ's own answer to "what if I have no team?", because it is the
			   true one and people have already read it on the way in. */
			solo: {
				title: 'Encara no tens equip?',
				declare: "Cap problema. Pots inscriure't individualment.",
				help: 'Podràs formar equip amb altres participants més endavant, des de la pàgina Equip.',
				confirm: "Inscriure'm sense equip"
			},
			mine: {
				codeLabel: "Codi d'equip",
				nameLabel: "Nom de l'equip",
				rename: 'Canviar el nom',
				renameSave: 'Desar',
				renamed: "S'ha canviat el nom de l'equip",
				membersLabel: 'Membres',
				seats: (taken: number, total: number) => `${taken} de ${total} places ocupades`,
				you: 'Tu',
				free: 'Plaça lliure',
				// Una sol·licitud aprovada però no enviada es llegeix com a pendent:
				// l'equip no ho sap abans que la persona.
				states: {
					verified: 'Plaça confirmada',
					pending: 'Pendent de revisió',
					rejected: 'Sense plaça'
				},
				// Qui s'ha unit amb el codi però encara no ha omplert el formulari no
				// té nom que ensenyar. No es cau al correu.
				unnamed: 'Membre pendent de registre',
				leaderNote: "Ets qui ha creat l'equip",
				leave: "Sortir de l'equip",
				disband: "Desfer l'equip",
				confirmLeave: "Segur que vols sortir de l'equip?",
				remove: 'Treure',
				removed: "S'ha tret del grup",
				confirmRemove: (name: string) => `Treure ${name} del grup?`,
				shareCode: (n: number) =>
					n === 1
						? "Queda 1 plaça. Passa el codi a qui vulguis que s'hi uneixi."
						: `Queden ${n} places. Passa el codi a qui vulguis que s'hi uneixi.`,
				confirmDisband: "Desfer l'equip el treu a tothom. Segur?"
			},
			cancel: 'Cancel·lar',
			undo: 'Desfer la declaració'
		},

		qr: {
			title: 'QR',
			personal: 'QR personal',
			body: "Ensenya'l a l'entrada, a cada activitat de {missions} i a la presentació final.",
			expiry: 'Caduca cada 15 minuts i es renova sol. Si no funciona, recarrega la pàgina.',
			alt: "Codi QR personal per al control d'accés"
		},

		/**
		 * The registration form's words. Keyed by the field `name` in
		 * `$lib/config/registration.ts`, so the shape of the form and the reading
		 * of it can never drift.
		 *
		 * `options` reads the stored enum values. Without it a participant is asked
		 * to pick between PREFER_NOT_TO_SAY and NON_BINARY, which is the database
		 * talking, not the event.
		 */
		form: {
			sections: {
				personal: 'Informació personal',
				academic: 'Perfil acadèmic',
				experience: 'Experiència i enllaços',
				logistics: 'Preferències i logística',
				team: 'Equip',
				consents: 'Consentiments'
			},

			// Under a consent that was given when the application was sent.
			consentLocked: (email: string) =>
				`Ho vas acceptar en enviar la sol·licitud. Si vols retirar-ho, escriu-nos a ${email}.`,

			fields: {
				name: { label: 'Nom i cognoms' },
				birthdate: { label: 'Data de naixement' },
				gender: { label: "Gènere amb què t'identifiques" },
				country: { label: 'País', help: 'Escriu les primeres lletres i tria de la llista.' },
				city: { label: 'Ciutat' },
				study_level: { label: "Nivell d'estudis que estàs cursant ARA MATEIX" },
				email_academic: { label: 'Correu universitari' },
				university: { label: 'Universitat' },
				university_other: { label: "Nom del teu centre d'estudis" },
				degree_raw: { label: 'Nom dels teus estudis' },
				study_year: { label: 'Curs actual' },
				first_hackathon: { label: 'És la teva primera datathon o hackathon?' },
				skill_level: { label: 'Quin és el teu nivell de programació i ciència de dades?' },
				motivation: {
					label: 'Per què hauries de tenir una plaça?',
					help: 'Escriu-ho amb les teves paraules. Busquem respostes sinceres i personals: si us plau, no facis servir IA per redactar-la.'
				},
				cv: { label: 'CV', help: 'Només PDF.' },
				linkedIn: { label: 'LinkedIn' },
				github: { label: 'GitHub' },
				projects: {
					label: "Projectes de ciència de dades o d'IA",
					help: 'Un enllaç a GitHub és ideal.'
				},
				shirt_size: { label: 'Talla de samarreta' },
				diet: { label: 'Restriccions alimentàries' },
				dietary_notes: { label: 'Res més sobre la teva dieta?' },
				accessibility_notes: { label: "Necessitats d'accessibilitat" },
				heard_about: { label: 'Com has conegut la Datathon?' },
				heard_about_other: { label: 'On la vas conèixer?' },
				comments: { label: 'Comentaris' },
				privacy_accepted_at: { label: 'Accepto la {privacy} i les {terms}' },
				consent_catering: {
					label:
						"Autoritzo que les meves necessitats alimentàries i d'accessibilitat es comparteixin amb el càtering"
				},
				image_notice: {
					label:
						'Durant la Datathon hi haurà fotògrafs i es gravarà vídeo. Les imatges es ' +
						"publicaran als canals de l'AED i de la Datathon, i poden incloure els " +
						'patrocinadors. Si prefereixes no aparèixer-hi, o vols que en retirem una de ' +
						'concreta, escriu-nos a {contact}: pots fer-ho abans o després de ' +
						"l'esdeveniment."
				},
				consent_cv_sponsors: {
					label: 'Autoritzo que el meu CV es comparteixi amb els patrocinadors'
				}
			},

			options: {
				gender: {
					WOMAN: 'Dona',
					MAN: 'Home',
					NON_BINARY: 'No binari',
					PREFER_NOT_TO_SAY: 'Prefereixo no dir-ho'
				},
				study_level: {
					BATXILLERAT: 'Batxillerat',
					FP_CFGS: 'Cicle formatiu de grau superior',
					GRAU: 'Grau',
					MASTER: 'Màster',
					PHD: 'Doctorat',
					RECENT_GRADUATE: 'Graduat/da recentment'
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
					OTHER: 'Una altra'
				},
				study_year: {
					'1': 'Primer',
					'2': 'Segon',
					'3': 'Tercer',
					'4': 'Quart',
					'5': 'Cinquè',
					'6': 'Sisè'
				},
				first_hackathon: { YES: 'Sí', NO: 'No' },
				shirt_size: { XS: 'XS', S: 'S', M: 'M', L: 'L', XL: 'XL', XXL: 'XXL' },
				diet: {
					VEGETARIAN: 'Vegetariana',
					VEGAN: 'Vegana',
					'GLUTEN-FREE': 'Sense gluten',
					'DAIRY-FREE': 'Sense lactis',
					'LACTOSE-FREE': 'Sense lactosa',
					'NUT-FREE': 'Sense fruits secs',
					'SEAFOOD-FREE': 'Sense marisc'
				},
				heard_about: {
					PREVIOUS_EDITION: 'Una edició anterior',
					SOCIAL_MEDIA: 'Xarxes socials',
					UNIVERSITY: 'La universitat',
					FRIENDS: 'Amistats',
					POSTERS: 'Cartells',
					OTHER: 'Una altra via'
				}
			},

			date: { day: 'Dia', month: 'Mes', year: 'Any' },
			none: '-',
			/* Read by every file question, not only the one that used to be a photo. */
			file: { upload: 'Puja un fitxer', remove: 'Treu-lo' },
			searchCountry: 'Escriu per buscar',
			noMatches: 'Cap resultat',
			requiredError: 'Aquesta resposta és obligatòria',
			/* What the server refused, named answer by answer. Its own wording
			   follows, because "Failed to update record." on its own told an
			   applicant with a finished form nothing they could act on. */
			rejected: 'El servidor no ha acceptat aquestes respostes:',
			/* The client gives up after a deadline, because a dropped connection
			   never rejects on its own. Without this the button simply stayed on
			   "Enviant…" and the applicant had no way to know it was over. */
			timedOut:
				"El servidor no ha respost a temps. Comprova la connexió i torna-ho a provar: les teves respostes no s'han perdut.",
			/* The readings of the two documents the consent links to. They are
			   placeholders in the consent label rather than a fixed sentence, so each
			   language keeps its own word order. */
			policy: { privacy: 'política de privacitat', terms: "condicions d'ús" },
			optional: 'Opcional'
		},

		/**
		 * The door into the participant area.
		 *
		 * The comps do not cover this screen, so it inherits the portal's language
		 * rather than inventing one: the same wash, the same card, the same
		 * controls.
		 */
		login: {
			title: 'Inscriu-te',
			lead: "Entra amb el compte que ja tens, sense contrasenyes noves. Només farem servir el teu correu per escriure't.",
			photoAlt: "Participants de la Datathon treballant amb els portàtils en una aula de l'FME",
			loading: 'Carregant les opcions...',
			withProvider: (name: string) => `Entra amb ${name}`,
			unreachable: 'No hem pogut contactar amb el servidor.',
			failed: 'No hem pogut completar l’accés. Torna-ho a provar.',
			closed: "Has tancat la finestra abans d'acabar. Torna-ho a provar quan vulguis.",
			wrongPassword: 'El correu o la contrasenya no són correctes.',
			// Password login is open only while PB_DEV_SEED is on, and the server is
			// what says so. Labelling it keeps nobody guessing why it is here.
			devTitle: 'Accés de desenvolupament',
			devNote:
				'El servidor té obert el login per contrasenya (PB_DEV_SEED). No estarà disponible en producció.',
			email: 'Correu',
			password: 'Contrasenya',
			submit: 'Entra',
			submitting: 'Entrant...',
			none: "No hi ha cap manera d'entrar configurada. Defineix OAUTH_*_CLIENT_ID i OAUTH_*_CLIENT_SECRET, o PB_DEV_SEED, al fitxer .env."
		},

		/**
		 * The staff door. English-only in spirit — staff tooling still is — but
		 * keyed like everything else, so the pass that makes the admin screens
		 * bilingual is an edit here rather than a rewrite of the markup.
		 */
		adminLogin: {
			title: 'Accés staff',
			lead: "Aquesta porta és per a l'organització. T'enviarem un codi d'un sol ús al teu correu.",
			sent: (email: string) => `Hem enviat un codi a ${email}. Caduca de seguida.`,
			email: 'Correu de staff',
			send: 'Envia el codi',
			sending: 'Enviant…',
			code: "Codi d'un sol ús",
			verify: 'Entra',
			verifying: 'Comprovant…',
			changeEmail: 'Fes servir un altre correu',
			sendFailed: 'No hem pogut enviar el codi. Comprova l’adreça.',
			codeFailed: 'El codi no és correcte o ja ha caducat.',
			participantDoor: 'Ets participant? Entra per aquí'
		},
		common: {
			loading: 'Carregant…',
			retry: 'Torna-ho a provar',
			error: 'Alguna cosa no ha anat bé',
			required: 'Obligatori'
		},

		/**
		 * Data Missions. The rules (order, prerequisites, times) live in
		 * lib/missions/missions.ts; only the words are here, keyed by mission id.
		 */
		missions: {
			title: 'Data Missions',
			/** Shown instead of the game to anybody without a confirmed place. */
			locked: {
				title: 'Encara no hi pots jugar',
				// "Encara" promises a later that a turned-down application will not get.
				titleRejected: 'No hi tens accés',
				intro:
					"Data Missions és el joc de la Datathon: fes activitats durant el cap de setmana, desbloqueja l'Eixample i guanya premis.",
				draft:
					"És només per a qui té plaça. Envia'ns la sol·licitud i, quan la verifiquem, s'obrirà.",
				review: "Estem revisant la teva sol·licitud. Quan estiguis verificat/da, s'obrirà.",
				rejected: 'És només per a les persones amb plaça en aquesta edició.'
			},
			discord: {
				lead: "Segueix el nostre Discord per no perdre't res del cap de setmana:",
				link: 'entra-hi'
			},
			progress: {
				title: 'El teu progrés',
				count: (done: number, total: number) => `${done} de ${total} fetes`,
				// The levels on the bar: the short name under each mark, and what a
				// screen reader hears about the ones reached.
				levels: 'Nivells',
				reached: 'assolit',
				current: 'el teu nivell',
				nextTier: (left: number, tier: string) => `${left} més i ets ${tier}`,
				prizeRule:
					"Un sol premi, el del teu nivell. Es recull al final, a l'estand de premis, amb el teu QR.",
				prizeClaimed: (tier: string) => `Ja tens el teu premi: ${tier}.`
			},
			// Always on, never behind a flag. Only the web says it: no email or
			// Discord post carries it. No talk times here: they can move.
			talkNotice: "Per recollir els premis has d'anar com a mínim a una de les tres xerrades.",
			mapTitle: "Desbloqueja l'Eixample",
			slogan: {
				lead: 'Participa a les activitats i guanya premis.',
				steps: 'Escaneja · Participa · Desbloqueja · Guanya.'
			},
			map: "Mapa de missions de l'Eixample",
			tileLabel: (code: string, name: string, state: string) => `Missió ${code}: ${name}, ${state}`,
			listTitle: 'Totes les missions',
			detail: {
				kicker: (code: string) => `Missió ${code}`,
				what: 'Què has de fer',
				done: 'Feta. Compta per al teu nivell.',
				open: "Ja hi pots anar. Ensenya el teu QR a l'organització perquè l'activitat compti per a Data Missions.",
				scheduled: (day: string, time: string) => `S'obre ${day} a les ${time}.`,
				inactive: 'Ara mateix està aturada. Torna-hi més tard.',
				qr: 'Obre el meu QR'
			},
			// `short` is the label inside the map tile: it has to fit a ~44 px tile
			// at 360 px, so a long name gets a shorter one.
			items: {
				checkin: {
					name: 'Check-in',
					short: 'Check-in',
					desc: "Fes el check-in quan arribis al Vèrtex i recull l'acreditació."
				},
				github: {
					name: 'GitHub 101',
					short: 'GitHub',
					desc: 'Taller pràctic de Git i GitHub per posar a punt el control de versions del teu equip.'
				},
				xerrada1: {
					name: 'Xerrada 1',
					short: 'Xerr. 1',
					desc: "Primera xerrada, a càrrec de Qualcomm, a l'auditori."
				},
				xerrada2: {
					name: 'Xerrada 2',
					short: 'Xerr. 2',
					desc: "Segona xerrada, a càrrec d'Innovamat."
				},
				xerrada3: {
					name: 'Xerrada 3',
					short: 'Xerr. 3',
					desc: 'Tercera xerrada, a càrrec de Novartis.'
				},
				vr: {
					name: 'VR Experience',
					short: 'VR',
					desc: "És una competició: posa't les ulleres i fes la millor puntuació possible. El staff apunta els punts de cada franja."
				},
				wikirace: {
					name: 'Wikirace',
					short: 'Wikirace',
					desc: "També és una competició: vés d'un article de la Viquipèdia a un altre fent els mínims salts possibles, contra altres participants."
				},
				snack: {
					name: 'Midnight snack',
					short: 'Snack',
					desc: 'Carrega piles amb el midnight snack a la zona de menjador.'
				},
				karaoke: {
					name: 'Karaoke',
					short: 'Karaoke',
					desc: 'Canta sol o amb el teu equip per desconnectar una estona.'
				},
				presentacions: {
					name: 'Presentació final',
					short: 'Presentació',
					desc: "Presenta el projecte del teu equip davant del jurat. Quan us toqui, ensenya el teu QR a l'organització."
				},
				ceremonia: {
					name: 'Cerimònia final',
					short: 'Cerimònia',
					desc: 'Anunci dels equips guanyadors i entrega dels premis de la Datathon.'
				}
			},
			bonus: 'Bonus',
			status: {
				done: 'Feta',
				open: 'Oberta',
				scheduled: 'Programada',
				inactive: 'Aturada'
			},
			tiers: {
				explorer: 'Data Explorer',
				runner: 'Data Runner',
				master: 'Data Master'
			},
			/** Under the marks of the progress bar, where "Data" does not fit at 360 px. */
			tiersShort: {
				explorer: 'Explorer',
				runner: 'Runner',
				master: 'Master'
			}
		},
		/** Turns: the VR's 16 headsets and, later, the final presentations. */
		tickets: {
			vr: {
				heading: 'El teu torn',
				open: 'Ja ha començat: hi entres a la teva franja.',
				intro:
					"Hi ha 16 places per franja. Tria la teva hora: si vols anar amb amics, poseu-vos d'acord i agafeu la mateixa.",
				once: "Un sol torn per persona. Pots canviar d'hora fins que comenci la teva franja.",
				request: "Dona'm la primera lliure",
				slot: (day: string, from: string, to: string) => `${day}, de ${from} a ${to}`,
				window: (from: string, until: string) => `Vine a la VR entre les ${from} i les ${until}.`,
				prizes: 'Això només afecta la VR: compta per al teu nivell com qualsevol altra missió.',
				inMinutes: (n: number) =>
					n <= 1 ? "Comença d'aquí a un minut." : `Comença d'aquí a ${n} minuts.`,
				inHours: (h: number, min: number) => `Comença d'aquí a ${h} h ${min} min.`,
				now: "És el teu torn. Ensenya el QR a l'entrada de la VR.",
				missed: "T'has perdut la franja. Parla amb l'organització.",
				cancelled: "El teu torn s'ha anul·lat. Si és un error, parla amb l'organització.",
				used: 'Torn fet.',
				full: "Ja no queden franges lliures. Parla amb l'organització.",
				closed: 'Ara mateix no es poden demanar torns.',
				locked: 'Ja has fet la VR: no cal demanar torn.',
				hours: 'Tria hora',
				change: "Canvia d'hora",
				free: (n: number) =>
					n === 0 ? 'Plena' : n === 1 ? '1 plaça lliure' : `${n} places lliures`,
				yours: 'La teva',
				noHours: 'Ja no queda cap franja per triar.',
				moved: "Fet. T'hem canviat d'hora.",
				taken: "Algú ha agafat l'última plaça abans que tu. Tria una altra hora.",
				unavailable: "Aquesta franja ja no es pot triar. Tria'n una altra.",
				fixed: "El teu torn ja no es pot canviar. Parla amb l'organització."
			},
			pitch: {
				title: 'Presentació final',
				everyone:
					'Cadascú que presenti ensenya el seu QR al jurat: així us compta la missió 10 de {missions}.',
				unpublished:
					"L'ordre de les presentacions encara no s'ha publicat. Quan surti, el veureu aquí.",
				noTurn:
					"El vostre equip no té torn de presentació. Si és un error, parleu amb l'organització.",
				jury: (label: string, room: string) => (room ? `${label} · ${room}` : label),
				planned: 'Hora prevista',
				expected: 'Ara previst a',
				onTime: "Aneu a l'hora.",
				late: (min: number) => `Hi ha uns ${min} minuts de retard.`,
				ahead: (n: number) => `Queden ${n} grups davant vostre.`,
				one: 'Només queda 1 grup davant vostre: aneu cap a la sala.',
				now: 'Us toca!',
				show: 'Ensenyeu el QR al jurat, cadascú el seu.',
				done: 'Ja heu presentat. Bona feina.',
				unconfirmed:
					"Pendent de confirmació: el vostre torn ha començat, però encara no s'ha escanejat cap QR de l'equip.",
				meScanned: 'Fet: ja consta que has presentat.',
				meMissing:
					'Encara no consta que hagis presentat. Si ja ho has fet, ensenya el QR al jurat.',
				skipped: "El jurat ha passat el vostre torn. Parleu amb l'organització.",
				qr: 'Obre el meu QR',
				extra: {
					side: 'Ronda de la side challenge',
					promoted: "Torn extra: el jurat de l'AED us ha fet pujar",
					lead: 'Torneu a presentar en aquesta altra sala.'
				},
				challenge: {
					heading: 'El vostre challenge',
					intro:
						"Trieu el challenge on participeu: decideix el jurat i la sala on presentareu. El pot triar o canviar qualsevol de l'equip, fins que es tanqui.",
					until: (when: string) => `Teniu fins ${when}.`,
					choose: 'Tria',
					chosen: 'Triat',
					full: 'Ple',
					chosenNote: (when: string) => `Qualsevol de l'equip el pot canviar fins ${when}.`,
					finalNote: "Ja no es pot canviar. Si no és el vostre, parleu amb l'organització.",
					closedNow: "Ja s'ha tancat. Parleu amb l'organització.",
					fullNow: 'Aquest challenge ja és ple. Trieu-ne un altre.',
					noneClosed:
						"No teniu challenge i ja no es pot triar. Parleu amb l'organització per poder presentar."
				},
				registration: {
					heading: 'Inscripció per presentar',
					intro:
						"Si voleu presentar, inscriviu l'equip: qui no s'inscriu no presenta. Ho pot fer qualsevol de l'equip.",
					opens: (when: string) => `S'obre ${when}.`,
					until: (when: string) => `Teniu fins ${when}.`,
					register: "Inscriu l'equip",
					withdraw: 'Retira la inscripció',
					registered: (who: string) => (who ? `Equip inscrit per ${who}.` : 'Equip inscrit.'),
					closedIn: "Inscripció tancada. L'ordre de presentació sortirà aquí.",
					closedOut:
						"La inscripció s'ha tancat i no us vau inscriure: no presenteu. Si és un error, parleu amb l'organització.",
					noChallenge: 'Primer heu de tenir un challenge.',
					challenge: 'Challenge',
					challengeFixed: "Si no és el vostre, parleu amb l'organització.",
					closedNow: "Ja s'ha tancat: no es pot canviar.",
					evaluationName: "Nom d'equip a avaluar",
					evaluationNameHint:
						"Hi ha gent que ha creat més d'un equip de GitHub per a la mateixa submissió. Escriviu el nom EXACTE del que hem d'avaluar — no el nom del vostre equip de la Datathon.",
					evaluationNameRequired: "Escriviu primer el nom exacte de l'equip que hem d'avaluar.",
					// With the side rounds on: the same window, asking more.
					ticket: {
						heading: 'Tiquet de presentació',
						intro:
							"Demaneu el tiquet per presentar: qui no en té no presenta. El pot demanar i canviar qualsevol de l'equip fins al tancament.",
						side: 'Side challenge',
						sideHint: 'Opcional. Com a molt, una.',
						sideNone: 'Cap',
						sponsor:
							"Creieu que el jurat dels sponsors hauria de veure la vostra presentació? Si és així, marqueu-ho. El jurat de l'AED us veurà igualment i, si la troba molt bona, us pot fer pujar.",
						sponsorYes: 'Sí, ens agradaria',
						sponsorNo: 'De moment, no',
						sponsorLabel: 'Jurat dels sponsors',
						request: 'Demana el tiquet',
						save: 'Desa els canvis',
						withdraw: 'Retira el tiquet',
						saved: 'Desat.',
						registered: (who: string) => (who ? `Tiquet demanat per ${who}.` : 'Tiquet demanat.'),
						changed:
							"Algú de l'equip ho acaba de canviar. Ara veus el que hi ha: revisa-ho i torna-ho a provar.",
						unknownSide: 'Aquesta side challenge ja no existeix. Tria una altra opció.',
						closedIn: "Tiquets tancats. L'ordre de presentació sortirà aquí.",
						closedOut:
							"Els tiquets s'han tancat i no en vau demanar: no presenteu. Si és un error, parleu amb l'organització."
					}
				}
			}
		}
	},
	statsSheet: {
		title: 'Qui ve a la Datathon',
		asOf: (day: string) => day,
		figures: {
			participants: 'Participants confirmats',
			places: 'Universitats i centres',
			teams: 'Equips',
			firstTimers: 'Primera datathon'
		},
		universities: 'On estudien',
		fields: 'Què estudien',
		levels: 'Nivell',
		bachelorYears: 'Grau',
		masterYears: 'Màster i altres',
		yearName: (year: string) => `${year}r curs`,
		genders: 'Gènere',
		others: 'Altres',
		unanswered: 'Sense resposta',
		fewerThan: (n: number) => `<${n}`,
		print: 'Desar en PDF',
		back: 'Tornar',
		empty: 'Encara no hi ha ningú amb plaça confirmada.',
		filename: (day: string) => `datathon-fme-estadistiques-${day}`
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
