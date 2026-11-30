#!/usr/bin/env bash
#
# A throwaway local copy of the whole platform, every activity switched on, for
# trying it by hand (or with phones through a tunnel). Never touches production:
# a new database in a temporary folder, SMTP to a closed port, no Discord, no
# OAuth. Stop it with Ctrl+C and the database is deleted.
#
#   ./scripts/staging/stage.sh
#
# Then: web http://127.0.0.1:5195, API http://127.0.0.1:8095, admin UI
# http://127.0.0.1:8095/_/ (su@datathon.test / superprueba123).
# Participants (password datathon123), made by scripts/mobile/seed.mjs, e.g.:
#   signer-pixel-5@datathon.test  verified, team with a challenge
#   solo-pixel-5@datathon.test    verified, no team
#   draft-pixel-5@datathon.test   form not sent
# Staff: staff@datathon.test at /admin-login. The code goes to a local mailbox
# (scripts/tickets/smtp_sink.py) and nowhere else; read it with
#   python3 scripts/tickets/last-mail.py <data folder printed below>/mailbox
#
# For phones: PUBLIC_POCKETBASE_URL and the allowed hosts must be the tunnel's
# addresses; see docs/PENDIENTE.md, "User test con móviles".
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/datathon-stage.XXXX")"
export PB_URL="${PB_URL:-http://127.0.0.1:8095}" WEB_URL="${WEB_URL:-http://127.0.0.1:5195}" SEED_OUT="$WORK/seed.json"
API_PUBLIC="${API_PUBLIC:-$PB_URL}"
cleanup() { kill ${WEB:-} ${SERVER:-} ${SINK:-} 2>/dev/null || true; wait 2>/dev/null || true; rm -rf "$WORK"; }
trap cleanup EXIT INT TERM
(cd "$ROOT/backend" && go build -o "$WORK/pb" .)
python3 "$ROOT/scripts/tickets/smtp_sink.py" 2527 "$WORK/mailbox" >/dev/null 2>&1 &
SINK=$!
E=(env -u DISCORD_WEBHOOK_URL -u SMTP_USERNAME -u SMTP_PASSWORD -u MISSIONS_NOTIFY_ENABLED -u PITCH_NOTIFY_ENABLED
	-u OAUTH_GOOGLE_CLIENT_ID -u OAUTH_GITHUB_CLIENT_ID
	JWT_SECRET=prueba-local SMTP_HOST=127.0.0.1 SMTP_PORT=2527 SMTP_TLS=false SMTP_SEND_INTERVAL_SECONDS=0
	ADMIN_EMAILS=staff@datathon.test PB_DEV_SEED=true VR_ENABLED=true PITCH_ENABLED=true PITCH_ROUNDS_ENABLED=true)
(cd "$ROOT/backend" && "${E[@]}" "$WORK/pb" migrate up --dir "$WORK/pb_data") >"$WORK/migrate.log" 2>&1
"${E[@]}" "$WORK/pb" superuser upsert su@datathon.test superprueba123 --dir "$WORK/pb_data" >/dev/null 2>&1
(cd "$ROOT/backend" && exec "${E[@]}" "$WORK/pb" serve --http=0.0.0.0:8095 --dir "$WORK/pb_data") >"$WORK/server.log" 2>&1 &
SERVER=$!
for _ in $(seq 1 60); do curl -sf -m 2 "$PB_URL/api/health" >/dev/null && break; sleep 1; done
node "$ROOT/scripts/mobile/seed.mjs"
(cd "$ROOT/frontend" && exec env PUBLIC_POCKETBASE_URL="$API_PUBLIC" PUBLIC_APP_URL="$WEB_URL" PUBLIC_REGISTRATION_OPEN=true \
	PUBLIC_MISSIONS_ENABLED=true PUBLIC_VR_ENABLED=true PUBLIC_PITCH_ENABLED=true \
	__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="${ALLOWED_HOSTS:-}" \
	./node_modules/.bin/vite --host 0.0.0.0 --port 5195 --strictPort) >"$WORK/web.log" 2>&1 &
WEB=$!
for _ in $(seq 1 90); do curl -sf -m 2 "http://127.0.0.1:5195/" >/dev/null && break; sleep 1; done
echo "STAGE READY  web http://127.0.0.1:5195  api $PB_URL  data $WORK  (Ctrl+C deletes it)"
echo "staff code: python3 $ROOT/scripts/tickets/last-mail.py $WORK/mailbox"
wait
