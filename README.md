# Datathon FME — event website

Registration, application review, teams, QR-based door access, and the
weekend's activities for the Datathon FME, organized together with AED.

## Stack

| Part        | Technology                                                 |
| ----------- | ----------------------------------------------------------- |
| `frontend/` | SvelteKit 2, Svelte 5, TypeScript, Tailwind 4                |
| `backend/`  | PocketBase on Go, SQLite, migrations in `backend/pb_migrations/` |

## Requirements

- Go ≥ 1.25
- [bun](https://bun.sh) (the frontend's package manager; don't use `npm`/`package-lock.json`)
- Docker + Docker Compose (optional, to run everything together)

## Running locally

With Docker (backend + frontend + mailpit):

```bash
cp .env.example .env            # fill in what's needed
docker compose up -d --build
```

- Backend: `http://127.0.0.1:8090`
- Frontend: `http://127.0.0.1:3000` (use `127.0.0.1`, not `localhost`, on WSL2)
- Mailpit (test emails): `http://localhost:8025`

Or without Docker:

```bash
cd backend && go run main.go serve --dir=/tmp/pb_data
cd frontend && bun install && bun run dev
```

## Tests

```bash
cd backend && go test ./...
cd frontend && bun test src && bun run check
```

## Deploying to production

See [deploy/README.md](deploy/README.md).

## Layout

- `frontend/` — SvelteKit; routes in `src/routes/`, shared code in `src/lib/`
- `backend/` — PocketBase + Go extensions (`extensions/`)
- `deploy/` — production compose file and deployment guide
- `docs/` — functional documentation (activities and tickets)
- `scripts/` — load tests (`k6/`), E2E tests (`mobile/`) and environment utilities (`tickets/`, `staging/`)
