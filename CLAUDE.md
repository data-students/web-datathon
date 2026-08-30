# web-datathon

Event platform for a datathon: participants sign in with OAuth, complete a profile, get
verified by staff, form teams, browse challenges, and check in on-site via QR.

## Working principles

Non-negotiable, in this order:

1. **Professional** — no placeholder code, no dead config, no `console.log` debugging left behind.
   If something is half-built, it ships behind a guard or it doesn't ship.
2. **Clean** — small, single-purpose modules. Logic lives in `$lib`, not in `+page.svelte`.
3. **Scalable** — no hardcoded hosts, limits, or magic strings. Config comes from env,
   business rules from one place.
4. **Genuinely useful, never redundant** — this applies to code *and* to UI. Before adding
   anything, check whether it already exists. Do not duplicate a rule in the client and the
   server without the server being authoritative. Do not show the user the same fact twice on
   one screen.

Concretely: **single source of truth**. Collection shapes come from `pocketbase-types.ts`
(generated — never hand-edit). Schema comes from `pb_migrations/`. Navigable routes come from
`$lib/config/navigation.ts`. Business rules that matter (team size, membership uniqueness,
attendance dedupe) are enforced by Go hooks, collection API rules and DB indexes; the frontend
may mirror them for UX but must never be the only enforcement.

## Stack

| Layer    | Tech                                                                 |
| -------- | -------------------------------------------------------------------- |
| Backend  | PocketBase v0.36.5 embedded in a Go binary (Go 1.25), SQLite          |
| Frontend | SvelteKit 2 + Svelte 5 (runes), TypeScript strict, Bun, Tailwind v4   |
| Deploy   | `docker-compose.yml` — `pocketbase:8090`, `sveltekit:3000`            |

## Architecture

### Backend (`backend/`)

`main.go` registers three things and gets out of the way:

- **`jsvm`** — runs `pb_migrations/*.js`. Without this plugin a custom Go build silently ignores
  every `.js` migration and the schema never gets created. Do not remove it.
- **`migratecmd`** — regenerates migration files when the schema is edited from the admin UI,
  gated behind `PB_AUTOMIGRATE` so a production server never writes to its own source tree.
- **`extensions.Register(app)`** — everything custom:
  - `hooks.go` — defaults `users.status` to `DRAFT`, polices `status` transitions (see
    below), auto-creates a profile on signup, sends the welcome email, and enforces
    "a user belongs to at most one team".
  - `application.go` — the registration form: what makes an application complete,
    the conditional consents, the minimum age, privacy-consent stamping, and the
    `POST /api/applications/{id}/review` endpoint staff decide through.
  - `degrees.go` — maps the free-text degree name onto `degree_field`. Covered by
    `degrees_test.go`, because the rules are order-sensitive.
  - `apis.go` — attendance routes. Refuses to start if `JWT_SECRET` is unset.
    - `GET /api/attendance/qr-token` (auth: `users`) → 15-min HS256 JWT
    - `POST /api/attendance/confirm/{token}` (auth: `admins`) → validates and writes `attendance`
  - `bootstrap.go` — applies the environment to an already-migrated database on
    `OnServe`: superuser, staff accounts, SMTP, OAuth2 providers and the development
    login. Every step is idempotent and every step is skipped when its variables are
    unset, so anything the environment does not state is left to the admin UI.
  - `env.go` — the one place that decides what counts as a true value or a list.

**The application lifecycle:** `users.status` is `DRAFT` → `PENDING` → `VERIFIED`/`REJECTED`,
and it is the only place that records where somebody is. A participant owns exactly one
transition — submitting their own completed form, `DRAFT → PENDING`. Everything else is staff.

**Why `status` needs a hook:** `users.updateRule` is `id = @request.auth.id` and `status` is an
ordinary field, so without the guard in `hooks.go` any participant could PATCH themselves to
`VERIFIED`. PocketBase has no per-field rules — that check cannot move to the schema.

