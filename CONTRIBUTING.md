# Contribuir

## Entorno local

Ver "Arrancar en local" y "Tests" en el [README](README.md).

Antes de arrancar la web, comprueba que `PUBLIC_POCKETBASE_URL` apunta a
`http://127.0.0.1:8090`, nunca a `api.datathon.cat`.

## Ramas y PRs

`main` es la rama que se despliega: cada push a `main` actualiza
www.datathon.cat / api.datathon.cat (ver [deploy/README.md](deploy/README.md)).
Cualquier push a otra rama genera una preview pública en Cloudflare Pages que
habla contra la API de producción, así que evita pushes innecesarios a ramas
compartidas.

Trabaja en una rama propia a partir de `main` y abre PR contra `main`.

## Estilo

- Frontend: `bun run format` (Prettier) antes de commitear; `bun run check`
  para tipos de Svelte/TS.
- Backend: `gofmt`/`go vet` sobre lo que toques en `backend/`.
- Strings visibles en la web van en `frontend/src/lib/i18n/ca.ts` (principal) y
  `en.ts`, no hardcodeados en los componentes.
- Comentarios de código en inglés, explicando el porqué, no el qué.

## Qué no tocar sin confirmarlo primero

- `pb_data/`, `.env`, `deploy/.env` y cualquier dato de participantes reales.
- Migraciones ya aplicadas en producción (`backend/pb_migrations/`): solo se
  añaden migraciones nuevas, nunca se editan las existentes.
