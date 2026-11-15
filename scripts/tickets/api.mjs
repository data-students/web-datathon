// Tickets API checks against a throwaway PocketBase seeded by seed.py.
// Run through test-local.sh, which builds and tears the server down.
const PB = process.env.PB_URL ?? "http://127.0.0.1:8090";
let pass = 0;
let fail = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `  -> ${detail}`}`);
  ok ? pass++ : fail++;
};
const call = async (method, path, body, token) => {
  const r = await fetch(`${PB}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const j = (x) => JSON.stringify(x);

const su = (
  await call("POST", "/api/collections/_superusers/auth-with-password", {
    identity: "su@datathon.test",
    password: "superprueba123",
  })
).json.token;
const impersonate = async (collection, id) =>
  (
    await call(
      "POST",
      `/api/collections/${collection}/impersonate/${id}`,
      { duration: 3600 },
      su,
    )
  ).json.token;
const staff = await impersonate("admins", "staffadmin00001");
const uid = (i) => `user${String(i).padStart(11, "0")}`;
const tokens = await Promise.all(
  Array.from({ length: 220 }, (_, i) => impersonate("users", uid(i))),
);
const locked = await impersonate("users", "userlocked00000");
const qr = async (token) =>
  (await call("GET", "/api/attendance/qr-token", undefined, token)).json.token;
const iso = (ms) => new Date(ms).toISOString();

/* ---------------- VR ---------------- */
let r = await call("GET", "/api/tickets/vr/me", undefined, tokens[0]);
check(
  "vr/me: no ticket, queue open",
  r.status === 200 && r.json.ticket === null && r.json.queueOpen === true,
  j(r),
);
check(
  "vr/me: staff cannot use participant route",
  (await call("GET", "/api/tickets/vr/me", undefined, staff)).status >= 400,
);
check(
  "vr/slots: participant cannot use staff route",
  (await call("GET", "/api/tickets/vr/slots", undefined, tokens[0])).status >=
    400,
);

r = await call("POST", "/api/tickets/vr/request", {}, tokens[0]);
check("request with no slots -> full", r.json?.outcome === "full", j(r));

const q = 15 * 60_000;
const start = Math.ceil((Date.now() + 20 * 60_000) / q) * q;
r = await call(
  "POST",
  "/api/tickets/vr/slots/generate",
  { start: iso(start), end: iso(start + 4 * q), minutes: 15, capacity: 16 },
  staff,
);
check("generate 4 slots", r.json?.slots === 4, j(r));

r = await call("POST", "/api/tickets/vr/request", {}, locked);
check("VR already done -> locked", r.json?.outcome === "locked", j(r));

// 200 people at once, every fifth tapping twice.
const asks = [];
for (let i = 1; i <= 200; i++) {
  asks.push(call("POST", "/api/tickets/vr/request", {}, tokens[i]));
  if (i % 5 === 0)
    asks.push(call("POST", "/api/tickets/vr/request", {}, tokens[i]));
}
const answers = await Promise.all(asks);
const outcomes = {};
for (const a of answers) {
  const k = a.status === 200 ? a.json.outcome : `http ${a.status}`;
  outcomes[k] = (outcomes[k] ?? 0) + 1;
}
console.log("     concurrent outcomes:", j(outcomes));
const slots = (await call("GET", "/api/tickets/vr/slots", undefined, staff))
  .json;
const all = slots.flatMap((s) =>
  s.tickets.map((t) => ({ ...t, slot: s.slot.id })),
);
check("64 seats filled, no more", all.length === 64, all.length);
check(
  "never more than 16 per slot",
  slots.every((s) => s.tickets.length <= 16),
  slots.map((s) => s.tickets.length),
);
check(
  "no seat twice in a slot",
  slots.every(
    (s) => new Set(s.tickets.map((t) => t.seat)).size === s.tickets.length,
  ),
);
check(
  "nobody holds two tickets",
  new Set(all.map((t) => t.uid)).size === all.length,
);
check(
  "assigned outcomes match tickets",
  (outcomes.assigned ?? 0) === 64,
  j(outcomes),
);
check(
  "the rest got full / existing / too-fast, no errors",
  !Object.keys(outcomes).some((k) => k.startsWith("http 5")),
  j(outcomes),
);

