/**
 * Which recipient the contact form should start on.
 *
 * The page has three "get in touch" buttons that mean three different inboxes.
 * Rather than three near-identical links, each sets the intent and jumps to the
 * one form, which opens with the right recipient already chosen.
 */
export type ContactAudience = 'general' | 'sponsors' | 'registrations' | 'volunteer';

export const contactIntent = $state<{ audience: ContactAudience | '' }>({ audience: '' });
