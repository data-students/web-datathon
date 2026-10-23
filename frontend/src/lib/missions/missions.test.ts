// Run with `bun test src/lib/missions` from frontend/.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	MISSIONS,
	MISSION_IDS,
	PRIZE,
	TALKS,
	attendedTalk,
	decidePrize,
	decideScan,
	doneCount,
	rank,
	standOpen,
	status,
	withSettings
} from './missions';
import { parseMadridDateTime, toMadridDateTimeInput } from './time';

const missionIds = new Set<string>(MISSIONS.map((mission) => mission.id));
const at = (value: string) => new Date(value);
const byId = (id: string) => {
	const mission = MISSIONS.find((m) => m.id === id);
	if (!mission) throw new Error(id);
	return mission;
};

test('mission ids, codes and schedules are valid', () => {
	assert.equal(missionIds.size, MISSIONS.length, 'mission ids must be unique');
	assert.deepEqual([...missionIds], [...MISSION_IDS], 'every id is listed once, in order');
	assert.equal(new Set(MISSIONS.map((m) => m.code)).size, MISSIONS.length, 'codes must be unique');

	for (const mission of MISSIONS) {
		assert.match(mission.scheduledAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
		assert.ok(Number.isFinite(Date.parse(mission.scheduledAt)), `${mission.id} timestamp`);
	}
});

test('every mission happens during the event, 14-15 November 2026 in Barcelona', () => {
	for (const mission of MISSIONS) {
		const day = toMadridDateTimeInput(Date.parse(mission.scheduledAt)).slice(0, 10);
		assert.ok(['2026-11-14', '2026-11-15'].includes(day), `${mission.id} is on ${day}`);
	}
});

test('availability is the clock and the override, the same for everybody', () => {
	const [checkin, github] = withSettings([]).filter((m) => ['checkin', 'github'].includes(m.id));
	const before = at('2026-11-14T11:45:00+01:00');
	const after = at('2026-11-14T12:15:00+01:00');
	const nothing = new Set<string>();

	assert.equal(status(checkin, nothing, before), 'open');
	assert.equal(status(github, nothing, before), 'scheduled');
	// Nothing done before it is needed: missing the check-in shuts nothing.
	assert.equal(status(github, nothing, after), 'open');
	assert.equal(status(github, new Set([checkin.id]), after), 'open');
	assert.equal(status({ ...github, activeOverride: true }, nothing, before), 'open');
	assert.equal(status({ ...github, activeOverride: false }, nothing, after), 'inactive');
	assert.equal(status({ ...github, activeOverride: false }, new Set([github.id]), after), 'done');
});

test('settings move a mission and override it; missing settings keep the defaults', () => {
	const moved = '2026-11-14T10:00:00+01:00';
	const states = withSettings([
		{ mission: 'github', scheduledAt: moved, activeOverride: null },
		{ mission: 'xerrada1', scheduledAt: null, activeOverride: false }
	]);
	assert.equal(states.find((m) => m.id === 'github')?.scheduledAt, moved);
	assert.equal(states.find((m) => m.id === 'xerrada1')?.scheduledAt, byId('xerrada1').scheduledAt);
	assert.equal(states.find((m) => m.id === 'xerrada1')?.activeOverride, false);
	assert.equal(states.find((m) => m.id === 'vr')?.activeOverride, null);
});

test('levels: 4 Data Explorer, 7 Data Runner, 10 Data Master', () => {
	assert.equal(rank(0), null);
	assert.equal(rank(3), null);
	assert.equal(rank(4), 'explorer');
	assert.equal(rank(6), 'explorer');
	assert.equal(rank(7), 'runner');
	assert.equal(rank(9), 'runner');
	assert.equal(rank(10), 'master');
	assert.equal(rank(11), 'master', 'past 10 stays the top level');
	assert.equal(rank(MISSION_IDS.length), 'master', 'every mission done is the top level');
	// Only the programme counts: an old row for a dropped mission does not.
	assert.equal(doneCount(new Set(['checkin', 'github', 'challenges', PRIZE])), 2);
});

test('Barcelona time round-trips, including across the October clock change', () => {
	const ts = Date.parse('2026-11-14T09:30:00+01:00');
	assert.equal(toMadridDateTimeInput(ts), '2026-11-14T09:30');
	assert.equal(parseMadridDateTime('2026-11-14T09:30'), ts);
	assert.equal(parseMadridDateTime('2026-07-01T12:00'), Date.parse('2026-07-01T12:00:00+02:00'));
	// 02:30 happens twice on 25 Oct 2026; the earlier (summer time) one is taken.
	assert.equal(parseMadridDateTime('2026-10-25T02:30'), Date.parse('2026-10-25T02:30:00+02:00'));
	assert.equal(parseMadridDateTime('14/11/2026 09:30'), null);
	assert.equal(parseMadridDateTime('2026-11-14T25:00'), null);
});

test('a visit is recorded whenever the mission is open, whatever came before', () => {
	const missions = withSettings([]);
	const fresh = new Set<string>();
	const early = at('2026-11-14T08:00:00+01:00');
	const later = at('2026-11-14T12:15:00+01:00');

	assert.equal(decideScan(missions, fresh, 'checkin', early), 'scheduled');
	assert.equal(decideScan(missions, fresh, 'checkin', later), 'recorded');
	assert.equal(decideScan(missions, fresh, 'github', later), 'recorded');
	assert.equal(decideScan(missions, fresh, 'karaoke', later), 'scheduled');
	assert.equal(decideScan(missions, new Set(['checkin']), 'checkin', later), 'already');
	const paused = withSettings([{ mission: 'github', scheduledAt: null, activeOverride: false }]);
	assert.equal(decideScan(paused, new Set(['checkin']), 'github', later), 'inactive');
});

test('the prize stand opens at the closing ceremony unless staff say otherwise', () => {
	const ceremony = Date.parse(MISSIONS.find((m) => m.id === 'ceremonia')!.scheduledAt);
	const before = new Date(ceremony - 60_000);
	const after = new Date(ceremony + 60_000);
	const stand = (activeOverride: boolean | null, scheduledAt: string | null = null) => [
		{ mission: PRIZE, scheduledAt, activeOverride } as const
	];

	assert.equal(standOpen([], before), false);
	assert.equal(standOpen([], after), true);
	assert.equal(standOpen(stand(true), before), true);
	assert.equal(standOpen(stand(false), after), false);
	assert.equal(standOpen(stand(null, new Date(ceremony - 3_600_000).toISOString()), before), true);
	// Moving the ceremony moves the stand with it.
	const later = new Date(ceremony + 3_600_000).toISOString();
	assert.equal(
		standOpen([{ mission: 'ceremonia', scheduledAt: later, activeOverride: null }], after),
		false
	);
});

test('one prize each, for the level reached, and only at an open stand', () => {
	assert.equal(decidePrize(3, true, false, true), 'not-earned');
	assert.equal(decidePrize(4, true, false, true), 'claimed');
	assert.equal(decidePrize(10, true, false, true), 'claimed');
	assert.equal(decidePrize(10, true, false, false), 'closed');
	assert.equal(decidePrize(10, true, true, false), 'already-claimed');
	assert.equal(decidePrize(10, true, true, true), 'already-claimed');
});

test('no prize at any level without at least one of the three talks', () => {
	assert.equal(decidePrize(4, false, false, true), 'needs-talk');
	assert.equal(decidePrize(10, false, false, true), 'needs-talk');
	assert.equal(decidePrize(3, false, false, true), 'not-earned', 'the level is missing first');
	assert.equal(decidePrize(10, false, true, true), 'already-claimed');
	assert.equal(TALKS.length, 3);
	for (const talk of TALKS) {
		assert.ok(MISSION_IDS.includes(talk), talk);
		assert.equal(attendedTalk(new Set([talk])), true, talk);
	}
	assert.equal(attendedTalk(new Set(['vr', 'snack', 'karaoke'])), false);
});