**Why staff review through an endpoint:** rules are collection-wide, so opening `updateRule` to
`admins` would also let staff change a participant's email or password. Reviewing needs one
field, so it gets one route instead.

Email templates live in `extensions/templates/` and are `//go:embed`-ed, so the binary never
depends on its working directory.

Schema is **migration-driven** (`pb_migrations/*.js`). `pb_data/` is gitignored and is written by
the container as root — never commit it, never treat the local DB as the source of truth.

### Frontend (`frontend/src/`)

SPA-only: `routes/+layout.ts` sets `ssr = false`, so every route runs in the browser and talks to
PocketBase directly via the SDK. The Bun server from `svelte-adapter-bun` only serves the shell
and assets — there are no SvelteKit server routes.

Route groups encode the access tiers:

- `(auth)/` — `login` (OAuth2 for users), `admin-login` (email OTP for admins)
- `(app)/` — requires a logged-in participant; `profile` lives here so unverified users can reach it
- `(app)/(verified)/` — requires `status === 'VERIFIED'`: `teams`, `challenges`, `qr`
- `admin/` — requires an `admins` record: `dashboard`, `attendance` scanner

All three guarded layouts call **`createGuard()`** from `$lib/guards.svelte.ts`; it withholds
`children` until access is settled so protected content never flashes before a redirect. Add a
page to the nav by adding one entry to `$lib/config/navigation.ts`.

`profile` is the registration form *and* the profile editor — the same questions, so the same
screen; only the "send registration" button is conditional on `DRAFT`. Its fields are declared
once in `$lib/config/registration.ts`, with the option lists taken from the generated enums, and
`$lib/application.ts` holds the loading and saving. Rebuilding the design should not need either.

`lib/stores/auth.ts` derives `isLoggedIn` / `isUser` / `isAdmin` / `isVerified` from
`pb.authStore`. `lib/utils/pocketbase.ts` owns the client and reads `PUBLIC_POCKETBASE_URL`.
That URL is resolved **by the browser**, so it must be host-reachable — never
`http://pocketbase:8090`.

**Use `127.0.0.1`, not `localhost`, in both public URLs.** Under WSL2 in NAT mode Windows
resolves `localhost` to `::1` first and nothing forwards that into the VM, so the browser waits
out a ~90 second TCP timeout on every request before falling back to IPv4 — the app appears to
hang on load and requests never seem to return. From inside WSL both loopbacks answer instantly,
so this only reproduces in the browser.

## Commands

```bash
cp .env.example .env                        # JWT_SECRET is required; the backend won't boot without it
docker compose up --build                   # app :3000, PocketBase :8090, mail :8025

# Backend only
cd backend && JWT_SECRET=dev go run main.go serve    # http://localhost:8090/_/ for the admin UI

# Frontend only
cd frontend && bun install && bun run dev            # http://localhost:5173

cd backend  && go test ./...                # degree normalisation rules
set -a && . ./.env && set +a && ./scripts/smoke.sh   # end-to-end rules against a running stack
cd frontend && bun run check                # svelte-check, run before calling work done
cd frontend && bun run format               # prettier: tabs, single quotes, no trailing comma
cd frontend && bun run typegen              # regenerate pocketbase-types.ts from the local DB
```

`scripts/smoke.sh` exercises the rules that only exist in the running server — API rules, hooks
and the custom endpoints — over HTTP. It resets the seeded draft account as it goes, so it can be
re-run. `go test` covers the pure logic that does not need a server.

`scripts/browser-check.mjs` loads the registration form in a real browser and fails on anything
the console throws. HTTP checks cannot see that class of bug: a client-side exception aborts
Svelte's render mid-flush, so the server stays perfectly healthy while the page sits on
"Loading..." for ever. Its header says how to start the Chrome it drives.

`typegen` copies `backend/pb_data/data.db*` to a temp dir before reading it — `pb_data` is
root-owned and the WAL sidecar must travel with the database, or the output silently reflects a
stale schema.

