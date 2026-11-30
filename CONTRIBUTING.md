# Contributing

## Local setup

See "Running locally" and "Tests" in the [README](README.md).

Before starting the web app, make sure `PUBLIC_POCKETBASE_URL` points to
`http://127.0.0.1:8090`, never to `api.datathon.cat`.

## Branches and PRs

`main` is the branch that gets deployed: every push to `main` updates
www.datathon.cat / api.datathon.cat (see [deploy/README.md](deploy/README.md)).
Any push to another branch generates a public Cloudflare Pages preview that
talks to the production API, so avoid unnecessary pushes to shared branches.

Work on your own branch off `main` and open a PR against `main`.

## Style

- Frontend: run `bun run format` (Prettier) before committing; `bun run check`
  for Svelte/TS types.
- Backend: run `gofmt`/`go vet` on whatever you touch in `backend/`.
- User-visible strings go in `frontend/src/lib/i18n/ca.ts` (primary) and
  `en.ts`, not hardcoded in components.
- Code comments in English, explaining why, not what.

## Don't touch without confirming first

- `pb_data/`, `.env`, `deploy/.env`, or any real participant data.
- Migrations already applied in production (`backend/pb_migrations/`): only
  ever add new migrations, never edit existing ones.
