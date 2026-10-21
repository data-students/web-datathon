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
	PitchSchedule,
	PitchScanResult,
	PitchView,
	TicketsAdminSource,
	TicketsSource,
	VrOverride,
	VrRequestResult,
	VrView
} from './contract';
import {
	PITCH_MINUTES_PER_TEAM,
	PITCH_ON_TIME_TOLERANCE_MINUTES,
	ahead,
	decidePitchScan,
	estimatedAt,
	generateSchedule,
	juryProblems,
	rebalance,
	onTime,
	type Exclusion,
	type IntN,
	type PitchJury,
	type PitchSlot,
	type PitchTeam
} from './pitch';
import {
	VR_SEATS,
	assignSeat,
	canRequest,
	effectiveStatus,
	generateSlots,
	holdsSeat,
	scanWindow,
	shiftSlots,
	vrGate,
	type VrSlot,
	type VrTicket
} from './vr';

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
}

export function createTicketsMock(options: MockOptions = {}) {
	const now = options.now ?? (() => new Date());
	const intn: IntN = options.intn ?? ((n) => Math.floor(Math.random() * n));
	const vrMissionStatus = options.vrMissionStatus ?? (() => 'open');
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
			members: [
				{ uid: MOCK_ME, checkedIn: true },
				{ uid: 'mock-anna', checkedIn: true },
				{ uid: 'mock-biel', checkedIn: false }
			]
		}
	];
	const invented: [id: string, name: string, challenge: string, checkedIn: boolean][] = [
		['t-ona', 'Ona', 'c1', true],
		['t-pau', 'Pau', 'c1', true],
		['t-mar', 'Mar', 'c1', true],
		['t-riu', 'Riu', 'c2', true],
		['t-sol', 'Sol', 'c3', true],
		['t-nit', 'Nit', 'c2', true],
		['t-buit', 'Buit', 'c3', false],
		['t-sense', 'Sense challenge', '', true]
	];
	for (const [id, name, challenge, checkedIn] of invented) {
		teamNames.set(id, name);
		const members = [`${id}-1`, `${id}-2`].map((uid, n) => {
			names.set(uid, `${name} ${n + 1}`);
			return { uid, checkedIn };
		});
		teams.push({ id, challenge, members });
	}
	const teamOf = (uid: string) => teams.find((t) => t.members.some((m) => m.uid === uid));
	const teamById = (id: string) => teams.find((t) => t.id === id);

	/* ------------------------------ audit ----------------------------- */

	const log: AuditEntry[] = [];
	function record(entry: Omit<AuditEntry, 'at' | 'actor'> & { actor?: string }) {
		const reason = entry.reason.trim();
		if (!reason) throw new TicketsError('reason-required');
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
		if (type === 'vr_ticket') return nameOf(id);
		if (type === 'pitch_slot' || type === 'pitch_presenter') return teamNames.get(id);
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

	function firstFreeSeat(slot: VrSlot): number | null {
		const taken = new Set(
			tickets.filter((t) => t.slot === slot.id && holdsSeat(t.status)).map((t) => t.seat)
		);
		for (let seat = 1; seat <= Math.min(slot.capacity, VR_SEATS); seat++) {
			if (!taken.has(seat)) return seat;
		}
		return null;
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
		if (change.action === 'reassign') {
			const target = slotById(change.slot);
			if (!target) throw new TicketsError('not-found');
			const seat = firstFreeSeat(target);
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
	const pitchStart = Math.floor(opened / MINUTE) * MINUTE - 20 * MINUTE;
	const deadline = opened + 60 * MINUTE;
	const picks = new Map<string, string>();
	let excluded: Exclusion[] = [];
	let published = true;

	const seedSlot = (
		team: string,
		jury: number,
		position: number,
		startedLate?: number
	): PitchSlot => ({
		team,
		jury,
		position,
		scheduledAt: iso(pitchStart + (position - 1) * minutesPerTeam * MINUTE),
		presenter: teamById(team)!.members.find((m) => m.checkedIn)!.uid,
		status: startedLate === undefined ? 'pending' : 'done',
		manual: 'auto',
		startedAt:
			startedLate === undefined
				? null
				: iso(pitchStart + ((position - 1) * minutesPerTeam + startedLate) * MINUTE)
	});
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

	function pitchView(): PitchView {
		const at = now();
		const team = teamOf(MOCK_ME);
		const members = (team?.members ?? []).map((m) => ({ uid: m.uid, name: nameOf(m.uid) }));
		const slot = team && published ? slotOfTeam(team.id) : undefined;
		const chosen = team ? (picks.get(team.id) ?? slot?.presenter ?? null) : null;

		let turn: PitchView['turn'] = null;
		if (team && slot) {
			const jury = juries.find((j) => j.number === slot.jury);
			const estimate = estimatedAt(pitchSlots, team.id, at, minutesPerTeam);
			const active =
				decidePitchScan({
					published,
					slots: pitchSlots,
					team: team.id,
					members: membersOf(team.id),
					uid: slot.presenter,
					jury: slot.jury
				}) === 'recorded';
			turn = {
				jury: slot.jury,
				juryLabel: jury?.label ?? '',
				room: jury?.room ?? '',
				position: slot.position,
				ahead: ahead(pitchSlots, team.id),
				scheduledAt: slot.scheduledAt,
				estimatedAt: estimate?.toISOString() ?? null,
				onTime: onTime(slot, estimate, PITCH_ON_TIME_TOLERANCE_MINUTES),
				status: slot.status,
				active,
				presenter: {
					uid: slot.presenter,
					name: nameOf(slot.presenter),
					isMe: slot.presenter === MOCK_ME
				}
			};
		}
		return {
			published,
			turn,
			presenterChoice: team
				? { deadline: iso(deadline), canChange: at.getTime() < deadline, members, chosen }
				: null,
			serverNow: at.toISOString()
		};
	}

	function choosePresenter(uid: string): PitchView {
		const team = teamOf(MOCK_ME);
		if (!team) throw new TicketsError('no-team');
		if (now().getTime() >= deadline) throw new TicketsError('deadline-passed');
		if (!team.members.some((m) => m.uid === uid)) throw new TicketsError('not-a-member');
		record({
			action: 'choose_presenter',
			targetType: 'pitch_presenter',
			targetId: team.id,
			reason: `tria ${nameOf(uid)}`,
			actor: nameOf(MOCK_ME)
		});
		picks.set(team.id, uid);
		const slot = slotOfTeam(team.id);
		if (slot && slot.status === 'pending') slot.presenter = uid;
		return pitchView();
	}

	function schedule(): PitchSchedule {
		const at = now();
		return {
			published,
			juries: juries.map((j) => ({ ...j, challenges: [...j.challenges] })),
			challenges: [...challenges].map(([id, name]) => ({
				id,
				name,
				teams: teams.filter((t) => t.challenge === id).length
			})),
			minutesPerTeam,
			rows: [...pitchSlots]
				.sort((a, b) => a.jury - b.jury || a.position - b.position)
				.map((s) => {
					const team = teamById(s.team);
					return {
						team: s.team,
						teamName: teamNames.get(s.team) ?? s.team,
						challenge: challenges.get(team?.challenge ?? '') ?? '',
						jury: s.jury,
						position: s.position,
						scheduledAt: s.scheduledAt,
						estimatedAt: estimatedAt(pitchSlots, s.team, at, minutesPerTeam)?.toISOString() ?? null,
						presenter: { uid: s.presenter, name: nameOf(s.presenter) },
						members: membersOf(s.team).map((uid) => ({ uid, name: nameOf(uid) })),
						status: s.status,
						manual: s.manual,
						startedAt: s.startedAt
					};
				}),
			excluded: excluded.map((e) => ({ ...e, teamName: teamNames.get(e.team) ?? e.team }))
		};
	}

	function scanPitch(token: string, jury: number): PitchScanResult {
		const uid = readUid(token);
		if (!uid) return { outcome: 'invalid', who: '', teamName: '' };
		const team = teamOf(uid);
		const outcome = decidePitchScan({
			published,
			slots: pitchSlots,
			team: team?.id ?? null,
			members: team ? membersOf(team.id) : [],
			uid,
			jury
		});
		const slot = team && slotOfTeam(team.id);
		if (outcome === 'recorded' && slot) {
			slot.status = 'done';
			slot.startedAt = now().toISOString();
		}
		return {
			outcome,
			who: nameOf(uid),
			teamName: team ? (teamNames.get(team.id) ?? team.id) : '',
			jury: outcome === 'wrong-jury' ? slot?.jury : undefined,
			ahead: outcome === 'not-yet' && team ? ahead(pitchSlots, team.id) : undefined,
			presenter: outcome === 'not-presenter' && slot ? nameOf(slot.presenter) : undefined
		};
	}

	function pitchOverride(change: PitchOverride) {
		const slot = slotOfTeam(change.team);
		if (!slot) throw new TicketsError('not-found');
		if (change.action === 'change_presenter' && !membersOf(change.team).includes(change.uid)) {
			throw new TicketsError('not-a-member');
		}
		record({
			action: change.action,
			targetType: 'pitch_slot',
			targetId: change.team,
			reason: change.reason
		});
		switch (change.action) {
			case 'mark_done':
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
				moveTeam(slot.team, slot.jury, Infinity);
				break;
			case 'move':
				moveTeam(slot.team, change.jury, change.position);
				break;
			case 'change_presenter':
				slot.presenter = change.uid;
				break;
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
		async pitch() {
			return pitchView();
		},
		async choosePresenter(uid) {
			return choosePresenter(uid);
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
		async generatePitch({ startAt, minutesPerTeam: minutes }) {
			if (published) throw new TicketsError('published');
			minutesPerTeam = minutes;
			const draft = generateSchedule({
				teams,
				juries,
				presenters: picks,
				startAt,
				minutesPerTeam,
				intn
			});
			pitchSlots = draft.slots;
			excluded = draft.excluded;
			return schedule();
		},
		async publishPitch() {
			if (!pitchSlots.length) throw new TicketsError('empty');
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
		async pitchOverride(change) {
			pitchOverride(change);
		},
		async audit() {
			return [...log].reverse();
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
