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
		imageAlt: "Participant programant en un portàtil durant la Datathon FME, amb el nom i les dates de l'edició"
	},

	// Stands in for a missing page, or for one that failed to render.
	errorPage: {
		notFound: {
			title: 'Ups! Aquí no hi ha res.',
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
		register: 'Inscriu-te!', // FIXED: comp reads "Inscriuret"
		dashboard: 'Ves al Dashboard',
		openMenu: 'Obre el menú',
		closeMenu: 'Tanca el menú',
		searchLabel: 'Cerca a les preguntes freqüents'
	},

	// While registration is closed every sign-up button says this instead, and
	// leads to Instagram, where the opening will be announced.
	registration: {
		soon: 'Inscripcions aviat',
		soonHint: '(obre Instagram en una pestanya nova)'
	},

	hero: {
		// The first thing a returning visitor needs: this is a different year.
		dateline: '6a edició · Barcelona · 14-15 novembre 2026',
		lede: "Connecta, innova i revoluciona el món de les dades fent ponts entre l'estratègia i la creativitat tècnica per redefinir la manera com entenem el món.",
		artAlt:
			"Plànol animat de l'Eixample de Barcelona en perspectiva: la quadrícula oneja a la llunyania i s'aplana en illes amb xamfrà, travessades per la Diagonal, sobre fons negre",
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
			primary: "Un cap de setmana, 48 hores d'immersió total.",
			secondary: '14 i 15 de novembre de 2026', // FIXED: comp reads 15–16, and 2025 in its FAQ
			monthLabel: 'Novembre 2026',
			weekdays: ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'],
			selectedLabel: (d: string) => `${d} de novembre de 2026, dia de l'esdeveniment`,
			addToCalendar: 'Afegeix la Datathon FME al teu calendari'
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
			// The old copy promised the visitor could consult the programme here. It
			// does not exist, so the paragraph says what it will hold and the plate
			// says it is not ready — each fact once.
			body: 'Obertura, tallers, mentories, activitats i entrega de premis: tot el cap de setmana, hora a hora.',
			cta: 'Descarregar Horari', // FIXED: comp reads "Descargar", which is Spanish
			ctaPending: 'Disponible properament',
			panel: {
				headline: 'Ho estem cuinant!',
				body: 'Estem encaixant les últimes peces perquè no et perdis ni un minut. Quan estigui a punt, el penjarem aquí. Stay tuned!'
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
			imageAlt:
				"Una organitzadora presentant des de l'atril de la Facultat de Matemàtiques i Estadística"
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
		body: 'Tinguis la consulta que tinguis, estem aquí per respondre-te-la. Si ets un estudiant amb dubtes sobre les inscripcions, una empresa interessada a patrocinar-nos, o simplement vols fer-nos arribar idees per a pròxims esdeveniments, escriu-nos sense dubtar-ho.',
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
			profile: 'Perfil',
			team: 'Equip',
			challenges: 'Reptes',
			qr: 'QR',
			verification: 'Estat de Verificació',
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
			rejected: 'SOL·LICITUD NO ACCEPTADA'
		},

		greeting: (name: string) => `Hola ${name}!`,
		greetingAnonymous: 'Hola!',
		teamLine: (name: string) => `EQUIP: ${name}`,

		/** The five steps of the competition, in order. */
		phases: {
			label: 'PROCÉS DE LA COMPETICIÓ',
			position: (name: string) => `Hola ${name}, ara mateix anem per la fase`,
			PROFILE: {
				lead: 'Benvingut/da a la Datathon. El teu següent pas és:', // FIXED: "Benvingut a la Datathon el teu seguent pas es:"
				statement: 'Per completar la Datathon, anirem pas a pas', // FIXED: comp reads "anirem guiente en els passos"
				step: 'Crear el teu perfil',
				hint: 'Encara no ens has enviat la sol·licitud. Omple el perfil i envia-la.'
			},
			REVIEW: {
				lead: 'Benvingut/da a la Datathon. El teu següent pas és:',
				statement: "L'equip està revisant la teva sol·licitud. Vols editar el perfil mentrestant?", // FIXED: "esta revisant … mentres tant"
				step: 'En procés de verificació', // FIXED: comp reads "Procés de Vericiat" (sic)
				hint: 'La teva sol·licitud ha arribat al nostre equip. Pots seguir editant el perfil.'
			},
			TEAM: {
				lead: 'És el moment de formar el grup. El teu següent pas és:', // FIXED: "Moment crear el grup per la Datathon"
				statement: "Ja estàs verificat/da. És hora d'unir-te a l'equip amb qui ho faràs possible", // FIXED: "Verifica/da! Moment de unirse a l'equip amb el que fer aixó possible"
				step: 'Crea un equip o uneix-te a un',
				hint: "Crea un equip, uneix-t'hi amb un codi, o demana que t'assignem un."
			},
			WAIT: {
				lead: 'Ara toca esperar a la Datathon. Vols seguir navegant?',
				statement: 'Ara que està tot llest toca el més difícil: esperar. A preparar el repte!', // FIXED: "esta tot llest toca el mes dificil, esperar"
				step: 'Espera la competició',
				hint: "Tot en ordre. Genera el QR per tenir-lo a mà el dia de l'esdeveniment."
			},
			COMPETE: {
				lead: 'Comença el repte Datathon!',
				statement: 'Preparats... Llestos... Ja!',
				step: 'Comença el repte',
				hint: "El nostre equip et demanarà el QR personal a l'entrada."
			}
		},

		actions: {
			createProfile: 'Crear perfil',
			editProfile: 'Editar perfil',
			verification: 'Estat de verificació',
			team: 'Crear o unir-me a un equip',
			teamStatus: "Estat de l'equip",
			generateQr: 'Generar QR',
			goToQr: 'Anar al QR'
		},

		logistics: {
			title: 'Full de ruta i logística',
			intro:
				"Vols donar suport al talent jove en ciència de dades? Fes-te patrocinador de l'esdeveniment escrivint-nos un correu. I si tens qualsevol dubte o vols proposar-nos idees i suggeriments per a pròxims projectes, ens encantarà escoltar-te.",
			map: {
				title: 'Mapa',
				body: 'Facultat de Matemàtiques i Estadística (UPC)',
				action: 'Anar-hi'
			},
			// The comp puts a "Descarregar" button here. No programme has been
			// published, so the card states the shape of the weekend instead of
			// offering a file that does not exist.
			schedule: {
				title: 'Horari',
				body: '48 hores de codi. Tres reptes, tallers no obligatoris i activitats socials.',
				pending: 'Programa detallat per publicar'
			}
		},

		closing: {
			kicker: 'EL TEU CAP DE SETMANA DE TRANSFORMACIÓ DIGITAL COMENÇA AQUÍ',
			statement: "Passa de l'anàlisi a l'impacte real"
		},

		verification: {
			title: 'Estat de verificació',
			draft: {
				title: 'Procés de creació del perfil',
				body: 'Encara no has acabat de crear el perfil, així que el nostre equip no pot avaluar la teva sol·licitud.', // FIXED: "No has acabt de crear l'usuari"
				cta: 'Completa el teu perfil'
			},
			pending: {
				title: 'En procés de verificació',
				body: 'El nostre equip està avaluant el teu perfil.', // FIXED: "esta sent evaluat"
				cta: 'Vols editar el perfil?'
			},
			verified: {
				title: 'Compte verificat', // FIXED: comp reads "Conta Verificada"
				body: 'El teu perfil ha estat verificat.',
				cta: 'Vols editar el perfil?'
			},
			// The comps do not cover rejection. This copy is ours and needs your
			// approval — see the note in the handover.
			rejected: {
				title: 'Sol·licitud no acceptada',
				body: 'Aquesta vegada no hem pogut donar-te una plaça. Escriu-nos si vols saber-ne el motiu.',
				cta: 'Escriu-nos'
			},
			fields: { degree: 'Estudis', university: 'Universitat', course: 'Curs' }
		},

		profile: {
			title: 'Perfil',
			createTitle: 'Crear perfil',
			stepOf: (n: number, total: number) => `Pas ${n} de ${total}`,
			back: 'Enrere',
			next: 'Següent',
			submit: 'Enviar la sol·licitud',
			save: 'Desar els canvis',
			saving: 'Desant…',
			saved: 'Canvis desats',
			submitting: 'Enviant…',
			incomplete: (n: number) =>
				n === 1 ? 'Falta 1 resposta obligatòria' : `Falten ${n} respostes obligatòries`,
			missingIntro: 'Per enviar la sol·licitud has de respondre:',
			photo: {
				title: 'Fotografia de perfil',
				upload: 'Puja una imatge',
				remove: 'Treu-la',
				help: 'PNG o JPG, fins a 5 MB'
			}
		},

		team: {
			title: 'Equip',
			status: {
				title: "Estat de l'equip",
				none: 'Actualment no formes part de cap equip',
				badgeNone: 'EQUIP NO ADJUDICAT',
				badgeTeam: 'EQUIP FORMAT',
				badgeSolo: 'PARTICIPACIÓ INDIVIDUAL',
				badgeRandom: "PENDENT D'ASSIGNACIÓ",
				next: 'A continuació pots:',
				alternatives:
					"També tens l'opció de participar en solitari o que t'assignem a un equip aleatori."
			},
			blocked: {
				inTeam: "Ja formes part d'un equip. Surt-ne primer si vols una altra opció.",
				solo: 'Participes en solitari. Desfés la declaració per triar una altra opció.',
				random:
					"Has demanat que t'assignem un equip. Desfés la declaració per triar una altra opció."
			},
			create: {
				title: 'Crear equip',
				codeLabel: "Codi d'equip",
				codeHelp:
					"Aquest codi és el que han de fer servir els teus companys per unir-se a l'equip.",
				copy: 'Copiar codi',
				copied: 'Codi copiat',
				nameLabel: "Nom de l'equip",
				namePlaceholder: 'El nom del teu equip',
				inviteLabel: 'Convidar a unir-se',
				inviteHelp: (n: number) =>
					n === 1 ? "Queda 1 plaça a l'equip" : `Queden ${n} places a l'equip`,
				invitePlaceholder: 'Adreces separades per comes',
				sendInvites: 'Enviar invitacions',
				invited: 'Convidats',
				revoke: 'Anul·lar la invitació',
				submit: 'Crear equip',
				full: "L'equip és ple"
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
			solo: {
				title: 'Participo en solitari',
				declare: 'Declaro que vull participar en solitari',
				confirm: 'Confirmar participació individual',
				help: 'Aquesta declaració et separa dels equips de la Datathon: participaràs de forma individual.',
				nameLabel: 'Nom de participació',
				namePlaceholder: 'El nom amb què competiràs',
				submit: 'Enviar'
			},
			random: {
				title: 'Assignació a un equip aleatori',
				declare: 'Declaro que vull participar en un equip aleatori',
				confirm: "Confirmar l'assignació aleatòria",
				help: "Aquesta declaració et separa dels equips de la Datathon: t'assignarem un equip aleatori un cop comenci la competició.",
				submit: 'Enviar'
			},
			mine: {
				codeLabel: "Codi d'equip",
				nameLabel: "Nom de l'equip",
				membersLabel: 'Membres',
				seats: (taken: number, total: number) => `${taken} de ${total} places ocupades`,
				you: 'Tu',
				free: 'Plaça lliure',
				// El comp anomena una persona i compta la resta: "Pipupi i 2 persones
				// mes". El nom és el de qui lidera l'equip, o "Tu" si ets tu.
				roster: (name: string, others: number) =>
					others === 0
						? name
						: others === 1
							? `${name} i 1 persona més`
							: `${name} i ${others} persones més`,
				// Qui s'ha unit amb el codi però encara no ha omplert el formulari no
				// té nom que ensenyar. No es cau al correu.
				unnamed: 'Membre pendent de registre',
				leaderNote: "Ets qui ha creat l'equip",
				leave: "Sortir de l'equip",
				disband: "Desfer l'equip",
				confirmLeave: "Segur que vols sortir de l'equip?",
				confirmDisband: "Desfer l'equip el treu a tothom. Segur?"
			},
			cancel: 'Cancel·lar',
			undo: 'Desfer la declaració'
		},

		qr: {
			title: 'QR',
			personal: 'QR personal',
			body: "El nostre equip et demanarà aquest codi a l'entrada.",
			generate: 'Generar el QR',
			regenerate: 'Generar-ne un de nou',
			expiresIn: (minutes: number) => `Caduca d'aquí a ${minutes} min`,
			expired: 'El codi ha caducat',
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
				consents: 'Consentiments'
			},

			fields: {
				name: { label: 'Nom i cognoms' },
				birthdate: {
					label: 'Data de naixement',
					help: "Has de tenir 18 anys o més el dia de l'esdeveniment."
				},
				gender: { label: "Gènere amb què t'identifiques" },
				country: { label: 'País', help: 'Codi de dues lletres, per exemple ES.' },
				city: { label: 'Ciutat' },
				study_level: { label: "Nivell d'estudis que estàs cursant ARA MATEIX" },
				email_academic: { label: 'Correu universitari' },
				university: { label: 'Universitat' },
				university_other: { label: 'Quina universitat?' },
				degree_raw: { label: 'Nom dels teus estudis' },
				study_year: { label: 'Curs actual' },
				first_hackathon: { label: 'És la teva primera datathon o hackathon?' },
				skill_level: { label: 'El teu nivell de programació i ciència de dades' },
				motivation: { label: 'Per què hauries de tenir una plaça?' },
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
				photo: { label: 'Fotografia de perfil', help: 'PNG o JPG, fins a 5 MB.' },
				privacy_accepted_at: { label: 'Accepto la {privacy} i les {terms}' },
				consent_catering: {
					label:
						"Autoritzo que les meves necessitats alimentàries i d'accessibilitat es comparteixin amb el càtering"
				},
				consent_image: {
					label: "Autoritzo l'ús de la meva imatge en fotografies i vídeos de l'esdeveniment"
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
				study_year: { '1': 'Primer', '2': 'Segon', '3': 'Tercer', '4': 'Quart', '5': 'Cinquè' },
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
			requiredError: 'Aquesta resposta és obligatòria',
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
			title: 'Entra',
			lead: 'Entra per completar la inscripció i seguir la teva participació.',
			loading: 'Carregant les opcions...',
			withProvider: (name: string) => `Entra amb ${name}`,
			unreachable: 'No hem pogut contactar amb el servidor.',
			failed: 'No hem pogut completar l’accés. Torna-ho a provar.',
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
			none: "No hi ha cap manera d'entrar configurada. Defineix OAUTH_*_CLIENT_ID i OAUTH_*_CLIENT_SECRET, o PB_DEV_SEED, al fitxer .env.",
			back: 'Torna a la portada'
		},
		common: {
			loading: 'Carregant…',
			retry: 'Torna-ho a provar',
			error: 'Alguna cosa no ha anat bé',
			required: 'Obligatori'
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
