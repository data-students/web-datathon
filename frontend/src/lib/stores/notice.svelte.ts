/**
 * The one-line confirmation staff screens show after doing something ("Voted
 * for Laia", with an Undo), drawn by the staff shell in its corner so it never
 * covers the work.
 *
 * One at a time: a new confirmation replaces the last, because the last is
 * about something already done.
 */

const VISIBLE_MS = 5000;

export const notice = $state<{ text: string; undo?: () => void; id: number }>({
	text: '',
	id: 0
});

let timer: ReturnType<typeof setTimeout> | undefined;

export function say(text: string, undo?: () => void) {
	notice.text = text;
	notice.undo = undo;
	notice.id++;
	clearTimeout(timer);
	timer = setTimeout(dismiss, VISIBLE_MS);
}

export function dismiss() {
	clearTimeout(timer);
	notice.text = '';
	notice.undo = undefined;
}
