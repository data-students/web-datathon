// Run with `bun test src/lib/missions` from frontend/.
// Typing a locked page's address by hand must not get round its lock. The
// pages are static, so these read their source: the guards have to stay where
// they are. What the server allows is checked by scripts/tickets/test-local.sh.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const route = (path: string) =>
	readFileSync(new URL(`../../routes/${path}`, import.meta.url), 'utf8');

test('the missions page sits behind the participant login', () => {
	const layout = route('(app)/+layout.svelte');
	assert.match(layout, /allowed: \(\) => \$isUser,\s*redirectTo: '\/login'/);
	assert.match(layout, /\{#if guard\.ready\}\s*\{@render children\(\)\}/);
});

test('by its address, the game needs a confirmed place; anybody else gets the lock', () => {
	const page = route('(app)/data-missions/+page.svelte');
	assert.match(
		page,
		/const verified = \$derived\(participant\.status === UsersStatusOptions\.VERIFIED\)/
	);
	assert.match(page, /\{#if verified\}\s*<MissionsGame \/>\s*\{:else\}\s*<MissionsLocked/);
	assert.equal(page.match(/<MissionsGame/g)?.length, 1, 'the game is drawn in one place only');
});

test('switched off, the missions page draws nothing and goes to the dashboard', () => {
	const page = route('(app)/data-missions/+page.svelte');
	assert.match(page, /if \(!MISSIONS_ENABLED\) goto\('\/dashboard', \{ replaceState: true \}\)/);
	assert.match(page, /\{#if MISSIONS_ENABLED\}\s*<PortalShell/);
});

test('staff screens need a staff login, and vanish while their switch is off', () => {
	// Outer gate: any staff account, admin or volunteer.
	const admin = route('admin/+layout.svelte');
	assert.match(admin, /allowed: \(\) => \$isStaff,\s*redirectTo: '\/admin-login'/);

	// Full participant data (dashboard, review, people, report): admins only.
	const staffOnly = route('admin/(staff)/+layout.svelte');
	assert.match(staffOnly, /allowed: \(\) => \$isAdmin,\s*redirectTo: '\/admin\/missions'/);

	// Missions: only with the game on, or the scanner set to the VR door.
	// Volunteers are allowed here, so no isAdmin guard on top of the switch.
	const missions = route('admin/missions/+layout.svelte');
	assert.match(missions, /const on = \$derived\(MISSIONS_ENABLED \|\| vrDoor\)/);
	assert.match(missions, /VR_ENABLED &&\s*page\.route\.id === '\/admin\/missions\/scan' &&/);
	assert.match(missions, /if \(!on\)/);
	assert.match(missions, /\{#if on\}\s*\{@render children\(\)\}/);

	// Turns: same participant data as (staff), so admins only, on top of the
	// presentations behind theirs, the log behind either, VR behind its own.
	const tickets = route('admin/tickets/+layout.svelte');
	assert.match(tickets, /allowed: \(\) => \$isAdmin,\s*redirectTo: '\/admin\/missions'/);
	assert.match(tickets, /route\.startsWith\('\/admin\/tickets\/pitch'\)\s*\?\s*PITCH_ENABLED/);
	assert.match(
		tickets,
		/route === '\/admin\/tickets\/log'\s*\?\s*VR_ENABLED \|\| PITCH_ENABLED\s*:\s*VR_ENABLED/
	);
	assert.match(tickets, /if \(on\) return/);
	assert.match(tickets, /\{#if guard\.ready && on\}\s*\{@render children\(\)\}/);
});

test("the team's presentation card is only for a confirmed place", () => {
	const page = route('(app)/teams/+page.svelte');
	assert.match(page, /participant\.status === UsersStatusOptions\.VERIFIED &&/);
	assert.match(page, /\{#if pitchCard\}\s*<PitchTurn/);
});