## Getting in

A fresh `pb_data` has no way in: `users` accepts OAuth2 only and `admins` accepts email OTP
only, so with no provider credentials and no staff records nobody can log in and the nav —
which only renders for a logged-in visitor — shows nothing. `bootstrap.go` closes that gap from
`.env`; the boot log says what it did with each step.

- **Admin UI** (`:8090/_/`) — `PB_SUPERUSER_EMAIL` + `PB_SUPERUSER_PASSWORD`. Changing the
  password variable rotates it on the next boot.
- **Staff** (`/admin-login`) — every address in `ADMIN_EMAILS` gets an `admins` record. Login is
  by OTP, and in development the mail lands in **mailpit at http://localhost:8025**, not in a
  real inbox.
- **Participants** (`/login`) — set `OAUTH_GOOGLE_CLIENT_ID`/`_CLIENT_SECRET` (or the `GITHUB`
  pair) and register `http://localhost:8090/api/oauth2-redirect` with the provider.
- **Participants, without OAuth2** — `PB_DEV_SEED=true` enables password login on `users` and
  seeds one account per state (`draft@`, `pending@`, `verified@datathon.test`) with
  `PB_DEV_PASSWORD`, so every branch of the flow is reachable. Setting it back to `false`
  disables password auth again on the next boot, so the flag leaves nothing behind. The login
  page shows a password form only when the server reports `password.enabled`, so this never
  needs a matching frontend flag.

## State

Verified by running the stack, not by reading it.

**Working end to end:** migrations apply, signup hook creates a profile, `status` escalation is
blocked (403) while staff can still verify, QR issue → scan → confirm returns `confirmed` then
`409 already confirmed`, and forged tokens are rejected. Bootstrap was verified against a running
stack: superuser and staff login, OTP delivered to mailpit, seeded participants, and
`PB_DEV_SEED=false` closing password auth again.

Registration was verified end to end against the running stack: an incomplete form is refused
with the list of what is missing, `DRAFT → VERIFIED` by the applicant is 403, an under-18
birthdate is refused, a dietary need without the catering consent blocks submission, the degree
free-text is normalised on save, privacy acceptance is stamped with the server's clock and
cannot be backdated or moved, staff cannot PATCH a participant directly, and the review endpoint
refuses anything that is not currently `PENDING`.

**Known gaps:**

- The QR is still single-purpose: `attendance` has a unique index on `uid`, so it records one
  check-in per person and cannot express meals, workshops or points. Replacing it with
  `activities` + `scans` is phase 2.
- There are no submissions yet: teams have a `challenge` relation but nowhere to hand work in.
- The QR page calls `api.qrserver.com`, sending the attendance token to a third party. `qrcode` is
  already a dependency and should render it locally.
- Approval and rejection do not email the applicant; `templates/verification.html` was deleted as
  an empty stub. The review endpoint is where that belongs.
- `zod` and `svelte-sonner` are installed and unused.
- Nothing surfaces an uncaught client-side error to the user; `browser-check.mjs` is the only
  thing that notices. A `<svelte:boundary>` around the routes would turn a blank or stuck page
  into a message.
- `challenges/[id]` injects GitHub's README HTML with `{@html}`.
- Team-size limits appear as literals in `teams/+page.svelte` (`>= 4` for display, `>= 3` for
  joining). Both agree with the schema — `team_members.maxSelect` is 3, so 4 including the leader —
  but the number should come from one place.
- `templates/verification.html` was deleted as an empty stub; the staff-verification email does not
  exist yet.
- No public landing page: `routes/+page.svelte` redirects by auth state.
- There is no OAuth2 provider configured yet, so `PB_DEV_SEED` is the only participant login.

**Docker note:** images can drift from the repo. `docker compose up` reuses whatever was built
last; use `--build` when the Dockerfiles or source have changed.