const holder = all[0].uid;
const holderIndex = Number(holder.slice(4));
const holderToken = tokens[holderIndex];
// seed.py gives attendance to teams 0-10's members (users 0-32), never to
// team 11's (33-35) or anyone outside a team (36-219) — and since the door
// now always implies the "checkin" mission too, which of those the VR load
// test happens to assign seat 0 to changes the mission count by one, below.
const holderHasAttendance = holderIndex <= 32;
r = await call("POST", "/api/tickets/vr/request", {}, holderToken);
check(
  "asking again returns the same ticket",
  r.json?.outcome === "existing" && r.json.view.ticket.seat === all[0].seat,
  j(r),
);
r = await call("GET", "/api/tickets/vr/me", undefined, holderToken);
check(
  "vr/me shows the ticket with its window",
  r.json.ticket &&
    r.json.ticket.window.from &&
    r.json.ticket.status === "booked",
  j(r),
);

// Direct collection access: a participant sees only their own ticket and cannot write.
r = await call(
  "GET",
  "/api/collections/vr_tickets/records?perPage=500",
  undefined,
  holderToken,
);
check(
  "participant lists only own ticket",
  r.json?.items?.length === 1 && r.json.items[0].uid === holder,
  j(r.json?.items?.length),
);
r = await call(
  "POST",
  "/api/collections/vr_tickets/records",
  { uid: holder, slot: all[0].slot, seat: 1, status: "booked" },
  holderToken,
);
check("participant cannot create tickets directly", r.status >= 400, r.status);
r = await call(
  "GET",
  "/api/collections/pitch_slots/records",
  undefined,
  holderToken,
);
check(
  "participant cannot list pitch_slots",
  r.status >= 400 || r.json?.items?.length === 0,
  j(r),
);

// Queue closed, reasons, the door.
r = await call(
  "POST",
  "/api/tickets/vr/queue",
  { open: false, reason: " " },
  staff,
);
check(
  "closing without a reason works (the reason is optional)",
  r.json?.open === false,
  j(r),
);
let blank = (await call("GET", "/api/tickets/audit", undefined, staff)).json[0];
check(
  "and it is logged all the same: who, when and what, with an empty reason",
  blank.reason === "" && blank.actor && blank.at && blank.action,
  j(blank),
);
r = await call(
  "POST",
  "/api/tickets/vr/queue",
  { open: false, reason: "Totes plenes" },
  staff,
);
check("close queue", r.json?.open === false, j(r));
const late = tokens[219];
check(
  "closed queue -> closed",
  (await call("POST", "/api/tickets/vr/request", {}, late)).json?.outcome ===
    "closed",
);

await call(
  "POST",
  "/api/collections/mission_settings/records",
  { mission: "vr", active_override: "active" },
  staff,
);
const scanVr = async (token, mode = "visit") =>
  (
    await call(
      "POST",
      `/api/missions/scan/${encodeURIComponent(await qr(token))}`,
      { mission: "vr", mode },
      staff,
    )
  ).json;
r = await scanVr(holderToken);
check("VR door before the slot -> too-early", r.outcome === "too-early", j(r));
r = await scanVr(late);
check("VR door with no ticket -> no-ticket", r.outcome === "no-ticket", j(r));
r = await call(
  "POST",
  "/api/tickets/vr/override",
  { action: "force_on", uid: holder, reason: "Ha vingut abans" },
  staff,
);
check("force_on with reason", r.json?.ok === true, j(r));
r = await scanVr(holderToken);
check("VR door after force_on -> recorded", r.outcome === "recorded", j(r));
r = await call("GET", "/api/tickets/vr/me", undefined, holderToken);
check(
  "ticket now checked in",
  r.json.ticket.status === "checked_in",
  j(r.json.ticket),
);
const scanStand = async (token) =>
  (
    await call(
      "POST",
      `/api/missions/scan/${encodeURIComponent(await qr(token))}`,
      { mission: "prize", mode: "prize" },
      staff,
    )
  ).json;
