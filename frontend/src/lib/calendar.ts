/**
 * The event as an iCalendar file, built from the facts in `site.ts`.
 *
 * All-day on purpose: the programme and its hours are not decided, so the file
 * blocks out the weekend and commits to no time. When the schedule exists, this
 * is where the hours would go.
 */

import { EVENT, VENUE, SITE_URL } from '$lib/config/site';

/** Must match the endpoint's folder under `routes/(public)`. */
export const CALENDAR_PATH = '/calendari.ics';

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYYMMDD`, letting `Date` roll a day past the end of the month. */
function day(year: number, month: number, date: number): string {
	const d = new Date(Date.UTC(year, month, date));
	return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

/** Commas, semicolons and backslashes are structure in iCalendar text. */
const text = (value: string) => value.replace(/[\\,;]/g, (c) => `\\${c}`);

export function eventIcs(stamp = new Date()): string {
	const first = Math.min(...EVENT.days);
	const last = Math.max(...EVENT.days);
	const utc = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//AED//Datathon FME//CA',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'BEGIN:VEVENT',
		`UID:datathon-fme-${EVENT.year}@aed.cat`,
		`DTSTAMP:${utc}`,
		`DTSTART;VALUE=DATE:${day(EVENT.year, EVENT.month, first)}`,
		// An all-day end date is exclusive: the day after the last one.
		`DTEND;VALUE=DATE:${day(EVENT.year, EVENT.month, last + 1)}`,
		`SUMMARY:${text(`Datathon FME ${EVENT.year}`)}`,
		`LOCATION:${text(`${VENUE.name}, ${VENUE.street.replace(/\.$/, '')}`)}`,
		...(SITE_URL ? [`URL:${SITE_URL}/`] : []),
		'END:VEVENT',
		'END:VCALENDAR',
		''
	].join('\r\n');
}
