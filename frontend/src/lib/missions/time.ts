/**
 * Mission times are entered and shown in Barcelona time, whatever the
 * browser's own zone is: staff may be editing from a laptop set to UTC.
 *
 * Ported from activities_datathon/src/lib/server/activities.js.
 */

const timeZone = 'Europe/Madrid';

/** A timestamp as the value of an `<input type="datetime-local">`, in Barcelona time. */
export function toMadridDateTimeInput(timestamp: number): string {
	return new Intl.DateTimeFormat('sv-SE', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	})
		.format(new Date(timestamp))
		.replace(' ', 'T');
}

/**
 * The inverse: `YYYY-MM-DDTHH:mm` read as Barcelona time, or null.
 *
 * There is no zone database in `Intl` to ask directly, so each plausible
 * offset is tried and kept if it formats back to the same wall-clock time.
 * At the autumn change an hour happens twice; the earlier one is taken.
 */
export function parseMadridDateTime(value: string): number | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
	if (!match) return null;

	const [, year, month, day, hour, minute] = match.map(Number);
	const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
	const candidates = new Set<number>();

	for (const offsetHours of [-1, 0, 1, 2, 3]) {
		const candidate = localAsUtc - offsetHours * 60 * 60 * 1000;
		if (toMadridDateTimeInput(candidate) === value) candidates.add(candidate);
	}

	return candidates.size ? Math.min(...candidates) : null;
}
