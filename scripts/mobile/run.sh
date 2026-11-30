#!/usr/bin/env bash
#
# Mobile checks with Playwright, against a brand-new PocketBase in a temporary
# folder that is deleted at the end. backend/pb_data is never read or written.
#
#   cd scripts/mobile && bun install   # once
#   ./run.sh                           # every device
#   ./run.sh --project=iphone-se -g VR # anything else goes to Playwright
#
# Mail cannot leave: SMTP points at a closed local port and every account is
# @datathon.test. The browser refuses any host but 127.0.0.1 (fixtures.ts), so a
# wrong URL fails the run instead of reaching the production API.
#
# Needs go, bun, and Chromium for Playwright 1.48.2. iPhone projects are
# Chromium with iPhone viewport, touch and user agent. They are NOT Safari.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
WORK="$(mktemp -d /tmp/mobile-test.XXXXXX)"
PB_PORT="${PB_PORT:-8092}"
WEB_PORT="${WEB_PORT:-5199}"
export PB_URL="http://127.0.0.1:$PB_PORT"
export WEB_URL="http://127.0.0.1:$WEB_PORT"
export SEED_OUT="$WORK/seed.json"
SERVER=""
WEB=""

cleanup() {
	[ -n "$WEB" ] && kill "$WEB" 2>/dev/null || true
	[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null || true
	wait 2>/dev/null || true
	rm -rf "$WORK"
}
trap cleanup EXIT

echo "== Build the backend, empty database in $WORK"
(cd "$ROOT/backend" && go build -o "$WORK/pb" .)
server_env=(env -u DISCORD_WEBHOOK_URL -u SMTP_USERNAME -u SMTP_PASSWORD -u MISSIONS_NOTIFY_ENABLED
	-u PITCH_NOTIFY_ENABLED -u OAUTH_GOOGLE_CLIENT_ID -u OAUTH_GITHUB_CLIENT_ID
	JWT_SECRET=prueba-local SMTP_HOST=127.0.0.1 SMTP_PORT=1 SMTP_SEND_INTERVAL_SECONDS=0
	ADMIN_EMAILS=staff@datathon.test PB_DEV_SEED=true
	VR_ENABLED=true PITCH_ENABLED=true PITCH_ROUNDS_ENABLED=true)
(cd "$ROOT/backend" && "${server_env[@]}" "$WORK/pb" migrate up --dir "$WORK/pb_data") >"$WORK/migrate.log" 2>&1
"${server_env[@]}" "$WORK/pb" superuser upsert su@datathon.test superprueba123 --dir "$WORK/pb_data" >/dev/null 2>&1
(cd "$ROOT/backend" && exec "${server_env[@]}" "$WORK/pb" serve --http="127.0.0.1:$PB_PORT" --dir "$WORK/pb_data") >"$WORK/server.log" 2>&1 &
SERVER=$!
for _ in $(seq 1 60); do curl -sf --max-time 2 "$PB_URL/api/health" >/dev/null && break; sleep 1; done

echo "== Seed test accounts"
node "$HERE/seed.mjs"

echo "== Start the web against that backend only"
(cd "$ROOT/frontend" && exec env PUBLIC_POCKETBASE_URL="$PB_URL" PUBLIC_APP_URL="$WEB_URL" PUBLIC_REGISTRATION_OPEN=true \
	PUBLIC_MISSIONS_ENABLED=true PUBLIC_VR_ENABLED=true PUBLIC_PITCH_ENABLED=true \
	./node_modules/.bin/vite --host 127.0.0.1 --port "$WEB_PORT" --strictPort) >"$WORK/web.log" 2>&1 &
WEB=$!
for _ in $(seq 1 60); do curl -sf --max-time 2 "$WEB_URL/" >/dev/null && break; sleep 1; done

cd "$HERE"
status=0
# CHROME_LIBS: a folder with Chromium's system libraries, on a machine without them.
LD_LIBRARY_PATH="${CHROME_LIBS:-}" ./node_modules/.bin/playwright test "$@" || status=$?
if [ "$status" != 0 ]; then echo "--- last backend log"; tail -5 "$WORK/server.log"; fi
exit "$status"