r = await scanStand(holderToken);
check(
  "prize stand shut until the ceremony -> closed",
  r.outcome === "closed" && r.done === (holderHasAttendance ? 3 : 2),
  j(r),
);
await call(
  "POST",
  "/api/collections/mission_settings/records",
  { mission: "prize", active_override: "active" },
  staff,
);
r = await scanStand(holderToken);
check(
  "stand open, not enough missions yet -> not-earned, no gate",
  r.outcome === "not-earned" && r.tier === "",
  j(r),
);
for (const mission of ["checkin", "github"]) {
  await call(
    "POST",
    "/api/collections/mission_settings/records",
    { mission, active_override: "active" },
    staff,
  );
  await call(
    "POST",
    `/api/missions/scan/${encodeURIComponent(await qr(holderToken))}`,
    { mission, mode: "visit" },
    staff,
  );
}
r = await scanStand(holderToken);
check(
  "4 missions -> claimed as Data Explorer",
  r.outcome === "claimed" && r.tier === "explorer" && r.done === 4,
  j(r),
);
r = await scanStand(holderToken);
check(
  "a second prize -> already-claimed, for the level given",
  r.outcome === "already-claimed" && r.tier === "explorer",
  j(r),
);

r = await call(
  "POST",
  "/api/tickets/vr/slots/generate",
  { start: iso(start), end: iso(start + q), minutes: 15, capacity: 16 },
  staff,
);
check(
  "redraw with tickets -> tickets-exist",
  r.status === 409 && r.json.code === "tickets-exist",
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/vr/override",
  { action: "reassign", uid: all[20].uid, slot: slots[3].slot.id, reason: "x" },
  staff,
);
check(
  "reassign into a full slot -> slot-full",
  r.status === 409 && r.json.code === "slot-full",
  j(r),
);
await call(
  "POST",
  "/api/tickets/vr/override",
  { action: "cancel", uid: all[60].uid, reason: "No pot venir" },
  staff,
);
r = await call(
  "POST",
  "/api/tickets/vr/override",
  {
    action: "reassign",
    uid: all[20].uid,
    slot: slots[3].slot.id,
    reason: "Canvi de franja",
  },
  staff,
);
check("reassign into the freed seat", r.json?.ok === true, j(r));
// Two staff on the same ticket: each sends what their screen showed (P4).
{
  const listed = (await call("GET", "/api/tickets/vr/slots", undefined, staff))
    .json;
  const where = listed.find((s) =>
    s.tickets.some((t) => t.uid === all[30].uid),
  );
  const t = where.tickets.find((x) => x.uid === all[30].uid);
  const expect = { slot: where.slot.id, status: t.status, manual: t.manual };
  r = await call(
    "POST",
    "/api/tickets/vr/override",
    { action: "force_off", uid: all[30].uid, reason: "Primer staff", expect },
    staff,
  );
  check(
    "first staff change with what it saw -> applied",
    r.json?.ok === true,
    j(r),
  );
  r = await call(
    "POST",
    "/api/tickets/vr/override",
    { action: "force_on", uid: all[30].uid, reason: "Segon staff", expect },
    staff,
  );
  check(
    "second staff change on what changed -> changed",
    r.status === 409 && r.json?.code === "changed",
    j(r),
  );
  r = await call(
    "POST",
    "/api/tickets/vr/override",
    {
      action: "auto",
      uid: all[30].uid,
      reason: "Torna-ho a auto",
      expect: { ...expect, manual: "off" },
    },
    staff,
  );
  check("again with what is there now -> applied", r.json?.ok === true, j(r));
  r = await call(
    "POST",
    "/api/tickets/vr/override",
    {
      action: "slot_off",
      slot: where.slot.id,
      reason: "Gafes",
      expect: { manual: "on" },
    },
    staff,
  );
  check(
    "slot switch on a stale view -> changed",
    r.status === 409 && r.json?.code === "changed",
    j(r),
  );
}
r = await call(
  "POST",
  "/api/tickets/vr/override",
  {
    action: "shift_slots",
    from: slots[1].slot.startsAt,
    minutes: 10,
    reason: "Retard",
  },
  staff,
);
const shifted = (await call("GET", "/api/tickets/vr/slots", undefined, staff))
  .json;
check(
  "shift moves the chosen slot and later ones only",
  shifted[0].slot.startsAt === slots[0].slot.startsAt &&
    Date.parse(shifted[1].slot.startsAt) -
      Date.parse(slots[1].slot.startsAt) ===
      600_000 &&
    Date.parse(shifted[3].slot.startsAt) -
      Date.parse(slots[3].slot.startsAt) ===
      600_000,
  j(shifted.map((s) => s.slot.startsAt)),
);

