/**
 * Team constants, in one place.
 *
 * These mirror the schema and the Go hooks; neither is enforced here. Before
 * this file the numbers were literals inside `teams/+page.svelte` — a `>= 4`
 * for display and a `>= 3` for joining, which agreed with each other only by
 * luck.
 */

/**
 * Including the leader. `team_members.maxSelect` is 3 and the leader is a
 * separate relation, so the schema caps a team at four; `MaxTeamSize` in
 * backend/extensions/participation.go is the same number.
 */
export const MAX_TEAM_SIZE = 4;

/** Seats a leader can still fill, members plus outstanding invitations. */
export const seatsLeft = (taken: number) => Math.max(0, MAX_TEAM_SIZE - taken);

/**
 * `teams.code` autogenerates as `[a-z0-9]{5}` and the column is unique, so a
 * code is always exactly five lowercase alphanumerics. The form normalises what
 * is typed rather than rejecting a pasted code for its capitals or spaces.
 */
export const CODE_LENGTH = 5;
export const normaliseCode = (raw: string) => raw.trim().toLowerCase().replace(/\s+/g, '');
export const isCodeShaped = (raw: string) => /^[a-z0-9]{5}$/.test(normaliseCode(raw));
