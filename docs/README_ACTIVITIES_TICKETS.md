# Weekend activities: Data Missions, VR and presentations

Three parts, each with its own switch and **off by default**. Deploying the
code doesn't turn anything on: a part that's off has no tab, no staff screen,
and no server routes.

| Part | What it is | Web (Cloudflare Pages) | Server (`deploy/.env`) |
|---|---|---|---|
| **Data Missions** | Weekend game: 11 missions on the Eixample map, QR scanning and tier prizes | `PUBLIC_MISSIONS_ENABLED` | `MISSIONS_NOTIFY_ENABLED`, `MISSIONS_NOTIFY_DRY_RUN` and `DISCORD_WEBHOOK_URL` (notifications) |
| **VR** | Saturday slots from 16:30 to 19:00, door and scoring | `PUBLIC_VR_ENABLED` | `VR_ENABLED` |
| **Presentations** | Team challenge pick, Sunday sign-up, draw, queues and jury | `PUBLIC_PITCH_ENABLED` | `PITCH_ENABLED`, `PITCH_ROUNDS_ENABLED`, `PITCH_NOTIFY_ENABLED` and `PITCH_NOTIFY_DRY_RUN` |

Each part needs its switch on both sides.

- **On the web**, only the exact value `true` turns it on. It's read at
  build time: after changing it you need to redeploy (*Deployments → Retry
  deployment*).
- **On the server**, `true`, `1`, `yes` and `on` all turn it on. After
  changing it, in `/opt/datathon`: `docker compose -f deploy/compose.yaml up -d`.

## What each part does

### Data Missions

- **Participant** (`/data-missions`, requires a confirmed spot):
  - a map with 11 missions, each opening at its own time for everyone;
  - their progress and the prize they've earned: 4 missions = Data Explorer,
    7 = Data Runner, 10 = Data Master;
  - claiming a prize requires having attended at least one of the three talks.
- **Staff:**
  - `/admin/missions`: timings, pauses, prize desk and summary;
  - `/admin/missions/scan`: per-mission scanner. One visit per person and
    mission, and the name shows up.
- **Notifications:** a Discord channel message 5 minutes before each mission
  (`missions_notify.go`). None by email: a channel reaches everyone at once,
  and an email list can't go out in 5 minutes without Gmail throttling it.
  The web links to Discord.

### VR

- **Slots:** 15 minutes each, 16 spots, from 16:30 to 19:00 (10 slots, 160
  spots).
- **Participant:** picks a time or asks for "the first free one", and can
  change it until their slot starts. Found inside the `vr` mission if
  missions are on, or at `/vr` if not.
- **Staff** (`/admin/tickets`):
  - draw up the slots, close the queue and swap a person's turn;
  - **VR door**: the mission scanner pinned to VR, and it works even if
    missions are off;
  - **VR scores**: each slot's points, tie-breaks and final standings.
    Nothing is deleted: a correction is a new entry.
- **Withdrawals:** anyone who withdraws (via the portal or by staff) frees up
  their spot.

### Presentations

- **Challenge pick:** any team member, until Saturday 14:00. After that only
  staff can change it.
- **Sign-up to present:** Sunday from 9:00 to 12:00. A team that doesn't sign
  up is left out of the draw.
- **Seeded draw,** in numbered drafts. The order gets published and each team
  sees their jury, room, time and how many groups are ahead of them at
  `/teams`.
- **Per-room queues** from 14:00, 6 minutes per team. The jury's scanner
  starts the turn once the first member is scanned.
- **Side rounds** (`PITCH_ROUNDS_ENABLED`): the ticket also asks about a side
  challenge and the sponsor jury, and there are second turns.
- **Emails** (`PITCH_NOTIFY_ENABLED`): one per member when the order is
  published and another when only one group is left ahead, in the same style
  as the rest.
  - **When to publish:** they go out one by one through the mail queue, and
    around 410 people takes about 35 minutes. Publish the order before
    13:00.
  - **If Gmail throttles:** a 4xx response pauses the whole queue for 15
    minutes (`holdOffPause` in `mail.go`). The "one group ahead" notice may
    arrive late, so staff in the room should also call out the next team.

## QR

It's the same one used at the door, and it's valid for **15 minutes**. The
`/qr` page renews it on its own before it expires, so whatever is on screen
always works and a screenshot stops being valid. Every scanner (door,
missions, VR and jury) reads it with the same function, `qrTokenUser` in
`apis.go`, which checks the signature and the expiry. The server also checks
that the person still has a confirmed spot.

## Database