/* ---------------- Presentations ---------------- */
const member = (t, k) => uid(3 * t + k);
const teamToken = (t, k = 0) => tokens[3 * t + k];
r = await call("GET", "/api/tickets/pitch/me", undefined, teamToken(0));
check(
  "pitch/me before anything: unpublished, no turn",
  r.json.published === false && r.json.turn === null,
  j(r),
);
check(
  "no presenter to pick any more",
  (
    await call(
      "POST",
      "/api/tickets/pitch/presenter",
      { uid: member(0, 1) },
      teamToken(0),
    )
  ).status === 404,
);

// Saturday morning: the challenge (P1). Today is before the close, so it is open.
check(
  "pitch/me shows the team challenge, open",
  r.json.challenge?.open === true &&
    r.json.challenge.current === "chal00000000001" &&
    r.json.challenge.options.length === 3,
  j(r.json.challenge),
);
await new Promise((ok) => setTimeout(ok, 2100)); // the per-person cooldown since its VR turn
r = await call(
  "POST",
  "/api/tickets/pitch/challenge",
  { challenge: "chal00000000002" },
  teamToken(0, 1),
);
check(
  "a team can change its mind while open",
  r.json?.challenge?.current === "chal00000000002",
  j(r),
);
r = await call(
  "PATCH",
  "/api/collections/teams/records/team00000000000",
  { challenge: "chal00000000003" },
  teamToken(0),
);
check(
  "the leader changes it directly on the team record too, while open",
  r.status === 200,
  j(r),
);
// A team with none (staff cleared it) picks, any member.
await call(
  "PATCH",
  "/api/collections/teams/records/team00000000000",
  { challenge: "" },
  su,
);
await new Promise((ok) => setTimeout(ok, 2100)); // the per-person cooldown
r = await call(
  "POST",
  "/api/tickets/pitch/challenge",
  { challenge: "chal00000000002" },
  teamToken(0, 1),
);
check(
  "a member who is not the leader chooses it",
  r.json?.challenge?.current === "chal00000000002",
  j(r),
);
await new Promise((ok) => setTimeout(ok, 2100));
r = await call(
  "POST",
  "/api/tickets/pitch/challenge",
  { challenge: "chal00000000003" },
  teamToken(0, 1),
);
check(
  "and can change it again",
  r.json?.challenge?.current === "chal00000000003",
  j(r),
);
await new Promise((ok) => setTimeout(ok, 2100));
r = await call(
  "POST",
  "/api/tickets/pitch/challenge",
  { challenge: "nope" },
  teamToken(0, 1),
);
check("an unknown challenge -> not-found", r.json?.code === "not-found", j(r));
check(
  "a switch without reason works",
  (
    await call(
      "POST",
      "/api/tickets/pitch/challenge/switch",
      { manual: "off", reason: "" },
      staff,
    )
  ).json?.ok === true,
);
r = await call(
  "POST",
  "/api/tickets/pitch/challenge/switch",
  { manual: "off", reason: "Tancat abans" },
  staff,
);
check("staff close the choice early", r.json?.ok === true, j(r));
await new Promise((ok) => setTimeout(ok, 2100));
r = await call(
  "POST",
  "/api/tickets/pitch/challenge",
  { challenge: "chal00000000001" },
  teamToken(0, 1),
);
check(
  "closed: a member is refused -> challenge-closed",
  r.json?.code === "challenge-closed",
  j(r),
);
r = await call(
  "PATCH",
  "/api/collections/teams/records/team00000000000",
  { challenge: "chal00000000001" },
  teamToken(0),
);
check("closed: the leader is refused too", r.status === 403, j(r));
r = await call(
  "PATCH",
  "/api/collections/teams/records/team00000000000",
  { challenge: "chal00000000001" },
  su,
);
check("closed: staff (dashboard) still change it", r.status === 200, j(r));
r = await call(
  "POST",
  "/api/tickets/pitch/challenge/switch",
  { manual: "auto", reason: "Torna al rellotge" },
  staff,
);
check(
  "back to the clock",
  (await call("GET", "/api/tickets/pitch/schedule", undefined, staff)).json
    .challengePick?.open === true,
);

