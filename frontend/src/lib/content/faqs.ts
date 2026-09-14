/**
 * Frequently asked questions, in both languages.
 *
 * Generated once from the fifth edition's datathon.cat content, which is the only
 * place these answers have ever been written down. Two answers were repointed at
 * this edition (the dates, and the registration deadline, which is not decided
 * yet and therefore states no date); everything else is carried over unchanged
 * because it is still true.
 *
 * Categories are index-aligned across locales — the accordion keys off position.
 */

export type Segment = { t: 'text' | 'b' | 'mail'; v: string };
export interface FaqQuestion { q: string; a: Segment[] }
export interface FaqCategory { id: string; title: string; questions: FaqQuestion[] }

export const faqs: Record<'ca' | 'en', FaqCategory[]> = {
	"ca": [
		{
			"id": "sobre-l-esdeveniment",
			"title": "Sobre l'esdeveniment",
			"questions": [
				{
					"q": "Què és la Datathon?",
					"a": [
						{
							"t": "text",
							"v": "La Datathon és una competició en equip on els participants resolen problemes reals utilitzant tècniques de machine learning (ML) i ciència de dades. És una gran oportunitat per col·laborar, aprendre i aplicar les teves habilitats en un entorn pràctic."
						}
					]
				},
				{
					"q": "Quan té lloc la Datathon FME?",
					"a": [
						{
							"t": "text",
							"v": "La Datathon FME se celebrarà els dies 14 i 15 de novembre de 2026."
						}
					]
				},
				{
					"q": "No tinc gaire experiència en programació. Em recomanaríeu participar?",
					"a": [
						{
							"t": "text",
							"v": "No ho dubtis! La Datathon FME és una gran oportunitat per aprendre i desenvolupar-te, independentment del teu nivell d'experiència. Comptem amb mentors que t'ajudaran i et donaran suport durant tot l'esdeveniment."
						}
					]
				},
				{
					"q": "Quin és el preu de l'esdeveniment?",
					"a": [
						{
							"t": "text",
							"v": "La participació en la Datathon FME és completament GRATUÏTA!"
						}
					]
				},
				{
					"q": "Què haig de portar?",
					"a": [
						{
							"t": "text",
							"v": "Si us plau, porta el teu portàtil, carregador i un document d'identitat vàlid. També et recomanem portar el què necessitis per la teva higiene personal, un sac de dormir i una estora per passar la nit."
						}
					]
				},
				{
					"q": "He de portar menjar?",
					"a": [
						{
							"t": "text",
							"v": "Proporcionarem esmorzar, dinar i sopar el dissabte, així com esmorzar i dinar el diumenge. Pots portar els teus propis snacks si vols."
						}
					]
				},
				{
					"q": "Què passa si tinc requisits dietètics específics?",
					"a": [
						{
							"t": "text",
							"v": "Cap problema! Indica-ho durant el procés d'inscripció, i et proporcionarem menjar adequat."
						}
					]
				},
				{
					"q": "La Datathon FME és presencial?",
					"a": [
						{
							"t": "text",
							"v": "Sí, la Datathon FME és un esdeveniment presencial. Aquest format ofereix una oportunitat fantàstica per connectar cara a cara amb mentors, altres participants i professionals de la indústria. Podràs fer networking, intercanviar idees i establir relacions valuoses que podrien beneficiar la teva carrera i aprenentatge."
						}
					]
				},
				{
					"q": "Puc sortir de la facultat durant la competició?",
					"a": [
						{
							"t": "text",
							"v": "És clar! Ets lliure d'entrar i sortir quan vulguis."
						}
					]
				},
				{
					"q": "Puc quedar-me a dormir?",
					"a": [
						{
							"t": "text",
							"v": "Sí. Proporcionarem espais per descansar. Et recomanem portar un sac de dormir i una estora."
						}
					]
				},
				{
					"q": "Què passa si arribo tard?",
					"a": [
						{
							"t": "text",
							"v": "Si arribes abans de les "
						},
						{
							"t": "b",
							"v": "8 del matí"
						},
						{
							"t": "text",
							"v": " del dissabte, dirigeix-te a la Sala d'actes de l'ETSEIB. Si arribes més tard, ves directament a la Facultat de Matemàtiques i Estadística. En ambdós casos, avisa a algun organitzador quan arribis."
						}
					]
				},
				{
					"q": "Què passa si finalment no puc assistir?",
					"a": [
						{
							"t": "text",
							"v": "Si no pots assistir, si us plau, avisa'ns enviant un correu a "
						},
						{
							"t": "mail",
							"v": "registrations.datathon@aed.cat"
						},
						{
							"t": "text",
							"v": " . Així, podrem oferir la teva plaça a una altra persona."
						}
					]
				},
				{
					"q": "Oferiu reemborsament del viatge?",
					"a": [
						{
							"t": "text",
							"v": "Ens sap greu, però no podem cobrir les despeses del viatge."
						}
					]
				},
				{
					"q": "Quins premis hi haurà?",
					"a": [
						{
							"t": "text",
							"v": "Hi haurà un premi per a cada repte i un premi especial per als rookies, destinat a estudiants de primer o segon curs o participants de batxillerat."
						}
					]
				},
				{
					"q": "La meva participació serà reconeguda oficialment?",
					"a": [
						{
							"t": "text",
							"v": "En presentar els seus projectes, els estudiants de la UPC poden obtenir 1 ECTS. A més, aquells que ho sol·licitin podran obtenir un certificat d'assistència."
						}
					]
				}
			]
		},
		{
			"id": "sobre-la-inscripcio",
			"title": "Sobre la inscripció",
			"questions": [
				{
					"q": "Qui pot participar?",
					"a": [
						{
							"t": "text",
							"v": "Tothom que hagi format part de la comunitat acadèmica en els últims dos anys és benvingut! Això inclou estudiants de grau, màster i doctorat. Tant si estàs inscrit actualment com si t'has graduat recentment, mentre hagis estat afiliat a una universitat en els darrers dos anys, ets elegible per participar."
						}
					]
				},
				{
					"q": "Fins a quin dia puc inscriure'm?",
					"a": [
						{
							"t": "text",
							"v": "Publicarem la data límit d'inscripció properament. Si arribem al màxim de participants podríem tancar les inscripcions abans, així que registra't com abans millor."
						}
					]
				}
			]
		},
		{
			"id": "sobre-els-equips",
			"title": "Sobre els equips",
			"questions": [
				{
					"q": "Quina és la mida màxima dels equips?",
					"a": [
						{
							"t": "text",
							"v": "Es permeten equips de fins a 4 membres."
						}
					]
				},
				{
					"q": "Què passa si no tinc equip?",
					"a": [
						{
							"t": "text",
							"v": "Cap problema! Pots inscriure't individualment, i t'ajudarem a formar un equip amb altres participants que també busquen companys."
						}
					]
				},
				{
					"q": "Què passa si m'he registrat sense equip, però ara en tinc un?",
					"a": [
						{
							"t": "text",
							"v": "Pots informar-nos enviant un correu a "
						},
						{
							"t": "mail",
							"v": "registrations.datathon@aed.cat"
						}
					]
				}
			]
		},
		{
			"id": "sobre-el-voluntariat",
			"title": "Sobre el voluntariat",
			"questions": [
				{
					"q": "Quines tasques faré com a voluntari?",
					"a": [
						{
							"t": "text",
							"v": "Pots triar ajudar en una o més àrees: Organització prèvia a l'esdeveniment, Mentoria i Logística de l'esdeveniment. Agrairem molt la teva contribució!"
						}
					]
				},
				{
					"q": "Hi ha algun tipus de reconeixement?",
					"a": [
						{
							"t": "text",
							"v": "Si ets estudiant de la UPC, obtindràs 1 ECTS per fer de voluntari."
						}
					]
				}
			]
		},
		{
			"id": "sobre-el-patrocini",
			"title": "Sobre el patrocini",
			"questions": [
				{
					"q": "Estic interessat a ser patrocinador de la Datathon FME. Què he de fer?",
					"a": [
						{
							"t": "text",
							"v": "Envia'ns un correu a "
						},
						{
							"t": "mail",
							"v": "sponsors.datathon@aed.cat"
						},
						{
							"t": "text",
							"v": ", i t'ajudarem a trobar una opció de patrocini que s'adapti a les teves necessitats."
						}
					]
				}
			]
		}
	],
	"en": [
		{
			"id": "sobre-l-esdeveniment",
			"title": "About the event",
			"questions": [
				{
					"q": "What is a Datathon?",
					"a": [
						{
							"t": "text",
							"v": "A datathon is a team-based competition where participants solve real-world problems using machine learning (ML) and data science techniques. It's a great opportunity to collaborate, learn, and apply your data skills in a practical setting."
						}
					]
				},
				{
					"q": "When does the Datathon FME take place?",
					"a": [
						{
							"t": "text",
							"v": "Datathon FME will be held on the 14th and 15th of November 2026."
						}
					]
				},
				{
					"q": "I don't have a lot of programming experience. Would you recommend me to participate?",
					"a": [
						{
							"t": "text",
							"v": "Absolutely! Datathon FME is a great opportunity to learn and grow, regardless of your experience level. We have mentors available to guide and support you throughout the event."
						}
					]
				},
				{
					"q": "What is the price of the event?",
					"a": [
						{
							"t": "text",
							"v": "Participation at Datathon FME is completely FREE!"
						}
					]
				},
				{
					"q": "What should I bring?",
					"a": [
						{
							"t": "text",
							"v": "Please bring your laptop, charger, and a valid ID. We also recommend bringing toiletries, a sleeping bag, and a mat for overnight stays. "
						}
					]
				},
				{
					"q": "Do I need to bring food?",
					"a": [
						{
							"t": "text",
							"v": "We will provide breakfast, lunch, and dinner on Saturday, as well as breakfast and lunch on Sunday. You can bring your own snacks."
						}
					]
				},
				{
					"q": "What if I have specific dietary requirements?",
					"a": [
						{
							"t": "text",
							"v": "Don't worry! Indicate it during registration, and we will provide meals suitable for you."
						}
					]
				},
				{
					"q": "Is Datathon FME in-person?",
					"a": [
						{
							"t": "text",
							"v": "Yes, Datathon FME is an in-person event. This format provides a fantastic opportunity to connect face-to-face with mentors, fellow participants, and industry professionals. You can engage in networking, exchange ideas, and build valuable relationships that could benefit your career and learning journey."
						}
					]
				},
				{
					"q": "Can I leave the faculty during the competition?",
					"a": [
						{
							"t": "text",
							"v": "Of course! You are free to come and go as you please."
						}
					]
				},
				{
					"q": "Can I stay overnight?",
					"a": [
						{
							"t": "text",
							"v": "Yes. We provide rooms for your rest. We recommend bringing a sleeping bag and a mat."
						}
					]
				},
				{
					"q": "What happens if I arrive late?",
					"a": [
						{
							"t": "text",
							"v": "If you arrive before Saturday "
						},
						{
							"t": "b",
							"v": "8 a.m."
						},
						{
							"t": "text",
							"v": ", head to ETSEIB's Assembly Room. If you arrive later, head directly to the School of Mathematics and Statistics. In both cases, please notify an organizer upon your arrival."
						}
					]
				},
				{
					"q": "What happens if finally I can't attend?",
					"a": [
						{
							"t": "text",
							"v": "If you can't attend, please let us know by sending an email to "
						},
						{
							"t": "mail",
							"v": "registrations.datathon@aed.cat"
						},
						{
							"t": "text",
							"v": " . This way, we can offer your spot to someone else."
						}
					]
				},
				{
					"q": "Do you offer travel reimbursement?",
					"a": [
						{
							"t": "text",
							"v": "We are afraid we cannot cover your travel costs."
						}
					]
				},
				{
					"q": "What prizes will be there?",
					"a": [
						{
							"t": "text",
							"v": "There will be a prize for each challenge and an additional special prize for rookies, which is aimed at first or second-year university students or high school participants."
						}
					]
				},
				{
					"q": "Will my participation be officially recognized?",
					"a": [
						{
							"t": "text",
							"v": "Upon presentation of their projects, UPC students can earn 1 ECTS. Furthermore, those who request it can obtain an attendance certificate."
						}
					]
				}
			]
		},
		{
			"id": "sobre-la-inscripcio",
			"title": "About the registration",
			"questions": [
				{
					"q": "Who can participate?",
					"a": [
						{
							"t": "text",
							"v": "Anyone who has been a part of the academic community within the last two years is welcome to join! This includes undergraduate, master’s, and PhD students. Whether you're currently enrolled or graduated recently, as long as you’ve been affiliated with a university in the past two years, you’re eligible to participate."
						}
					]
				},
				{
					"q": "Until when can I register?",
					"a": [
						{
							"t": "text",
							"v": "We will announce the registration deadline shortly. If we reach the maximum number of participants we may close registration earlier, so sign up as soon as you can."
						}
					]
				}
			]
		},
		{
			"id": "sobre-els-equips",
			"title": "About the teams",
			"questions": [
				{
					"q": "What is the maximum team size?",
					"a": [
						{
							"t": "text",
							"v": "Teams up to 4 members are allowed."
						}
					]
				},
				{
					"q": "What if I don't have a team?",
					"a": [
						{
							"t": "text",
							"v": "No worries! You can register as an individual, and we will help you form a team with other participants who are also looking for teammates."
						}
					]
				},
				{
					"q": "What happens if I registered without a team, but now I have one?",
					"a": [
						{
							"t": "text",
							"v": "You can inform us by sending an email to "
						},
						{
							"t": "mail",
							"v": "registrations.datathon@aed.cat"
						}
					]
				}
			]
		},
		{
			"id": "sobre-el-voluntariat",
			"title": "About volunteering",
			"questions": [
				{
					"q": "What tasks would I do as a volunteer?",
					"a": [
						{
							"t": "text",
							"v": "You can choose to assist in one or more areas: Pre-event organization, Mentoring and Event Logistics. We would highly appreciate your contribution to the event!"
						}
					]
				},
				{
					"q": "Is there any recognition?",
					"a": [
						{
							"t": "text",
							"v": "If you are a UPC student, you will earn 1 ECTS for volunteering."
						}
					]
				}
			]
		},
		{
			"id": "sobre-el-patrocini",
			"title": "About sponsoring",
			"questions": [
				{
					"q": "I am interested in being a sponsor at Datathon FME. What should I do?",
					"a": [
						{
							"t": "text",
							"v": "Send us an email to "
						},
						{
							"t": "mail",
							"v": "sponsors.datathon@aed.cat"
						},
						{
							"t": "text",
							"v": " , and we will help you find a sponsorship that fits your needs."
						}
					]
				}
			]
		}
	]
};
