// Everything here is the same for every visitor and needs no account, so it is
// rendered at build time: crawlers and link previews read real HTML rather than
// the empty shell the rest of the app boots from.
export const prerender = true;
export const ssr = true;