// Sunday until 12:00: signing up to present (P2). Today is before it opens.
// TEMP (not committed): running this suite for real on the event's own
// Sunday means the real clock is already inside the window; force it closed
// for this one check, the same lever staff have.
await call("POST", "/api/tickets/pitch/registration/switch", { manual: "off", reason: "temp test workaround" }, staff);
const wait = () => new Promise((ok) => setTimeout(ok, 2100)); // the per-person cooldown
r = await call("GET", "/api/tickets/pitch/me", undefined, teamToken(0, 2));
check(
  "pitch/me shows sign-up, not open yet, not signed up",
  r.json.registration?.open === false &&
    r.json.registration.registered === false,
  j(r.json.registration),
);
await wait();
r = await call(
  "POST",
  "/api/tickets/pitch/registration",
  { register: true },
  teamToken(0, 2),
);
check(
  "signing up before it opens -> registration-closed",
  r.json?.code === "registration-closed",
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/pitch/registration/switch",
  { manual: "on", reason: "Assaig" },
  staff,
);
check("staff open the sign-up", r.json?.ok === true, j(r));
await wait();
r = await call(
  "POST",
  "/api/tickets/pitch/registration",
  { register: true },
  teamToken(0, 2),
);
check(
  "any member signs the team up, and the card names who",
  r.json?.registration?.registered === true &&
    r.json.registration.by === "u002@datathon.test",
  j(r.json?.registration),
);
await wait();
r = await call(
  "POST",
  "/api/tickets/pitch/registration",
  { register: true, challenge: "chal00000000002" },
  teamToken(0, 1),
);
check(
  "the ticket cannot change the challenge -> challenge-locked",
  r.json?.code === "challenge-locked",
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/pitch/registration",
  { register: true },
  teamToken(0, 0),
);
check(
  "another member signing up again changes nothing",
  r.json?.registration?.registered === true,
  j(r.json?.registration),
);
await wait();
r = await call(
  "POST",
  "/api/tickets/pitch/registration",
  { register: false },
  teamToken(0, 2),
);
check(
  "withdraw",
  r.json?.registration?.registered === false,
  j(r.json?.registration),
);
// Every team at once, from a member each: one row per team, whoever races.
const signups = await Promise.all(
  Array.from({ length: 12 }, (_, t) =>
    call(
      "POST",
      "/api/tickets/pitch/registration",
      { register: true },
      teamToken(t, 1),
    ),
  ),
);
check(
  "twelve teams sign up at once",
  signups.every((x) => x.json?.registration?.registered === true),
  j(signups.map((x) => x.status)),
);
r = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff)).json;
check(
  "staff see how many signed up",
  r.registration?.registered === 12 && r.registration.open === true,
  j(r.registration),
);
await call(
  "POST",
  "/api/tickets/pitch/registration/switch",
  { manual: "off", reason: "Tancat" },
  staff,
);
await wait();
r = await call(
  "POST",
  "/api/tickets/pitch/registration",
  { register: false },
  teamToken(1, 2),
);
check(
  "closed: withdrawing is refused -> registration-closed",
  r.json?.code === "registration-closed",
  j(r),
);

const juries = [
  { number: 1, label: "Jurat 1", room: "A1", challenges: ["chal00000000001"] },
  {
    number: 2,
    label: "Jurat 2",
    room: "A2",
    challenges: ["chal00000000002", "chal00000000003"],
  },
];
check(
  "juries without reason are saved",
  (
    await call(
      "POST",
      "/api/tickets/pitch/juries",
      { juries, reason: "" },
      staff,
    )
  ).json?.ok === true,
);
r = await call(
  "POST",
  "/api/tickets/pitch/juries",
  {
    juries: [juries[0], { ...juries[1], challenges: ["chal00000000001"] }],
    reason: "x",
  },
  staff,
);
check(
  "challenge in two juries -> jury-problems",
  r.json?.code === "jury-problems",
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/pitch/juries",
  { juries, reason: "Dos jurats" },
  staff,
);
check("save juries", r.json?.ok === true, j(r));

r = await call(
  "POST",
  "/api/tickets/pitch/generate",
  { startAt: iso(Date.now() - 5 * 60_000), minutesPerTeam: 8 },
  staff,
);
check(
  "draw: 11 teams placed, the one with nobody checked in left out",
  r.json?.rows?.length === 11 &&
    r.json.excluded?.[0]?.reason === "no-checked-in",
  j({ rows: r.json?.rows?.length, ex: r.json?.excluded }),
);
// The draft : every draw is numbered, a seed replays
// it, and a screen still showing an older draft is refused.
const d1 = r.json.draft;
const order = (x) =>
  x.json?.rows
    ?.map((row) => `${row.jury}/${row.position}/${row.team}`)
    .join(",");