Five migrations, all after the ones from `main`. They only add.

| Migration | Creates |
|---|---|
| `1790001500_data_missions.js` | `mission_scans`, `mission_settings` and `mission_notifications` (one Discord notification per mission) |
| `1790001600_tickets.js` | `ticket_settings`, `vr_slots`, `vr_tickets`, `pitch_juries`, `pitch_presenters`, `pitch_slots`, `ticket_audit` and `ticket_notifications` |
| `1790001700_pitch_registrations.js` | `pitch_registrations` |
| `1790001800_pitch_rounds.js` | `pitch_extra_slots` and three optional fields on `pitch_registrations` |
| `1790001900_vr_scores.js` | `vr_scores` |

Every write goes through Go endpoints: no rule lets rows be created from the
browser. The unique indexes are what guarantee, with 450 people at once, one
spot per slot, one turn per person and team, and one visit per person and
mission.

## Timings

They live in a single place per side, and a test fails if the two drift
apart:

- **Published schedule:** `frontend/src/lib/i18n/ca.ts` and `en.ts`. The PDFs
  are regenerated with `node frontend/scripts/schedule-pdf.mjs`.
- **Missions:** `missions_rules.go` and
  `frontend/src/lib/missions/missions.ts`. `schedule_sync_test.go` checks
  that the two agree and that every time shows up in the published schedule.
- **VR and presentations:** `tickets_rules.go` and
  `frontend/src/lib/tickets/vr.ts` and `pitch.ts`, checked by the same test.

On the day of the event, staff can move a mission from `/admin/missions`
without touching code.

## Testing locally

None of this touches production: each script creates its own database in a
temporary folder and deletes it when done.

```bash
cd backend && go test ./...                      # rules, emails, QR and timings
cd frontend && bun test src && bun run check     # web
./scripts/tickets/test-local.sh                  # 140 checks for VR and presentations against a real server
./scripts/tickets/test-local.sh --load           # load: 450 people at once
./scripts/tickets/test-notify.sh                 # presentation emails, with a fake mailbox
set -a && . ./.env && set +a && ./scripts/smoke.sh   # the rest of the platform
```

To see it in the browser, run the backend with the server-side switches in
`.env` and the web with its own in `frontend/.env`.

## Rolling it out to production

1. **Before:**
   - Take a backup: panel → *Settings → Backups*.
   - Change the per-IP limit: panel → *Settings → Application → Rate
     limiting*. The venue's wifi puts hundreds of people behind a single IP.
     With the default (300 every 10 s), 59% of requests fail, and raising
     just `/api/` to 3000 every 10 s **still fails 16%**
     (`scripts/k6/results/500vus-2cpu/RESULTS.md`). The only rule set that
     passed at 0% is this one (`scripts/k6/run.sh`, `signed-in-free`):

     | Rule | Max | Window | Audience |
     |---|---:|---:|---|
     | `*:auth` | 5000 | 10 s | everyone |
     | `*:create` | 5000 | 5 s | everyone |
     | `/api/batch` | 3 | 1 s | everyone |
     | `/api/` | 3000 | 10 s | `@guest` only |
2. **Deploy with everything off:** backend first, which applies the
   migrations, then the web. Nothing visible changes.
3. **The day before, turn things on in this order:**
   - on the server, `VR_ENABLED` and `PITCH_ENABLED`;
   - on the web, `PUBLIC_MISSIONS_ENABLED`, `PUBLIC_VR_ENABLED` and
     `PUBLIC_PITCH_ENABLED`.
   - Draw up the VR slots at `/admin/tickets` and run a rehearsal with staff,
     their phones and the venue's wifi.
4. **Notifications:**
   - Missions: `MISSIONS_NOTIFY_ENABLED=true` and `DISCORD_WEBHOOK_URL` (a
     webhook for the announcements channel).
   - Presentations: `PITCH_NOTIFY_ENABLED=true`.
   - In both cases, start with their `_DRY_RUN=true`. Check the log for what
     it would do, then turn dry run off. Confirm the message's time is
     Barcelona time: the Docker image ships without a timezone database.
5. **Side rounds:** `PITCH_ROUNDS_ENABLED=true` on Sunday before 9:00, only
   if there are any.
6. **To turn it off:** the reverse. The data stays.

## Outstanding, outside the code

- **Privacy legal text** for Missions, VR and presentations: drafted on
  2026-11-12 and approved by AED, in
  `frontend/src/lib/policies/{ca,en}/privacy.md` (what's stored, what for,
  and under what legal basis). If what the activities store changes, that
  text needs to change too.
