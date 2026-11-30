# Datathon FME — web del evento

Web de inscripciones, revisión de solicitudes, equipos, control de acceso por QR
y actividades del fin de semana de la Datathon FME, organizada con AED.

## Stack

| Parte       | Tecnología                                              |
| ----------- | -------------------------------------------------------- |
| `frontend/` | SvelteKit 2, Svelte 5, TypeScript, Tailwind 4             |
| `backend/`  | PocketBase sobre Go, SQLite, migraciones en `backend/pb_migrations/` |

## Requisitos

- Go ≥ 1.25
- [bun](https://bun.sh) (gestor del frontend; no usar `npm`/`package-lock.json`)
- Docker + Docker Compose (opcional, para levantar todo junto)

## Arrancar en local

Con Docker (backend + frontend + mailpit):

```bash
cp .env.example .env            # rellena lo necesario
docker compose up -d --build
```

- Backend: `http://127.0.0.1:8090`
- Frontend: `http://127.0.0.1:3000` (usa `127.0.0.1`, no `localhost`, en WSL2)
- Mailpit (correos de prueba): `http://localhost:8025`

O sin Docker:

```bash
cd backend && go run main.go serve --dir=/tmp/pb_data
cd frontend && bun install && bun run dev
```

## Tests

```bash
cd backend && go test ./...
cd frontend && bun test src && bun run check
```

## Despliegue a producción

Ver [deploy/README.md](deploy/README.md).

## Estructura

- `frontend/` — SvelteKit; rutas en `src/routes/`, lógica compartida en `src/lib/`
- `backend/` — PocketBase + extensiones en Go (`extensions/`)
- `deploy/` — composición de producción y guía de despliegue
- `docs/` — documentación funcional (actividades y tickets)
- `scripts/` — pruebas de carga (`k6/`), E2E (`mobile/`) y utilidades de entorno (`tickets/`, `staging/`)