const seeded = await call(
  "POST",
  "/api/tickets/pitch/generate",
  {
    startAt: iso(Date.now() - 5 * 60_000),
    minutesPerTeam: 8,
    seed: 4242,
    draft: d1,
  },
  staff,
);
check(
  "a redraw is the next draft, and the log keeps its seed",
  seeded.json?.draft === d1 + 1 && seeded.json.seed === 4242,
  j({ draft: seeded.json?.draft, seed: seeded.json?.seed }),
);
r = await call(
  "POST",
  "/api/tickets/pitch/generate",
  {
    startAt: iso(Date.now() - 5 * 60_000),
    minutesPerTeam: 8,
    seed: 4242,
    draft: d1 + 1,
  },
  staff,
);
check(
  "the same seed draws the same order",
  order(r) === order(seeded) && r.json.draft === d1 + 2,
  j({ a: order(seeded), b: order(r) }),
);
const stale = await Promise.all([
  call(
    "POST",
    "/api/tickets/pitch/generate",
    { startAt: iso(Date.now()), minutesPerTeam: 8, draft: d1 },
    staff,
  ),
  call("POST", "/api/tickets/pitch/publish", { draft: d1 }, staff),
  call(
    "POST",
    "/api/tickets/pitch/override",
    {
      action: "move",
      team: r.json.rows[0].team,
      jury: 1,
      position: 2,
      reason: "x",
      draft: d1,
    },
    staff,
  ),
]);
check(
  "an older draft: redraw, publish and move are refused -> changed",
  stale.every((x) => x.json?.code === "changed"),
  j(stale.map((x) => x.json)),
);
check(
  "the refused ones changed nothing",
  order(await call("GET", "/api/tickets/pitch/schedule", undefined, staff)) ===
    order(r),
);
const rows0 = r.json.rows;
check(
  "the schedule says automatic advance is off",
  r.json.autoAdvance === false &&
    r.json.alertMinutes === 2 &&
    r.json.autoMinutes === 4,
  j(r.json.autoAdvance),
);
check(
  "challenge A all in jury 1",
  rows0.filter((x) => x.challenge === "Challenge A").every((x) => x.jury === 1),
);

r = await call("GET", "/api/tickets/pitch/me", undefined, teamToken(0));
check(
  "not published: no turn shown yet",
  r.json.published === false && r.json.turn === null,
);
r = await call("POST", "/api/tickets/pitch/publish", {}, staff);
check("publish", r.json?.ok === true, j(r));
r = await call(
  "POST",
  "/api/tickets/pitch/generate",
  { startAt: iso(Date.now()), minutesPerTeam: 8 },
  staff,
);
check("draw after publishing -> published", r.json?.code === "published", j(r));

const jury1 = rows0
  .filter((x) => x.jury === 1)
  .sort((a, b) => a.position - b.position);
const firstTeam = Number(jury1[0].team.slice(4));
const secondTeam = Number(jury1[1].team.slice(4));
const thirdTeam = Number(jury1[2].team.slice(4));
r = await call(
  "GET",
  "/api/tickets/pitch/me",
  undefined,
  teamToken(secondTeam),
);
check(
  "pitch/me: one team ahead, no names of others",
  r.json.turn?.ahead === 1 &&
    !JSON.stringify(r.json).includes(jury1[0].teamName),
  j(r.json.turn),
);

const pitchScan = async (token, jury) =>
  (
    await call(
      "POST",
      `/api/tickets/pitch/scan/${encodeURIComponent(await qr(token))}`,
      { jury },
      staff,
    )
  ).json;
