import { eventIcs } from '$lib/calendar';

export const prerender = true;

export const GET = () =>
	new Response(eventIcs(), { headers: { 'content-type': 'text/calendar; charset=utf-8' } });
