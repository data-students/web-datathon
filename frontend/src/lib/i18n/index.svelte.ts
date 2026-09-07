/**
 * Locale state for the public site.
 *
 * Catalan is the event's own language and the default; English exists because a
 * meaningful share of participants are exchange students. Neither is a
 * translation of the other — both dictionaries are edited directly.
 *
 * The choice is remembered per browser and mirrored onto <html lang> so that
 * screen readers and the browser's own hyphenation follow it. There is no
 * server here (the app is SPA-only), so there is nothing else to tell.
 */

import { browser } from '$app/environment';
import { ca } from './ca';
import { en } from './en';

export const LOCALES = ['ca', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Every dictionary is checked against the Catalan one at compile time. */
export type Dictionary = typeof ca;

const dictionaries: Record<Locale, Dictionary> = { ca, en };

const STORAGE_KEY = 'datathon.locale';

const isLocale = (value: unknown): value is Locale =>
	typeof value === 'string' && (LOCALES as readonly string[]).includes(value);

function initial(): Locale {
	if (!browser) return 'ca';
	const stored = localStorage.getItem(STORAGE_KEY);
	if (isLocale(stored)) return stored;
	// Anything that is not explicitly English gets Catalan: this is a Catalan event.
	return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'ca';
}

class LocaleState {
	current = $state<Locale>(initial());

	set(next: Locale) {
		this.current = next;
		if (!browser) return;
		localStorage.setItem(STORAGE_KEY, next);
		document.documentElement.lang = next;
	}

	toggle() {
		this.set(this.current === 'ca' ? 'en' : 'ca');
	}

	/** The full dictionary for the active locale. Components destructure what they need. */
	get t(): Dictionary {
		return dictionaries[this.current];
	}

	/** The language being read, which is what the comp's nav control shows. */
	get currentLabel(): string {
		return this.current === 'ca' ? 'Català' : 'English';
	}

	/** The language this control would switch *to*; used where that is clearer. */
	get otherLabel(): string {
		return this.current === 'ca' ? 'English' : 'Català';
	}
}

export const locale = new LocaleState();

if (browser) document.documentElement.lang = locale.current;
