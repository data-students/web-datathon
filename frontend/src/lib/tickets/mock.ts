/**
 * Invented tickets, held in this tab's memory, for rehearsing the screens
 * without a backend. Nothing in it reaches PocketBase, and a reload starts it
 * over: nothing about it is real and nothing about it should linger.
 *
 * The scene is laid out around the moment the tab opens, not around the event
 * dates, so it is alive whenever somebody rehearses: one VR slot running, the
 * next one almost full; one jury two teams in with the participant's team one
 * turn away.
 *
 * It runs the same rules as the server (vr.ts, pitch.ts), so what a rehearsal
 * shows is what the real thing will do. Free of `$lib` imports so `bun test`
 * can drive it with a fixed clock and a fixed draw.
 */

import type {
	AuditEntry,
	PitchOverride,
	PitchRegisterChange,
	PitchSchedule,
	PitchTurnView,
	PitchScanResult,
	PitchView,
	TicketsAdminSource,
	TicketsSource,
	VrChooseResult,
	VrOpenSlots,
	VrScoreBoard,
	VrScoreChange,
	VrOverride,
	VrRequestResult,
	VrView
} from './contract';
import {
	CHALLENGE_CLOSE,
	challengeFollowJury,
	challengeLocked,
	REGISTRATION_CLOSE,
	REGISTRATION_OPEN,
	PITCH_ALERT_MINUTES,
	PITCH_AUTO_MINUTES,
	PITCH_MINUTES_PER_TEAM,
	PITCH_ON_TIME_TOLERANCE_MINUTES,
	PITCH_TRAVEL_MINUTES,
	SIDE_CHALLENGES,
	ahead,
	appendToQueue,
	decidePitchScan,
	estimatedAt,
	overdue,
	generateSchedule,
	juryProblems,
	rebalance,
	onTime,
	juryQueue,
	nextExtraAt,
	pitchSlotChanged,
	queueJuries,
	requestChanged,
	requestProblem,
	seededIntN,
	turnTimes,
	turnsClash,
	windowOpen,
	type Exclusion,
	type IntN,
	type PitchJury,
	type PitchExtraSlot,
	type PitchSlot,
	type PitchTeam,
	type SideChallenge
} from './pitch';
import {
	VR_SEATS,
	assignSeat,
	canRequest,
	chooseSlot,
	effectiveStatus,
	firstFreeSeat,
	generateSlots,
	openSlots,
	scanWindow,
	shiftSlots,
	vrGate,
	vrSlotChanged,
	vrTicketChanged,
	type Manual,
	type VrSlot,
	type VrTicket
} from './vr';
import { canClose, checkEntry, globalResult, type ScoreEntry, type VrFinal } from './vrScores';

const MINUTE = 60_000;
const QUARTER = 15 * MINUTE;

/** The signed-in participant, as far as the mock is concerned. */
export const MOCK_ME = 'mock-me';
const MY_TEAM = 'mock-team';
const STAFF = 'staff@datathon.test';

/** Thrown for anything the server would refuse; `code` is what the screen translates. */
export class TicketsError extends Error {
	constructor(readonly code: string) {
		super(code);
	}
}

/**
 * The participant id inside an entry QR, without checking its signature — the
 * mock has no key, exactly like the missions mock. A bare id is accepted too,
 * so a rehearsal can "scan" an invented participant by typing them in.
 */