r = await pitchScan(teamToken(secondTeam), 1);
check(
  "second team scans too early -> not-yet with 1 ahead",
  r.outcome === "not-yet" && r.ahead === 1,
  j(r),
);
r = await pitchScan(teamToken(firstTeam), 2);
check(
  "wrong jury -> wrong-jury with the right one",
  r.outcome === "wrong-jury" && r.jury === 1,
  j(r),
);
r = await pitchScan(teamToken(firstTeam, 1), 1);
check("any member starts the turn -> recorded", r.outcome === "recorded", j(r));
r = await pitchScan(teamToken(firstTeam, 1), 1);
check("the same member again -> already", r.outcome === "already", j(r));
r = await pitchScan(teamToken(firstTeam, 2), 1);
check("another member -> joined", r.outcome === "joined", j(r));
r = await call(
  "GET",
  "/api/tickets/pitch/me",
  undefined,
  teamToken(firstTeam, 2),
);
check(
  "a scanned member is down as having presented",
  r.json.turn?.meScanned === true && r.json.turn?.unconfirmed === false,
  j(r.json.turn),
);
r = await call(
  "GET",
  "/api/tickets/pitch/me",
  undefined,
  teamToken(firstTeam, 0),
);
check(
  "a member not scanned is not",
  r.json.turn?.meScanned === false,
  j(r.json.turn),
);
r = await call(
  "GET",
  `/api/collections/mission_scans/records?filter=${encodeURIComponent("mission='presentacions'")}`,
  undefined,
  teamToken(firstTeam, 2),
);
check("the jury scan completes mission 09", r.json?.items?.length === 1, j(r));
let sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
const firstRow = sched.rows.find((x) => x.team === jury1[0].team);
check(
  "staff see who presented, confirmed",
  firstRow.confirmed === true && firstRow.checkins.length === 2,
  j(firstRow),
);
r = await call(
  "GET",
  "/api/tickets/pitch/me",
  undefined,
  teamToken(secondTeam),
);
check(
  "second team: none ahead, active",
  r.json.turn?.ahead === 0 && r.json.turn?.active === true,
  j(r.json.turn),
);

const seenRow = (
  await call("GET", "/api/tickets/pitch/schedule", undefined, staff)
).json.rows.find((x) => x.team === jury1[1].team);
const seen = {
  jury: seenRow.jury,
  status: seenRow.status,
  manual: seenRow.manual,
};
r = await call(
  "POST",
  "/api/tickets/pitch/override",
  { action: "skip", team: jury1[1].team, reason: "No hi són", expect: seen },
  staff,
);
check("skip", r.json?.ok === true, j(r));
r = await call(
  "POST",
  "/api/tickets/pitch/override",
  { action: "start", team: jury1[1].team, reason: "Ja hi són", expect: seen },
  staff,
);
check(
  "a second staff starting the team just skipped -> changed",
  r.status === 409 && r.json?.code === "changed",
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/pitch/override",
  { action: "requeue", team: jury1[1].team, reason: "Ja han arribat" },
  staff,
);
sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
let q1 = sched.rows
  .filter((x) => x.jury === 1)
  .sort((a, b) => a.position - b.position);
check(
  "requeue puts it last in its jury, positions without gaps",
  q1.at(-1).team === jury1[1].team && q1.every((x, i) => x.position === i + 1),
  j(q1.map((x) => [x.team, x.position, x.status])),
);
r = await call(
  "POST",
  "/api/tickets/pitch/override",
  {
    action: "move",
    team: jury1[1].team,
    jury: 2,
    position: 1,
    reason: "Canvi de sala",
  },
  staff,
);
sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
const q2 = sched.rows
  .filter((x) => x.jury === 2)
  .sort((a, b) => a.position - b.position);
check(
  "move to the head of jury 2",
  q2[0].team === jury1[1].team && q2.every((x, i) => x.position === i + 1),
  j(q2.map((x) => [x.team, x.position])),
);
r = await call(
  "POST",
  "/api/tickets/pitch/override",
  { action: "start", team: jury1[2].team, reason: "Escàner sense connexió" },
  staff,
);
check("start (Comença presentació)", r.json?.ok === true, j(r));
r = await call("GET", "/api/tickets/pitch/me", undefined, teamToken(thirdTeam));
check(
  "started by staff -> pendent de confirmació",
  r.json.turn?.status === "done" && r.json.turn?.unconfirmed === true,
  j(r.json.turn),
);
r = await pitchScan(teamToken(thirdTeam), 1);
check("then a member scans -> joined, confirmed", r.outcome === "joined", j(r));
r = await call("GET", "/api/tickets/pitch/me", undefined, teamToken(thirdTeam));
check(
  "no longer pending confirmation",
  r.json.turn?.unconfirmed === false,
  j(r.json.turn),
);

