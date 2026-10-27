/**
 * Facts about the event and the association that are the same in every language:
 * addresses, URLs, logo files, dates.
 *
 * Copy lives in `$lib/i18n`. Anything here that a visitor reads as words belongs
 * there instead. Every value below is verified — the emails and social accounts
 * come from datathon.cat as shipped, the dates are the confirmed 2026 ones.
 */

import qualcomm from '$lib/assets/sponsors/qualcommLogo.svg';
import tinybird from '$lib/assets/sponsors/tinybirdLogo.svg';
import novartis from '$lib/assets/sponsors/novartisLogo.svg';
import innovamat from '$lib/assets/sponsors/innovamatLogo.png';
import zernio from '$lib/assets/sponsors/zernioLogo.png';
import helmcode from '$lib/assets/sponsors/helmcodeLogo.svg';
import upc from '$lib/assets/sponsors/upcLogo.png';
import fme from '$lib/assets/sponsors/fmeLogo.jpg';
import fib from '$lib/assets/sponsors/fibLogo.svg';
import etsetb from '$lib/assets/sponsors/etsetbLogo.png';
import caixabank from '$lib/assets/sponsors/caixaBankLogo.png';
import mango from '$lib/assets/sponsors/mangoLogo.svg';
import smadex from '$lib/assets/sponsors/smadexLogo.svg';
import schneider from '$lib/assets/sponsors/schneiderLogo.svg';
import restb from '$lib/assets/sponsors/restbLogo.svg';
import t2c from '$lib/assets/sponsors/t2cLogo.svg';
import dorahacks from '$lib/assets/sponsors/dorahacksLogo.png';

import { env } from '$env/dynamic/public';

import linkedinIcon from '$lib/assets/social/linkedin.svg';
import instagramIcon from '$lib/assets/social/instagram.svg';
import youtubeIcon from '$lib/assets/social/youtube.svg';

export const EMAILS = {
	general: 'hola@aed.cat',
	sponsors: 'sponsors.datathon@aed.cat',
	registrations: 'registrations.datathon@aed.cat'
} as const;

export const VENUE = {
	/** The building's own name, which is the same in every language. */
	name: 'Facultat de Matemàtiques i Estadística (FME-UPC)',
	street: 'C/ Pau Gargallo 14, Barcelona.',
	/** Opens the FME in the visitor's own map app rather than embedding a tracker. */
	mapUrl: 'https://maps.app.goo.gl/14XKLDg4Jk5bdcZj6'
} as const;

/** Confirmed sixth edition. Saturday and Sunday. */
export const EVENT = {
	year: 2026,
	/** 0-indexed, as `Date` wants it. */
	month: 10,
	days: [14, 15],
	/** The recap of the fifth edition, as embedded on datathon.cat. */
	recapVideoId: 'Vg8pNo1d5jg'
} as const;

/**
 * Whether participants can sign up yet, set per deployment by
 * `PUBLIC_REGISTRATION_OPEN` and fixed when the site is built.
 *
 * Closed unless the variable says exactly `true`, so a build that states nothing
 * publishes the public site only: every route behind a sign-in sends the visitor
 * home (see `createGuard`) and the frontend needs no backend to exist.
 */
export const REGISTRATION_OPEN = env.PUBLIC_REGISTRATION_OPEN === 'true';

/**
 * The public address of this deployment, from `PUBLIC_APP_URL`, without a
 * trailing slash. Empty in a development setup that does not state one; the
 * things that cannot work without it — robots.txt, the sitemap — say so.
 */
export const SITE_URL = (env.PUBLIC_APP_URL ?? '').replace(/\/+$/, '');

export const AED_URL = 'https://aed.cat/';
export const DSE_URL = 'https://dse.upc.edu/';

export const SOCIAL = [
	{ key: 'linkedin', href: 'https://www.linkedin.com/company/data-students/', icon: linkedinIcon },
	{ key: 'instagram', href: 'https://www.instagram.com/datastudents', icon: instagramIcon },
	{ key: 'youtube', href: 'https://www.youtube.com/@datastudents', icon: youtubeIcon }
] as const;

/**
 * Where a visitor is sent while registration is closed: the account the opening
 * will be announced on.
 */
export const REGISTRATION_ANNOUNCEMENTS = SOCIAL.find(
	(network) => network.key === 'instagram'
)!.href;

/**
<<<<<<< Updated upstream
 * Whether the landing tells visitors the last places are going. Set by hand
 * from the real count (400 of 450 on 18-10-2026); the figure itself is never
 * published. It has no effect while registration is closed — there is nothing
 * to run out of.
 */
export const FEW_PLACES_LEFT = REGISTRATION_OPEN && true;

/**
 * The fifth edition's sponsors. The 2026 roster is not closed, so these are
 * labelled as last year's backers rather than presented as current partners —
 * see `sponsors.label` in the dictionaries.
=======
 * The sixth edition's sponsors, then its collaborators, then the companies that
 * backed earlier editions. The wall gives each group its own lane — see
 * `SponsorWall`.
>>>>>>> Stashed changes
 *
 * `h` is the logo's height in pixels on the wall. A single shared height would
 * make the wide wordmarks tower over the square marks, so each is set to the
 * height that gives it the same optical *area* as the others — computed from the
 * artwork's own aspect ratio, capped so a square mark cannot dominate the row.
 */
export const SPONSORS = [
	{ name: 'Qualcomm', src: qualcomm, h: 31 },
	{ name: 'Tinybird', src: tinybird, h: 36 },
	{ name: 'Novartis', src: novartis, h: 29 },
	{ name: 'Innovamat', src: innovamat, h: 30 },
	{ name: 'Zernio', src: zernio, h: 33 }
] as const;

/** UPC Sostenible has no mark of its own; its site carries the UPC's. */
export const COLLABORATORS = [
	{ name: 'HelmCode', src: helmcode, h: 31 },
	{ name: 'UPC Sostenible', src: upc, h: 40 },
	{ name: 'FME', src: fme, h: 46 },
	{ name: 'FIB', src: fib, h: 46 },
	{ name: 'ETSETB', src: etsetb, h: 46 }
] as const;

/**
 * Backers of the fifth edition who are not back as sponsors this year. Qualcomm
 * and Novartis are, so they sit in SPONSORS rather than appearing twice.
 */
export const PAST_PARTNERS = [
	{ name: 'CaixaBank', src: caixabank, h: 36 },
	{ name: 'Mango', src: mango, h: 30 },
	{ name: 'Smadex', src: smadex, h: 38 },
	{ name: 'Schneider Electric', src: schneider, h: 39 },
	{ name: 'Restb.ai', src: restb, h: 34 },
	{ name: 'T2C', src: t2c, h: 44 },
	{ name: 'DoraHacks', src: dorahacks, h: 46 }
] as const;

/** In-page anchors, so the nav and the footer cannot drift apart. */
export const ANCHORS = {
	top: 'top',
	sponsors: 'patrocinadors',
	schedule: 'horari',
	about: 'nosaltres',
	contribute: 'contribuir',
	volunteers: 'voluntariat',
	faq: 'faq',
	contact: 'contacte'
} as const;

/**
 * A section of the landing page, as a link that works from any page carrying the
 * nav or the footer. A bare `#faq` only resolves on `/`; on a legal page it
 * pointed at nothing.
 */
export const landingSection = (key: keyof typeof ANCHORS) => `/#${ANCHORS[key]}`;
