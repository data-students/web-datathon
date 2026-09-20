/**
 * Every country the form will accept, as ISO 3166-1 alpha-2 codes.
 *
 * Codes, and only codes. `profiles.country` is `^[A-Z]{2}$` in the schema
 * (`pb_migrations/1786722305_registration_form.js`) because a code aggregates
 * and a free-text country name does not — "Spain", "España", "Espanya" and
 * "ES" are one number on a chart only if they were never four strings.
 *
 * The readings come from `Intl.DisplayNames`, which every browser this site
 * supports already ships, in every language it already speaks. Two hundred and
 * fifty country names translated by hand into two languages would be two
 * hundred and fifty chances to be wrong about somebody's country, and the
 * list would go stale the first time a name changed.
 */

/** ISO 3166-1 alpha-2, officially assigned, in code order. */
export const COUNTRY_CODES = [
	'AD',
	'AE',
	'AF',
	'AG',
	'AI',
	'AL',
	'AM',
	'AO',
	'AQ',
	'AR',
	'AS',
	'AT',
	'AU',
	'AW',
	'AX',
	'AZ',
	'BA',
	'BB',
	'BD',
	'BE',
	'BF',
	'BG',
	'BH',
	'BI',
	'BJ',
	'BL',
	'BM',
	'BN',
	'BO',
	'BQ',
	'BR',
	'BS',
	'BT',
	'BV',
	'BW',
	'BY',
	'BZ',
	'CA',
	'CC',
	'CD',
	'CF',
	'CG',
	'CH',
	'CI',
	'CK',
	'CL',
	'CM',
	'CN',
	'CO',
	'CR',
	'CU',
	'CV',
	'CW',
	'CX',
	'CY',
	'CZ',
	'DE',
	'DJ',
	'DK',
	'DM',
	'DO',
	'DZ',
	'EC',
	'EE',
	'EG',
	'EH',
	'ER',
	'ES',
	'ET',
	'FI',
	'FJ',
	'FK',
	'FM',
	'FO',
	'FR',
	'GA',
	'GB',
	'GD',
	'GE',
	'GF',
	'GG',
	'GH',
	'GI',
	'GL',
	'GM',
	'GN',
	'GP',
	'GQ',
	'GR',
	'GS',
	'GT',
	'GU',
	'GW',
	'GY',
	'HK',
	'HM',
	'HN',
	'HR',
	'HT',
	'HU',
	'ID',
	'IE',
	'IL',
	'IM',
	'IN',
	'IO',
	'IQ',
	'IR',
	'IS',
	'IT',
	'JE',
	'JM',
	'JO',
	'JP',
	'KE',
	'KG',
	'KH',
	'KI',
	'KM',
	'KN',
	'KP',
	'KR',
	'KW',
	'KY',
	'KZ',
	'LA',
	'LB',
	'LC',
	'LI',
	'LK',
	'LR',
	'LS',
	'LT',
	'LU',
	'LV',
	'LY',
	'MA',
	'MC',
	'MD',
	'ME',
	'MF',
	'MG',
	'MH',
	'MK',
	'ML',
	'MM',
	'MN',
	'MO',
	'MP',
	'MQ',
	'MR',
	'MS',
	'MT',
	'MU',
	'MV',
	'MW',
	'MX',
	'MY',
	'MZ',
	'NA',
	'NC',
	'NE',
	'NF',
	'NG',
	'NI',
	'NL',
	'NO',
	'NP',
	'NR',
	'NU',
	'NZ',
	'OM',
	'PA',
	'PE',
	'PF',
	'PG',
	'PH',
	'PK',
	'PL',
	'PM',
	'PN',
	'PR',
	'PS',
	'PT',
	'PW',
	'PY',
	'QA',
	'RE',
	'RO',
	'RS',
	'RU',
	'RW',
	'SA',
	'SB',
	'SC',
	'SD',
	'SE',
	'SG',
	'SH',
	'SI',
	'SJ',
	'SK',
	'SL',
	'SM',
	'SN',
	'SO',
	'SR',
	'SS',
	'ST',
	'SV',
	'SX',
	'SY',
	'SZ',
	'TC',
	'TD',
	'TF',
	'TG',
	'TH',
	'TJ',
	'TK',
	'TL',
	'TM',
	'TN',
	'TO',
	'TR',
	'TT',
	'TV',
	'TW',
	'TZ',
	'UA',
	'UG',
	'UM',
	'US',
	'UY',
	'UZ',
	'VA',
	'VC',
	'VE',
	'VG',
	'VI',
	'VN',
	'VU',
	'WF',
	'WS',
	'YE',
	'YT',
	'ZA',
	'ZM',
	'ZW'
] as const;

export type CountryCode = (typeof COUNTRY_CODES)[number];

export const isCountryCode = (value: unknown): value is CountryCode =>
	typeof value === 'string' && (COUNTRY_CODES as readonly string[]).includes(value);

/**
 * One resolver per language, built once.
 *
 * `Intl.DisplayNames` is not free to construct and the picker rebuilds its
 * list on every keystroke, so the same instance is reused for the life of the
 * page. A runtime without it — or without the requested language — falls back
 * to the code, which is still a true answer, just a terse one.
 */
const resolvers = new Map<string, Intl.DisplayNames | null>();

function resolver(locale: string): Intl.DisplayNames | null {
	if (!resolvers.has(locale)) {
		try {
			resolvers.set(locale, new Intl.DisplayNames([locale], { type: 'region' }));
		} catch {
			resolvers.set(locale, null);
		}
	}
	return resolvers.get(locale) ?? null;
}

/** What this country is called in this language. */
export function countryName(code: string, locale: string): string {
	try {
		return resolver(locale)?.of(code) ?? code;
	} catch {
		return code;
	}
}

/**
 * Folded for searching: case and accents removed, so "espana" finds "España"
 * and "aland" finds "Åland". Someone typing their own country should not have
 * to reach for a dead key to be offered it.
 */
export const fold = (value: string): string =>
	value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim();

export interface Country {
	code: string;
	name: string;
	/** `name`, folded, so the filter does not refold it per keystroke. */
	search: string;
}

/** Every country, named in this language and sorted the way it sorts. */
export function countryList(locale: string): Country[] {
	const collator = new Intl.Collator(locale);
	return COUNTRY_CODES.map((code) => {
		const name = countryName(code, locale);
		return { code, name, search: fold(name) };
	}).sort((a, b) => collator.compare(a.name, b.name));
}
