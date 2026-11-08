#!/usr/bin/env bash
#
# Every backend check for tickets (phase T7), against a brand-new PocketBase in
# a temporary folder that is deleted at the end. backend/pb_data is never read
# or written, no SMTP is configured, and the seeded accounts are @datathon.test.
#
#   ./scripts/tickets/test-local.sh
#   ./scripts/tickets/test-local.sh --load    the load test instead (load.mjs),
#                                             with the side rounds on
#
# Needs go, bun and python3. Takes about a minute.
#
#  1. Builds the backend and applies every migration to an empty database.
#  2. Seeds it through SQL (no hooks: not even a welcome email is attempted).
#  3. Runs the API checks with VR_ENABLED=true PITCH_ENABLED=true, including 240 requests at
#     once for 64 VR seats; then again with PITCH_ROUNDS_ENABLED=true for the
#     ticket's answers and the second turns (rounds.mjs).
#  4. Checks that no email was attempted and that every pre-existing collection
#     is byte-identical (except the Data Missions rows the checks create on
#     purpose: missions and the prize stand opened by hand, a few visits and one
#     prize recorded, and one team's challenge changed and changed back).
#  5. Takes the four tickets migrations down and up again with all that data in: nothing that
#     existed before may change.
#  6. Restarts with both off: no tickets route, VR scans as before.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
WORK="$(mktemp -d /tmp/tickets-test.XXXXXX)"
PORT="${PORT:-8091}"
export PB_URL="http://127.0.0.1:$PORT"
SERVER=""