r = await call(
  "POST",
  "/api/tickets/pitch/auto",
  { on: true, reason: "" },
  staff,
);
check(
  "automatic advance on",
  r.json?.ok === true &&
    (await call("GET", "/api/tickets/pitch/schedule", undefined, staff)).json
      .autoAdvance === true,
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/pitch/auto",
  { on: false, reason: "Ja hi som" },
  staff,
);
check(
  "and off again",
  (await call("GET", "/api/tickets/pitch/schedule", undefined, staff)).json
    .autoAdvance === false,
  j(r),
);

// Staff change a team's challenge after the order is out (the PocketBase
// dashboard, as a superuser): its turn follows it to the jury that hears the
// new one, at the end, and back again. Before the fix it stayed in jury 1.
sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
const mover = sched.rows.find((x) => x.jury === 1 && x.status === "pending");
const jurySize = (n) => sched.rows.filter((x) => x.jury === n).length;
const [size1, size2] = [jurySize(1), jurySize(2)];
r = await call(
  "PATCH",
  `/api/collections/teams/records/${mover.team}`,
  { challenge: "chal00000000002" },
  su,
);
sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
let moverRow = sched.rows.find((x) => x.team === mover.team);
check(
  "challenge A -> B by staff: the turn goes to the end of jury 2",
  r.status === 200 &&
    moverRow.jury === 2 &&
    moverRow.position === size2 + 1 &&
    moverRow.challenge === "Challenge B",
  j(moverRow),
);
check(
  "jury 1 closes the gap",
  [1, 2].every((n) =>
    sched.rows
      .filter((x) => x.jury === n)
      .sort((a, b) => a.position - b.position)
      .every((x, i) => x.position === i + 1),
  ) && jurySize(1) === size1 - 1,
);
r = await call(
  "GET",
  "/api/tickets/pitch/me",
  undefined,
  teamToken(Number(mover.team.slice(4))),
);
check(
  "the team's card sends it to jury 2",
  r.json.turn?.jury === 2,
  j(r.json.turn),
);
r = await call(
  "PATCH",
  `/api/collections/teams/records/${mover.team}`,
  { challenge: "chal00000000001" },
  su,
);
sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
moverRow = sched.rows.find((x) => x.team === mover.team);
check(
  "and back to A: back to the end of jury 1",
  moverRow.jury === 1 && moverRow.position === size1,
  j(moverRow),
);
check(
  "both moves are in the log",
  (await call("GET", "/api/tickets/audit", undefined, staff)).json.filter(
    (e) => e.action === "challenge_follow" && e.targetId === mover.team,
  ).length === 2,
);

const three = [
  { number: 1, label: "Jurat 1", room: "A1", challenges: ["chal00000000001"] },
  { number: 2, label: "Jurat 2", room: "A2", challenges: ["chal00000000002"] },
  { number: 3, label: "Jurat 3", room: "A3", challenges: ["chal00000000003"] },
];
r = await call(
  "POST",
  "/api/tickets/pitch/rebalance",
  { juries: three, reason: "Tercer jurat" },
  staff,
);
check(
  "rebalance: challenge C moves whole to jury 3 (its 2 scheduled teams; the third had nobody checked in)",
  r.json?.moved?.length === 2,
  j(r),
);
r = await call(
  "POST",
  "/api/tickets/pitch/rebalance",
  {
    juries: [
      {
        number: 2,
        label: "J",
        room: "",
        challenges: ["chal00000000001", "chal00000000002", "chal00000000003"],
      },
    ],
    reason: "x",
  },
  staff,
);
check(
  "rebalance a started challenge -> challenge-started",
  r.json?.code === "challenge-started",
  j(r),
);
sched = (await call("GET", "/api/tickets/pitch/schedule", undefined, staff))
  .json;
check(
  "three juries, every queue numbered without gaps",
  sched.juries.length === 3 &&
    [1, 2, 3].every((n) =>
      sched.rows
        .filter((x) => x.jury === n)
        .sort((a, b) => a.position - b.position)
        .every((x, i) => x.position === i + 1),
    ),
);

const log = (await call("GET", "/api/tickets/audit", undefined, staff)).json;
check(
  "the log has every staff change with an actor, reason or not",
  log.length >= 12 &&
    log.some((e) => !e.reason) &&
    log.every(
      (e) => e.actor || ["auto_start", "challenge_follow"].includes(e.action),
    ),
  j(log.slice(0, 3)),
);
check(
  "the log names people and teams",
  log.some((e) => e.targetLabel?.includes("@datathon.test")) &&
    log.some((e) => e.targetLabel?.startsWith("Equip")),
);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