function readUid(token: string): string | null {
	const raw = token.trim();
	if (!raw) return null;
	if (!raw.includes('.')) return raw;
	try {
		const payload = JSON.parse(atob(raw.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
		return typeof payload.uid === 'string' && payload.uid ? payload.uid : null;
	} catch {
		return null;
	}
}

const iso = (ms: number) => new Date(ms).toISOString();

export interface MockOptions {
	now?: () => Date;
	intn?: IntN;
	/** Where the `vr` mission stands for the participant (missions.ts `status`). */
	vrMissionStatus?: () => string;
	/** The side rounds (PUBLIC_PITCH_ROUNDS_ENABLED): the ticket's extra questions. Off by default. */
	rounds?: boolean;
}

export function createTicketsMock(options: MockOptions = {}) {
	const now = options.now ?? (() => new Date());
	// A fixed draw for the tests; otherwise every draft is drawn from a seed.
	const fixedIntn: IntN | undefined = options.intn;
	const vrMissionStatus = options.vrMissionStatus ?? (() => 'open');
	const rounds = options.rounds ?? false;
	const opened = now().getTime();

	/* ---------------------------- people ---------------------------- */

	const names = new Map<string, string>([
		[MOCK_ME, 'Tu (prova)'],
		['mock-anna', 'Anna Serra'],
		['mock-biel', 'Biel Roca']
	]);
	const nameOf = (uid: string) => names.get(uid) ?? uid;

	const challenges = new Map([
		['c1', 'Challenge A'],
		['c2', 'Challenge B'],
		['c3', 'Challenge C']
	]);

	const teamNames = new Map<string, string>([[MY_TEAM, 'El teu equip']]);
	const teams: PitchTeam[] = [
		{
			id: MY_TEAM,
			challenge: 'c1',
			registered: true,
			members: [
				{ uid: MOCK_ME, checkedIn: true },
				{ uid: 'mock-anna', checkedIn: true },
				{ uid: 'mock-biel', checkedIn: false }
			]
		}
	];
	// The side challenge each one opted for, and whether it asked for the
	// sponsors' jury: only read with the rounds on.
	const invented: [
		id: string,
		name: string,
		challenge: string,
		checkedIn: boolean,
		side: string | null,
		sponsor: boolean
	][] = [
		['t-ona', 'Ona', 'c1', true, 'tukey', false],
		['t-pau', 'Pau', 'c1', true, null, true],
		['t-mar', 'Mar', 'c1', true, 'tinybird', false],
		['t-riu', 'Riu', 'c2', true, 'tukey', true],
		['t-sol', 'Sol', 'c3', true, null, false],
		['t-nit', 'Nit', 'c2', true, null, true],
		['t-buit', 'Buit', 'c3', false, null, false],
		['t-sense', 'Sense challenge', '', true, null, false]
	];
	for (const [id, name, challenge, checkedIn, side, sponsor] of invented) {
		teamNames.set(id, name);
		const members = [`${id}-1`, `${id}-2`].map((uid, n) => {
			names.set(uid, `${name} ${n + 1}`);
			return { uid, checkedIn };
		});
		// Every invented team signed up: the order in the scene is already out.
		teams.push({
			id,
			challenge,
			registered: true,
			members,
			...(rounds ? { request: { side, sponsor } } : {})
		});
	}
	if (rounds) teams[0].request = { side: null, sponsor: false };
	const teamOf = (uid: string) => teams.find((t) => t.members.some((m) => m.uid === uid));
	const teamById = (id: string) => teams.find((t) => t.id === id);

	/* ------------------------------ audit ----------------------------- */

	const log: AuditEntry[] = [];
	function record(entry: Omit<AuditEntry, 'at' | 'actor'> & { actor?: string }) {
		// Optional, as on the server: who, when and what are always logged.
		const reason = entry.reason.trim();
		log.push({
			...entry,
			reason,
			targetLabel: labelOf(entry.targetType, entry.targetId),
			actor: entry.actor ?? STAFF,
			at: now().toISOString()
		});
	}

	/** What the log shows for a target: a name for a person or team, a time for a slot. */
	function labelOf(type: AuditEntry['targetType'], id: string): string | undefined {
		if (type === 'vr_ticket' || (type === 'vr_score' && id !== '*')) return nameOf(id);
		if (type === 'pitch_slot') return teamNames.get(id);
		if (type === 'vr_slot' && id !== '*') {
			const at = new Date(id);
			return Number.isNaN(at.getTime())
				? undefined
				: at.toLocaleTimeString('en-GB', {
						timeZone: 'Europe/Madrid',
						hour: '2-digit',
						minute: '2-digit'
					});
		}
		return undefined;
	}

	/* ------------------------------- VR ------------------------------- */

	const quarter = Math.floor(opened / QUARTER) * QUARTER;
	let slots: VrSlot[] = generateSlots(iso(quarter - QUARTER), iso(quarter + 3 * 60 * MINUTE));
	let queueOpen = true;
	const tickets: VrTicket[] = [];

	// The slot that ended: everybody came but two. The running one: full. The
	// next one: one seat left, which is where the participant's request lands.
	const seed = (slotIndex: number, count: number, status: (seat: number) => VrTicket['status']) => {
		for (let seat = 1; seat <= count; seat++) {
			const uid = `mock-vr-${slotIndex}-${seat}`;
			names.set(uid, `Participant ${slotIndex}·${String(seat).padStart(2, '0')}`);
			tickets.push({ uid, slot: slots[slotIndex].id, seat, status: status(seat), manual: 'auto' });
		}
	};
	seed(0, VR_SEATS, (seat) => (seat > 14 ? 'booked' : 'checked_in'));
	seed(1, VR_SEATS, (seat) => (seat <= 6 ? 'checked_in' : 'booked'));
	seed(2, VR_SEATS - 1, () => 'booked');

	const slotById = (id: string) => slots.find((s) => s.id === id);
	const ticketOf = (uid: string) => tickets.find((t) => t.uid === uid);

	function vrView(): VrView {
		const mine = ticketOf(MOCK_ME);
		const slot = mine && slotById(mine.slot);
		const at = now();
		return {
			queueOpen,
			ticket:
				mine && slot
					? {
							slot: { ...slot },
							seat: mine.seat,
							status: effectiveStatus(mine, slot, at),
							window: (({ from, until }) => ({ from: iso(from), until: iso(until) }))(
								scanWindow(slot)
							)
						}
					: null,
			serverNow: at.toISOString()
		};
	}

	function requestVr(): VrRequestResult {
		// An existing ticket comes back whatever the queue or the mission say:
		// asking twice is not a second request.
		if (ticketOf(MOCK_ME)) return { outcome: 'existing', view: vrView() };
		if (!queueOpen) return { outcome: 'closed' };
		if (!canRequest(vrMissionStatus())) return { outcome: 'locked' };
		const result = assignSeat(slots, tickets, MOCK_ME, now());
		if (result.kind === 'full') return { outcome: 'full' };
		if (result.kind === 'existing') return { outcome: 'existing', view: vrView() };
		tickets.push({
			uid: MOCK_ME,
			slot: result.slot.id,
			seat: result.seat,
			status: 'booked',
			manual: 'auto'
		});
		return { outcome: 'assigned', view: vrView() };
	}

	function chooseVr(slotId: string): VrChooseResult {
		if (!queueOpen) return { outcome: 'closed' };
		if (!ticketOf(MOCK_ME) && !canRequest(vrMissionStatus())) return { outcome: 'locked' };
		const choice = chooseSlot(slots, tickets, MOCK_ME, slotId, now());
		if (choice.kind === 'assigned') {
			tickets.push({
				uid: MOCK_ME,
				slot: choice.slot.id,
				seat: choice.seat,
				status: 'booked',
				manual: 'auto'
			});
		} else if (choice.kind === 'moved') {
			Object.assign(ticketOf(MOCK_ME)!, { slot: choice.slot.id, seat: choice.seat });
		} else if (choice.kind !== 'same') {
			return { outcome: choice.kind };
		}
		return { outcome: choice.kind, view: vrView() };
	}

	function vrOverride(change: VrOverride) {
		if (change.action === 'shift_slots') {
			record({
				action: change.action,
				targetType: 'vr_slot',
				targetId: change.from,
				reason: change.reason
			});
			slots = shiftSlots(slots, change.from, change.minutes);
			return;
		}
		// The slot switches are the only changes without a person.
		if (!('uid' in change)) {
			const slot = slotById(change.slot);
			if (!slot) throw new TicketsError('not-found');
			if (change.expect && vrSlotChanged(change.expect, slot)) throw new TicketsError('changed');
			record({
				action: change.action,
				targetType: 'vr_slot',
				targetId: slot.id,
				reason: change.reason
			});
			slot.manual =
				change.action === 'slot_on' ? 'on' : change.action === 'slot_off' ? 'off' : 'auto';
			return;
		}

		const ticket = ticketOf(change.uid);
		if (!ticket) throw new TicketsError('not-found');
		if (
			change.expect &&
			vrTicketChanged(change.expect, ticket, slotById(ticket.slot) ?? null, now())
		) {
			throw new TicketsError('changed');
		}
		if (change.action === 'reassign') {
			const target = slotById(change.slot);
			if (!target) throw new TicketsError('not-found');
			const seat = firstFreeSeat(target, tickets, change.uid);
			if (seat === null) throw new TicketsError('slot-full');
			record({
				action: change.action,
				targetType: 'vr_ticket',
				targetId: ticket.uid,
				reason: change.reason
			});
			// The same ticket moves: one per person stays true.
			Object.assign(ticket, { slot: target.id, seat, status: 'booked', manual: 'auto' });
			return;
		}
		record({
			action: change.action,
			targetType: 'vr_ticket',
			targetId: ticket.uid,
			reason: change.reason
		});
		switch (change.action) {
			case 'force_on':
				ticket.manual = 'on';
				break;
			case 'force_off':
				ticket.manual = 'off';
				break;
			case 'auto':
				ticket.manual = 'auto';
				break;
			case 'cancel':
				ticket.status = 'cancelled';
				break;
			case 'mark_checked_in':
				ticket.status = 'checked_in';
				break;
			case 'mark_no_show':
				ticket.status = 'no_show';
				break;
		}
	}

	/* -------------------------- presentations ------------------------- */

	let juries: PitchJury[] = [
		{ number: 1, label: 'Jurat 1', room: 'A1', challenges: ['c1'] },
		{ number: 2, label: 'Jurat 2', room: 'A2', challenges: ['c2', 'c3'] }
	];
	let minutesPerTeam = PITCH_MINUTES_PER_TEAM;
	// Two turns and t-pau's 4 late minutes ago, so t-mar is due right as the
	// scene opens, whatever the minutes per team.
	const pitchStart = Math.floor(opened / MINUTE) * MINUTE - (2 * minutesPerTeam + 4) * MINUTE;
	let excluded: Exclusion[] = [];
	let published = true;
	/** Every draw adds one; a screen showing an older one is told `changed`. */
	let draft = 0;
	let drawSeed: number | null = null;
	let autoAdvance = false;
	/** Who has presented: the members whose QR a jury scanned (their mission 10). */
	const presentedBy = new Set<string>();

	const seedSlot = (
		team: string,
		jury: number,
		position: number,
		startedLate?: number
	): PitchSlot => {
		const started = startedLate !== undefined;
		// A team already on stage was started by its first checked-in member.
		if (started) presentedBy.add(teamById(team)!.members.find((m) => m.checkedIn)!.uid);
		return {
			team,
			jury,
			position,
			scheduledAt: iso(pitchStart + (position - 1) * minutesPerTeam * MINUTE),
			status: started ? 'done' : 'pending',
			manual: 'auto',
			startedAt: started
				? iso(pitchStart + ((position - 1) * minutesPerTeam + startedLate) * MINUTE)
				: null,
			confirmed: started
		};
	};
	// Jury 1 runs a little late; the participant's team is next but one.
	let pitchSlots: PitchSlot[] = [
		seedSlot('t-ona', 1, 1, 0),
		seedSlot('t-pau', 1, 2, 4),
		seedSlot('t-mar', 1, 3),
		seedSlot(MY_TEAM, 1, 4),
		seedSlot('t-riu', 2, 1, 0),
		seedSlot('t-sol', 2, 2),
		seedSlot('t-nit', 2, 3)
	];

	const slotOfTeam = (team: string) => pitchSlots.find((s) => s.team === team);

	/** Second turns: a side challenge's round, or moved up by the AED jury. */
	let extraSlots: PitchExtraSlot[] = [];
	/** A jury's queue as its room runs it: its own teams, then the second turns sent there. */
	const queueOf = (jury: number) => juryQueue(pitchSlots, extraSlots, jury);
	/** The stored turn behind a queue entry, to change it: the drawn one, or a second one. */
	const turnAt = (team: string, jury: number): PitchSlot | undefined => {
		const own = slotOfTeam(team);
		if (own && own.jury === jury) return own;
		return extraSlots.find((s) => s.team === team && s.jury === jury);
	};
	const extraOf = (team: string, jury: number) =>
		extraSlots.find((s) => s.team === team && s.jury === jury);
	/** Positions 1..n among a jury's second turns, in the order given. */
	function renumberExtra(jury: number, order: PitchExtraSlot[]) {
		order.forEach((s, i) => {
			s.jury = jury;
			s.position = i + 1;
		});
	}
	const membersOf = (team: string) => teamById(team)?.members.map((m) => m.uid) ?? [];

	/** Positions 1..n with no gaps, and the plan redrawn from the jury's first turn. */
	function renumber(jury: number, order: PitchSlot[]) {
		const start = Math.min(
			...pitchSlots.filter((s) => s.jury === jury).map((s) => Date.parse(s.scheduledAt)),
			Infinity
		);
		const base = Number.isFinite(start) ? start : pitchStart;
		order.forEach((s, i) => {
			s.jury = jury;
			s.position = i + 1;
			s.scheduledAt = iso(base + i * minutesPerTeam * MINUTE);
		});
	}

	function moveTeam(team: string, jury: number, position: number) {
		const slot = slotOfTeam(team);
		if (!slot) throw new TicketsError('not-found');
		if (!juries.some((j) => j.number === jury)) throw new TicketsError('no-jury');
		const from = slot.jury;
		const stay = pitchSlots
			.filter((s) => s.jury === from && s !== slot)
			.sort((a, b) => a.position - b.position);
		if (from !== jury) renumber(from, stay);
		const target = (from === jury ? stay : pitchSlots.filter((s) => s.jury === jury && s !== slot))
			.slice()
			.sort((a, b) => a.position - b.position);
		target.splice(Math.max(0, Math.min(position - 1, target.length)), 0, slot);
		renumber(jury, target);
	}

	/**
	 * With automatic advance on, every turn that has held its jury for
	 * PITCH_AUTO_MINUTES moves on, logged with no actor. Run on every look, as
	 * the server does: there is no timer.
	 */
	function applyAuto() {
		if (!published || !autoAdvance) return;
		const at = now();
		for (const jury of queueJuries(pitchSlots, extraSlots)) {
			for (const [team, by] of overdue(queueOf(jury), at, minutesPerTeam, PITCH_AUTO_MINUTES)) {
				const slot = turnAt(team, jury)!;
				slot.status = 'done';
				slot.startedAt = at.toISOString();
				record({
					action: 'auto_start',
					targetType: 'pitch_slot',
					targetId: team,
					reason: `automatic: ${by} min past due`,
					actor: ''
				});
			}
		}
	}

	/** Whether participants may still change their team's challenge. */
	let challengeManual: Manual = 'auto';
	const challengeOpen = (at: Date) => windowOpen(challengeManual, null, CHALLENGE_CLOSE, at);

	function pickChallenge(challenge: string): PitchView {
		const team = teamOf(MOCK_ME);
		if (!team) throw new TicketsError('no-team');
		if (!challengeOpen(now())) throw new TicketsError('challenge-closed');
		if (!challenges.has(challenge)) throw new TicketsError('not-found');
		if (team.challenge === challenge) return pitchView();
		if (challengeLocked(team.challenge, challenge)) throw new TicketsError('challenge-locked');
		const before = team.challenge;
		team.challenge = challenge;
		record({
			action: 'challenge_pick',
			targetType: 'pitch_slot',
			targetId: team.id,
			reason: 'chosen by a team member',
			actor: nameOf(MOCK_ME)
		});
		followChallenge(team.id, before);
		return pitchView();
	}

	/** Staff change a team's challenge (the server: the team record, in the dashboard). */
	function setTeamChallenge(teamId: string, challenge: string) {
		const team = teamById(teamId);
		if (!team) throw new TicketsError('not-found');
		if (!challenges.has(challenge)) throw new TicketsError('not-found');
		const before = team.challenge;
		team.challenge = challenge;
		followChallenge(teamId, before);
	}

	/**
	 * After a team's challenge changes, its drawn turn goes to the end of the
	 * jury that hears the new one (challengeFollowJury). The server does the
	 * same on every save of a team, staff's included.
	 */
	function followChallenge(teamId: string, before: string) {
		const slot = slotOfTeam(teamId);
		const jury = challengeFollowJury(slot, juries, teamById(teamId)?.challenge ?? '');
		if (!slot || jury === null) return;
		const from = slot.jury;
		moveTeam(teamId, jury, Infinity);
		record({
			action: 'challenge_follow',
			targetType: 'pitch_slot',
			targetId: teamId,
			reason: `challenge ${before || '—'} → ${teamById(teamId)?.challenge}: jury ${from} → ${jury}`,
			actor: ''
		});
	}

	/** The ticket to present. The scene's teams all asked for it, the participant's included. */
	let registrationManual: Manual = 'auto';
	const registrationOpen = (at: Date) =>
		windowOpen(registrationManual, REGISTRATION_OPEN, REGISTRATION_CLOSE, at);
	let sides: SideChallenge[] = SIDE_CHALLENGES.map((s) => ({ ...s }));
	/** Who in the team asked for the ticket, or last changed it. */
	const ticketBy = new Map<string, string>([[MY_TEAM, MOCK_ME]]);

	function registerPitch(change: PitchRegisterChange): PitchView {
		const team = teamOf(MOCK_ME);
		if (!team) throw new TicketsError('no-team');
		if (!registrationOpen(now())) throw new TicketsError('registration-closed');
		if (change.challenge !== undefined && change.challenge !== team.challenge) {
			throw new TicketsError('challenge-locked');
		}
		if (
			change.expect &&
			requestChanged(change.expect, {
				registered: team.registered,
				request: team.request ?? null
			})
		) {
			throw new TicketsError('changed');
		}
		if (!change.register) {
			team.registered = false;
			delete team.request;
			ticketBy.delete(team.id);
			return pitchView();
		}
		if (!team.challenge) throw new TicketsError('no-challenge');
		if (rounds) {
			const request = { side: change.request?.side ?? null, sponsor: !!change.request?.sponsor };
			const problem = requestProblem(request, sides);
			if (problem) throw new TicketsError(problem);
			team.request = request;
		}
		team.registered = true;
		ticketBy.set(team.id, MOCK_ME);
		return pitchView();
	}

	/** One of a team's turns, read off the queue of the jury it is in. */
	function turnView(team: string, jury: number, at: Date): PitchTurnView | null {
		const queue = queueOf(jury);
		const slot = queue.find((s) => s.team === team);
		if (!slot) return null;
		const info = juries.find((j) => j.number === jury);
		const estimate = estimatedAt(queue, team, at, minutesPerTeam);
		const active =
			slot.status === 'pending' &&
			decidePitchScan({ published, slots: queue, team, jury, scanned: false }) === 'recorded';
		return {
			jury,
			juryLabel: info?.label ?? '',
			room: info?.room ?? '',
			position: slot.position,
			ahead: ahead(queue, team),
			scheduledAt: slot.scheduledAt,
			estimatedAt: estimate?.toISOString() ?? null,
			onTime: onTime(slot, estimate, PITCH_ON_TIME_TOLERANCE_MINUTES),
			status: slot.status,
			active,
			unconfirmed: slot.status === 'done' && !slot.confirmed,
			meScanned: presentedBy.has(MOCK_ME)
		};
	}

	function pitchView(): PitchView {
		applyAuto();
		const at = now();
		const team = teamOf(MOCK_ME);
		const slot = team && published ? slotOfTeam(team.id) : undefined;
		const turn = team && slot ? turnView(team.id, slot.jury, at) : null;
		const extra: PitchView['extra'] =
			team && published
				? extraSlots
						.filter((e) => e.team === team.id)
						.sort((a, b) => a.jury - b.jury)
						.map((e) => ({ ...turnView(team.id, e.jury, at)!, kind: e.kind }))
				: [];
		const challenge: PitchView['challenge'] = team
			? {
					open: challengeOpen(at),
					closesAt: new Date(CHALLENGE_CLOSE).toISOString(),
					current: team.challenge || null,
					options: [...challenges].map(([id, name]) => ({ id, name }))
				}
			: null;
		const registration: PitchView['registration'] = team
			? {
					open: registrationOpen(at),
					opensAt: new Date(REGISTRATION_OPEN).toISOString(),
					closesAt: new Date(REGISTRATION_CLOSE).toISOString(),
					registered: team.registered,
					by: team.registered ? nameOf(ticketBy.get(team.id) ?? MOCK_ME) : null,
					rounds,
					request:
						rounds && team.registered
							? { ...(team.request ?? { side: null, sponsor: false }) }
							: null,
					sides: sides.map(({ id, name }) => ({ id, name }))
				}
			: null;
		return { published, turn, extra, challenge, registration, serverNow: at.toISOString() };
	}

	function schedule(): PitchSchedule {
		applyAuto();
		const at = now();
		const rows: PitchSchedule['rows'] = [];
		for (const jury of queueJuries(pitchSlots, extraSlots)) {
			const queue = queueOf(jury);
			const late = published
				? overdue(queue, at, minutesPerTeam, PITCH_ALERT_MINUTES)
				: new Map<string, number>();
			for (const s of queue) {
				const team = teamById(s.team);
				rows.push({
					team: s.team,
					teamName: teamNames.get(s.team) ?? s.team,
					challenge: challenges.get(team?.challenge ?? '') ?? '',
					jury,
					position: s.position,
					scheduledAt: s.scheduledAt,
					estimatedAt: estimatedAt(queue, s.team, at, minutesPerTeam)?.toISOString() ?? null,
					checkins: membersOf(s.team)
						.filter((uid) => presentedBy.has(uid))
						.map((uid) => ({ uid, name: nameOf(uid) })),
					status: s.status,
					confirmed: s.confirmed,
					overdue: late.get(s.team) ?? null,
					manual: s.manual,
					startedAt: s.startedAt,
					side: (rounds && team?.request?.side) || null,
					sponsor: (rounds && team?.request?.sponsor) || false,
					kind: extraOf(s.team, jury)?.kind ?? 'main',
					conflict:
						published &&
						turnsClash(
							turnTimes(pitchSlots, extraSlots, s.team, at, minutesPerTeam),
							minutesPerTeam,
							PITCH_TRAVEL_MINUTES
						)
				});
			}
		}
		return {
			published,
			draft,
			seed: drawSeed,
			rounds,
			sides: rounds ? sides.map((s) => ({ ...s })) : [],
			juries: juries.map((j) => ({ ...j, challenges: [...j.challenges] })),
			challenges: [...challenges].map(([id, name]) => ({
				id,
				name,
				teams: teams.filter((t) => t.challenge === id).length
			})),
			minutesPerTeam,
			rows,
			excluded: excluded.map((e) => ({ ...e, teamName: teamNames.get(e.team) ?? e.team })),
			autoAdvance,
			alertMinutes: PITCH_ALERT_MINUTES,
			autoMinutes: PITCH_AUTO_MINUTES,
			challengePick: {
				manual: challengeManual,
				open: challengeOpen(at),
				closesAt: new Date(CHALLENGE_CLOSE).toISOString()
			},
			registration: {
				manual: registrationManual,
				open: registrationOpen(at),
				opensAt: new Date(REGISTRATION_OPEN).toISOString(),
				closesAt: new Date(REGISTRATION_CLOSE).toISOString(),
				registered: teams.filter((t) => t.registered).length
			}
		};
	}

	function scanPitch(token: string, jury: number): PitchScanResult {
		const uid = readUid(token);
		if (!uid) return { outcome: 'invalid', who: '', teamName: '' };
		applyAuto();
		const team = teamOf(uid);
		// The team's turn in this room if it has one there — its draw or a
		// second turn — else its own jury's, to point at the right room.
		const here = queueOf(jury);
		const inHere = !!team && here.some((s) => s.team === team.id);
		const queue = inHere ? here : pitchSlots;
		const outcome = decidePitchScan({
			published,
			slots: queue,
			team: team?.id ?? null,
			jury,
			scanned: presentedBy.has(uid)
		});
		const slot = team && (inHere ? turnAt(team.id, jury) : slotOfTeam(team.id));
		if ((outcome === 'recorded' || outcome === 'joined') && slot) {
			if (outcome === 'recorded') {
				slot.status = 'done';
				slot.startedAt = now().toISOString();
			}
			slot.confirmed = true;
			presentedBy.add(uid);
		}
		return {
			outcome,
			who: nameOf(uid),
			teamName: team ? (teamNames.get(team.id) ?? team.id) : '',
			jury: outcome === 'wrong-jury' ? slot?.jury : undefined,
			ahead: outcome === 'not-yet' && team ? ahead(queue, team.id) : undefined
		};
	}

	function pitchOverride(change: PitchOverride) {
		if (!published && change.draft !== undefined && change.draft !== draft) {
			throw new TicketsError('changed');
		}
		if (change.action === 'add') {
			if (published) throw new TicketsError('published');
			if (slotOfTeam(change.team)) throw new TicketsError('already-scheduled');
			if (!teamById(change.team)) throw new TicketsError('not-found');
			if (!juries.some((j) => j.number === change.jury)) throw new TicketsError('no-jury');
			record({
				action: 'add',
				targetType: 'pitch_slot',
				targetId: change.team,
				reason: change.reason
			});
			pitchSlots = appendToQueue(
				pitchSlots,
				change.team,
				change.jury,
				minutesPerTeam,
				iso(pitchStart)
			);
			excluded = excluded.filter((e) => e.team !== change.team);
			return;
		}
		const own = slotOfTeam(change.team);
		// Another jury than the drawn one's: a second turn.
		const second =
			change.queue !== undefined && own?.jury !== change.queue
				? extraOf(change.team, change.queue)
				: undefined;
		if (change.action === 'remove') {
			if (!second) throw new TicketsError('not-found');
			record({
				action: 'remove_turn',
				targetType: 'pitch_slot',
				targetId: change.team,
				reason: change.reason
			});
			extraSlots = extraSlots.filter((e) => e !== second);
			renumberExtra(
				second.jury,
				extraSlots.filter((e) => e.jury === second.jury).sort((a, b) => a.position - b.position)
			);
			return;
		}
		const slot = change.queue !== undefined && own?.jury !== change.queue ? second : own;
		if (!slot) throw new TicketsError('not-found');
		// A second turn has its own place among the second turns: no move across queues.
		if (second && change.action === 'move') throw new TicketsError('not-found');
		if (change.expect && pitchSlotChanged(change.expect, slot)) throw new TicketsError('changed');
		record({
			action: change.action,
			targetType: 'pitch_slot',
			targetId: change.team,
			reason: change.reason
		});
		switch (change.action) {
			case 'start':
				// "Comença presentació": stops holding the queue, unconfirmed
				// until a member's QR is scanned.
				slot.status = 'done';
				slot.startedAt ??= now().toISOString();
				break;
			case 'force_on':
				slot.manual = 'on';
				break;
			case 'force_off':
				slot.manual = 'off';
				break;
			case 'auto':
				slot.manual = 'auto';
				break;
			case 'skip':
				slot.status = 'skipped';
				break;
			case 'requeue':
				// Back in the queue at the end of its jury: the teams already
				// waiting keep their place.
				slot.status = 'pending';
				slot.startedAt = null;
				if (second) {
					const rest = extraSlots
						.filter((e) => e.jury === second.jury && e !== second)
						.sort((a, b) => a.position - b.position);
					renumberExtra(second.jury, [...rest, second]);
				} else moveTeam(slot.team, slot.jury, Infinity);
				break;
			case 'move':
				moveTeam(slot.team, change.jury, change.position);
				break;
		}
	}

	/* ---------------------------- VR scores --------------------------- */

	const scores: ScoreEntry[] = [];
	let vrFinal: VrFinal | null = null;
	let scoresClosed: VrScoreBoard['closed'] = null;
	const checkedIn = (slot: string, uid: string) =>
		tickets.some((t) => t.slot === slot && t.uid === uid && t.status === 'checked_in');

	function writeScore(entry: Omit<ScoreEntry, 'id' | 'enteredBy' | 'at'>) {
		scores.push({
			...entry,
			id: `score-${scores.length + 1}`,
			enteredBy: STAFF,
			at: now().toISOString()
		});
	}
	// The slot that ended has a tie at the top, and so does the running one
	// with it: enough to rehearse a round tiebreak and a final across slots.
	for (let seat = 1; seat <= 14; seat++) {
		const kills = seat === 3 || seat === 9 ? 14 : (seat * 5) % 12;
		writeScore({
			slot: slots[0].id,
			uid: `mock-vr-0-${seat}`,
			game: 'round',
			attempt: 1,
			kills,
			reason: '',
			supersedes: null
		});
	}
	writeScore({
		slot: slots[1].id,
		uid: 'mock-vr-1-2',
		game: 'round',
		attempt: 1,
		kills: 14,
		reason: '',
		supersedes: null
	});

	function scoreBoard(): VrScoreBoard {
		const at = now().getTime();
		const started = slots.filter((s) => Date.parse(s.startsAt) <= at);
		const people = new Set([...tickets.map((t) => t.uid), ...scores.map((e) => e.uid)]);
		return {
			entries: scores.map((e) => ({ ...e })),
			names: Object.fromEntries([...people].map((uid) => [uid, nameOf(uid)])),
			slots: started.map((slot) => ({
				slot: { ...slot },
				players: tickets
					.filter((t) => t.slot === slot.id && t.status === 'checked_in')
					.sort((x, y) => x.seat - y.seat)
					.map((t) => t.uid)
			})),
			final: vrFinal && {
				...vrFinal,
				candidates: [...vrFinal.candidates],
				responses: { ...vrFinal.responses }
			},
			closed: scoresClosed && { ...scoresClosed },
			slotsOver: slots.every((s) => Date.parse(s.endsAt) <= at)
		};
	}

	function scoreChange(change: VrScoreChange) {
		const scoreLog = (action: string, targetId: string, reason: string) =>
			record({ action, targetType: 'vr_score', targetId, reason });
		if (change.action === 'score') {
			const refusal = checkEntry(scores, change, checkedIn, vrFinal, scoresClosed !== null);
			if (refusal) throw new TicketsError(refusal);
			writeScore({ ...change, reason: change.reason.trim() });
			return;
		}
		if (change.action === 'reopen') {
			if (!scoresClosed) throw new TicketsError('not-found');
			scoreLog('scores_reopen', '*', change.reason);
			scoresClosed = null;
			return;
		}
		if (scoresClosed) throw new TicketsError('closed');
		const result = globalResult(scores, vrFinal);
		switch (change.action) {
			case 'call_final':
				if (result.kind !== 'final-needed') throw new TicketsError('not-in-play');
				scoreLog('final_call', '*', change.reason);
				vrFinal = { candidates: result.uids, responses: {}, decision: null };
				return;
			case 'final_response':
				if (result.kind !== 'awaiting' || !result.uids.includes(change.uid)) {
					throw new TicketsError('not-in-play');
				}
				scoreLog(`final_${change.response}`, change.uid, change.reason);
				vrFinal!.responses[change.uid] = change.response;
				return;
			case 'final_decide':
				if (result.kind !== 'staff-decides' || !result.uids.includes(change.uid)) {
					throw new TicketsError('not-in-play');
				}
				scoreLog('final_decide', change.uid, change.reason);
				vrFinal!.decision = { uid: change.uid, reason: change.reason.trim(), by: STAFF };
				return;
			case 'close': {
				const board = scoreBoard();
				if (!canClose(scores, vrFinal, board.slotsOver)) throw new TicketsError('cannot-close');
				scoreLog('scores_close', '*', change.reason);
				scoresClosed = { at: now().toISOString(), by: STAFF, reason: change.reason.trim() };
				return;
			}
		}
	}

	/* ----------------------------- sources ---------------------------- */

	const source: TicketsSource = {
		mock: true,
		async vr() {
			return vrView();
		},
		async requestVr() {
			return requestVr();
		},
		async vrOpenSlots(): Promise<VrOpenSlots> {
			const at = now();
			return {
				slots: openSlots(slots, tickets, at).map((o) => ({ slot: { ...o.slot }, free: o.free })),
				serverNow: at.toISOString()
			};
		},
		async chooseVr(slot) {
			return chooseVr(slot);
		},
		async pitch() {
			return pitchView();
		},
		async pickChallenge(challenge) {
			return pickChallenge(challenge);
		},
		async registerPitch(change) {
			return registerPitch(change);
		}
	};

	const admin: TicketsAdminSource = {
		mock: true,
		async vrSlots() {
			const at = now();
			return slots.map((slot) => ({
				slot: { ...slot },
				tickets: tickets
					.filter((t) => t.slot === slot.id)
					.sort((a, b) => a.seat - b.seat)
					.map((t) => ({
						uid: t.uid,
						name: nameOf(t.uid),
						seat: t.seat,
						status: effectiveStatus(t, slot, at),
						manual: t.manual
					}))
			}));
		},
		async generateVrSlots({ start, end, minutes, capacity }) {
			if (tickets.length) throw new TicketsError('tickets-exist');
			slots = generateSlots(start, end, minutes, capacity);
		},
		async vrQueueOpen() {
			return queueOpen;
		},
		async setVrQueueOpen(open, reason) {
			record({
				action: open ? 'queue_open' : 'queue_close',
				targetType: 'vr_slot',
				targetId: '*',
				reason
			});
			queueOpen = open;
		},
		async vrOverride(change) {
			vrOverride(change);
		},
		async pitchSchedule() {
			return schedule();
		},
		async saveJuries(next, reason) {
			if (published) throw new TicketsError('published');
			if (juryProblems(next).length) throw new TicketsError('jury-problems');
			record({ action: 'save_juries', targetType: 'pitch_jury', targetId: '*', reason });
			juries = next.map((j) => ({ ...j, challenges: [...j.challenges] }));
		},
		async generatePitch({ startAt, minutesPerTeam: minutes, seed: given, draft: seen }) {
			if (published) throw new TicketsError('published');
			if (seen !== undefined && seen !== draft) throw new TicketsError('changed');
			minutesPerTeam = minutes;
			drawSeed = given ?? Math.floor(Math.random() * 4294967296);
			const result = generateSchedule({
				teams,
				juries,
				startAt,
				minutesPerTeam,
				intn: fixedIntn ?? seededIntN(drawSeed),
				sides: rounds ? sides : []
			});
			pitchSlots = result.slots;
			excluded = result.excluded;
			draft++;
			record({
				action: 'generate',
				targetType: 'pitch_slot',
				targetId: '*',
				reason: `order drawn (seed ${drawSeed})`
			});
			return schedule();
		},
		async publishPitch(seen) {
			if (!pitchSlots.length) throw new TicketsError('empty');
			if (seen !== undefined && seen !== draft) throw new TicketsError('changed');
			record({
				action: 'publish',
				targetType: 'pitch_slot',
				targetId: '*',
				reason: 'horari publicat'
			});
			published = true;
		},
		async rebalancePitch(next, reason) {
			if (!published) throw new TicketsError('not-published');
			const result = rebalance({
				slots: pitchSlots,
				juries: next,
				teamChallenge: new Map(teams.map((t) => [t.id, t.challenge])),
				startAt: iso(pitchStart),
				minutesPerTeam
			});
			if (!result.ok) throw new TicketsError(result.reason);
			record({ action: 'rebalance', targetType: 'pitch_jury', targetId: '*', reason });
			juries = next.map((j) => ({ ...j, challenges: [...j.challenges] }));
			pitchSlots = result.slots;
			return { moved: result.moved };
		},
		async scanPitch(token, jury) {
			return scanPitch(token, jury);
		},
		async addTurn({ team, jury, kind, reason, force }) {
			if (!rounds) throw new TicketsError('rounds-off');
			if (!published) throw new TicketsError('not-published');
			if (!juries.some((j) => j.number === jury)) throw new TicketsError('no-jury');
			if (!teamById(team)) throw new TicketsError('not-found');
			const queue = queueOf(jury);
			if (queue.some((s) => s.team === team)) throw new TicketsError('already-in-queue');
			const at = now();
			const planned = nextExtraAt(queue, at, minutesPerTeam, PITCH_TRAVEL_MINUTES);
			const times = [
				...turnTimes(pitchSlots, extraSlots, team, at, minutesPerTeam),
				{ jury, at: planned, pending: true }
			];
			if (!force && turnsClash(times, minutesPerTeam, PITCH_TRAVEL_MINUTES)) {
				throw new TicketsError('clash');
			}
			record({ action: `turn_${kind}`, targetType: 'pitch_slot', targetId: team, reason });
			extraSlots.push({
				kind,
				team,
				jury,
				position: extraSlots.filter((e) => e.jury === jury).length + 1,
				scheduledAt: planned.toISOString(),
				status: 'pending',
				manual: 'auto',
				startedAt: null,
				confirmed: false
			});
		},
		async saveSides(next, reason) {
			if (!rounds) throw new TicketsError('rounds-off');
			const ids = next.map((s) => s.id.trim());
			if (ids.some((id) => !/^[a-z0-9_-]{1,32}$/.test(id)) || new Set(ids).size !== ids.length) {
				throw new TicketsError('bad-sides');
			}
			if (next.some((s) => !s.name.trim() || !Number.isInteger(s.jury) || s.jury < 1)) {
				throw new TicketsError('bad-sides');
			}
			record({ action: 'save_sides', targetType: 'pitch_jury', targetId: '*', reason });
			sides = next.map((s) => ({ id: s.id.trim(), name: s.name.trim(), jury: s.jury }));
		},
		async pitchOverride(change) {
			pitchOverride(change);
		},
		async setPitchAuto(on, reason) {
			record({
				action: on ? 'auto_advance_on' : 'auto_advance_off',
				targetType: 'pitch_slot',
				targetId: '*',
				reason
			});
			autoAdvance = on;
		},
		async setChallengePick(manual, reason) {
			record({ action: `challenge_${manual}`, targetType: 'pitch_slot', targetId: '*', reason });
			challengeManual = manual;
		},
		async setRegistration(manual, reason) {
			record({ action: `registration_${manual}`, targetType: 'pitch_slot', targetId: '*', reason });
			registrationManual = manual;
		},
		async audit() {
			return [...log].reverse();
		},
		async vrScoreBoard() {
			return scoreBoard();
		},
		async vrScoreChange(change) {
			scoreChange(change);
		}
	};

	return {
		source,
		admin,
		/** Rehearsal only: hides the schedule again, so drawing a draft can be tried. */
		unpublish() {
			published = false;
		},
		/**
		 * Staff change a team's challenge on the team record (on the server, the
		 * PocketBase dashboard): its turn follows it, as on every save of a team.
		 */
		setTeamChallenge,
		/**
		 * The VR door, for the missions mock: what the gate says about this
		 * person's ticket, and the ticket marked used once the visit records.
		 * The server does the same inside its scan (phase T7).
		 */
		vrGate(uid: string) {
			const ticket = ticketOf(uid) ?? null;
			return vrGate(ticket, ticket ? (slotById(ticket.slot) ?? null) : null, now());
		},
		checkInVr(uid: string) {
			const ticket = ticketOf(uid);
			if (ticket) ticket.status = 'checked_in';
		}
	};
}
