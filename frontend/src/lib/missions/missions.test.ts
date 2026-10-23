// Run with `bun test src/lib/missions` from frontend/.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	MISSIONS,
	MISSION_IDS,
	SPECIAL,
	decideScan,
	rank,
	status,
	unclaimed,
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
	const before = at('2026-11-14T10:45:00+01:00');
	const after = at('2026-11-14T11:15:00+01:00');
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

test('rank thresholds', () => {
	assert.equal(rank(0), null);
	assert.equal(rank(2), null);
	assert.equal(rank(3), 'explorer');
	assert.equal(rank(5), 'runner');
	assert.equal(rank(7), 'master');
	assert.equal(rank(10), 'master');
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
	const fresh = { done: new Set<string>(), claimed: new Set<string>() };
	const early = at('2026-11-14T08:00:00+01:00');
	const later = at('2026-11-14T11:15:00+01:00');

	assert.equal(decideScan(missions, fresh, 'checkin', 'visit', early), 'scheduled');
	assert.equal(decideScan(missions, fresh, 'checkin', 'visit', later), 'recorded');
	assert.equal(decideScan(missions, fresh, 'github', 'visit', later), 'recorded');
	assert.equal(decideScan(missions, fresh, 'karaoke', 'visit', later), 'scheduled');
	assert.equal(
		decideScan(missions, { ...fresh, done: new Set(['checkin']) }, 'checkin', 'visit', later),
		'already'
	);
	const paused = withSettings([{ mission: 'github', scheduledAt: null, activeOverride: false }]);
	assert.equal(
		decideScan(paused, { ...fresh, done: new Set(['checkin']) }, 'github', 'visit', later),
		'inactive'
	);
});

test('a prize is handed over once, and only once the mission is done', () => {
	const missions = withSettings([]);
	const did = (ids: string[], claimed: string[] = []) => ({
		done: new Set(ids),
		claimed: new Set(claimed)
	});

	assert.equal(decideScan(missions, did([]), 'checkin', 'claim'), 'not-earned');
	// The activities app answered this first claim with "already handed over".
	assert.equal(decideScan(missions, did(['checkin']), 'checkin', 'claim'), 'claimed');
	assert.equal(
		decideScan(missions, did(['checkin'], ['checkin']), 'checkin', 'claim'),
		'already-claimed'
	);

	const all = MISSIONS.map((m) => m.id);
	assert.equal(decideScan(missions, did(all.slice(0, -1)), SPECIAL, 'claim'), 'not-earned');
	assert.equal(decideScan(missions, did(all), SPECIAL, 'claim'), 'claimed');
	assert.equal(decideScan(missions, did(all, [SPECIAL]), SPECIAL, 'claim'), 'already-claimed');
});

test('unclaimed prizes come in route order, the whole-route prize last', () => {
	const all = new Set<string>(MISSION_IDS);
	assert.deepEqual(unclaimed({ done: new Set(), claimed: new Set() }), []);
	assert.deepEqual(
		unclaimed({ done: new Set(['github', 'checkin']), claimed: new Set(['checkin']) }),
		['github']
	);
	assert.deepEqual(unclaimed({ done: all, claimed: all }), [SPECIAL]);
	assert.deepEqual(unclaimed({ done: all, claimed: new Set([...all, SPECIAL]) }), []);
});