cleanup() {
	[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null && wait "$SERVER" 2>/dev/null || true
	rm -rf "$WORK"
}
trap cleanup EXIT

# No mail settings from the shell can reach this server.
clean_env=(env -u SMTP_HOST -u SMTP_PORT -u SMTP_USERNAME -u SMTP_PASSWORD
	-u VR_ENABLED -u PITCH_ENABLED -u PITCH_NOTIFY_ENABLED -u PITCH_NOTIFY_DRY_RUN -u PITCH_ROUNDS_ENABLED
	-u MISSIONS_NOTIFY_ENABLED -u ADMIN_EMAILS -u PB_DEV_SEED JWT_SECRET=prueba-local SMTP_SEND_INTERVAL_SECONDS=0)

serve() {
	"${clean_env[@]}" "$@" "$WORK/pb" serve --http="127.0.0.1:$PORT" --dir "$WORK/pb_data" >"$WORK/server.log" 2>&1 &
	SERVER=$!
	for _ in $(seq 1 60); do
		curl -sf --max-time 2 "$PB_URL/api/health" >/dev/null && return 0
		sleep 1
	done
	echo "server did not start"; cat "$WORK/server.log"; exit 1
}
stop() { kill "$SERVER"; wait "$SERVER" 2>/dev/null || true; SERVER=""; }

step() { printf '\n== %s\n' "$1"; }

step "1. Build and migrate an empty database in $WORK"
cd "$ROOT/backend"
go build -o "$WORK/pb" .
# Production already has every other migration. Apply those first, from a copy
# without ours, so ours go in last as they will there, and "down 4" in step 5
# reverts vr_scores, pitch_rounds, pitch_registrations and tickets.
mkdir -p "$WORK/prod"
cp -r pb_migrations "$WORK/prod/"
rm "$WORK/prod/pb_migrations/1790001500_data_missions.js" "$WORK/prod/pb_migrations/1790001600_tickets.js" \
	"$WORK/prod/pb_migrations/1790001700_pitch_registrations.js" "$WORK/prod/pb_migrations/1790001800_pitch_rounds.js" \
	"$WORK/prod/pb_migrations/1790001900_vr_scores.js"
(cd "$WORK/prod" && "${clean_env[@]}" "$WORK/pb" migrate up --dir "$WORK/pb_data") >"$WORK/migrate-prod.log" 2>&1
"${clean_env[@]}" "$WORK/pb" migrate up --dir "$WORK/pb_data" >"$WORK/migrate.log" 2>&1
"${clean_env[@]}" "$WORK/pb" superuser upsert su@datathon.test superprueba123 --dir "$WORK/pb_data" >/dev/null 2>&1

if [ "${1:-}" = "--load" ]; then
	# The day's size: 450 participants, 129 teams, 40 staff (seed-load.py), and
	# no email possible (no SMTP, notifications off). The side rounds on, as on
	# Sunday. LOAD_SECONDS, LOAD_OUT.
	step "Load test: seed at the event's size"
	python3 "$HERE/seed-load.py" "$WORK/pb_data/data.db"
	serve VR_ENABLED=true PITCH_ENABLED=true PITCH_ROUNDS_ENABLED=true
	bun "$HERE/load.mjs"
	stop
	mails=$(grep -ci "Failed to send\|Mail sent" "$WORK/server.log" || true)
	echo "  mail attempts in the server log: $mails"
	[ "$mails" = "0" ]
	printf '\nLOAD TEST DONE (the temporary database is deleted now)\n'
	exit 0
fi

step "2. Seed (SQL only, no hooks)"
python3 "$HERE/seed.py" "$WORK/pb_data/data.db"
python3 "$HERE/snapshot.py" "$WORK/pb_data/data.db" "$WORK/before.json"

step "3. API checks with VR_ENABLED=true PITCH_ENABLED=true"
serve VR_ENABLED=true PITCH_ENABLED=true
bun "$HERE/api.mjs"
stop

step "3b. The side rounds on (PITCH_ROUNDS_ENABLED=true), on the same data"
serve VR_ENABLED=true PITCH_ENABLED=true PITCH_ROUNDS_ENABLED=true
bun "$HERE/rounds.mjs"
stop

step "4. No email attempted, existing data untouched"
mails=$(grep -ci "Failed to send\|Mail sent" "$WORK/server.log" || true)
echo "  mail attempts in the server log: $mails"
[ "$mails" = "0" ]
python3 "$HERE/snapshot.py" "$WORK/pb_data/data.db" "$WORK/after.json"
# teams: the checks change one team's challenge on purpose (any member, then
# refused once closed) — only through the tickets endpoint and the dashboard.
python3 "$HERE/snapshot.py" --compare "$WORK/before.json" "$WORK/after.json" mission_scans,mission_settings,teams

step "5. Migration down and up again, with data in"
# Four down: vr_scores (1900), pitch_rounds (1800), pitch_registrations (1700)
# and tickets (1600), the last four applied.
echo y | "${clean_env[@]}" "$WORK/pb" migrate down 4 --dir "$WORK/pb_data" >"$WORK/down.log" 2>&1
python3 "$HERE/snapshot.py" "$WORK/pb_data/data.db" "$WORK/down.json"
python3 -c "import json,sys; t=json.load(open('$WORK/down.json'))['_tickets_tables']; print('  tickets tables after down:', t); sys.exit(1 if t else 0)"
python3 "$HERE/snapshot.py" --compare "$WORK/after.json" "$WORK/down.json"
"${clean_env[@]}" "$WORK/pb" migrate up --dir "$WORK/pb_data" >"$WORK/up.log" 2>&1
python3 "$HERE/snapshot.py" "$WORK/pb_data/data.db" "$WORK/up.json"
python3 -c "import json,sys; t=json.load(open('$WORK/up.json'))['_tickets_tables']; print('  tickets tables after up again:', len(t)); sys.exit(0 if len(t) == 11 else 1)"
python3 "$HERE/snapshot.py" --compare "$WORK/down.json" "$WORK/up.json"

step "6. VR and presentations off"
serve
grep "tickets:" "$WORK/server.log" | sed 's/^/  /'
bun "$HERE/off.mjs"
stop

printf '\nALL TICKETS BACKEND CHECKS PASSED (the temporary database is deleted now)\n'
