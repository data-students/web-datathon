#!/usr/bin/env bash
#
# The presentation emails (phase T8), against a brand-new PocketBase in a
# temporary folder and a local SMTP sink that keeps every message in a folder
# and relays nothing. backend/pb_data is never touched; every address is
# @datathon.test; nothing leaves this machine.
#
#   ./scripts/tickets/test-notify.sh
#
# Needs go, bun and python3. Takes about two minutes (the retry runs on a
# one-minute timer).
#
#  A. Notifications off (the default): publish and move the queue -> 0 emails.
#  B. Dry run: 0 emails, 0 rows; who would be written to is only logged.
#  C. On: one email per confirmed member when the order is published, one per
#     member of a team that reaches one team ahead; never twice.
#  D. The sink goes down: the email is recorded as failed, and the next run of
#     the retry timer delivers it once the sink is back.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
WORK="$(mktemp -d /tmp/tickets-notify.XXXXXX)"
PORT="${PORT:-8092}"
SMTP_PORT_SINK="${SMTP_PORT_SINK:-2526}"
export PB_URL="http://127.0.0.1:$PORT"
SERVER=""
SINK=""

cleanup() {
	[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null && wait "$SERVER" 2>/dev/null || true
	[ -n "$SINK" ] && kill "$SINK" 2>/dev/null && wait "$SINK" 2>/dev/null || true
	rm -rf "$WORK"
}
trap cleanup EXIT

clean_env=(env -u SMTP_HOST -u SMTP_PORT -u SMTP_USERNAME -u SMTP_PASSWORD
	-u VR_ENABLED -u PITCH_ENABLED -u PITCH_NOTIFY_ENABLED -u PITCH_NOTIFY_DRY_RUN
	-u MISSIONS_NOTIFY_ENABLED -u ADMIN_EMAILS -u PB_DEV_SEED JWT_SECRET=prueba-local SMTP_SEND_INTERVAL_SECONDS=0)

serve() {
	# SMTP points at the local sink and nowhere else.
	"${clean_env[@]}" SMTP_HOST=127.0.0.1 SMTP_PORT="$SMTP_PORT_SINK" VR_ENABLED=true PITCH_ENABLED=true "$@" \
		"$WORK/pb" serve --http="127.0.0.1:$PORT" --dir "$WORK/pb_data" >"$WORK/server.log" 2>&1 &
	SERVER=$!
	for _ in $(seq 1 60); do
		curl -sf --max-time 2 "$PB_URL/api/health" >/dev/null && return 0
		sleep 1
	done
	echo "server did not start"; cat "$WORK/server.log"; exit 1
}
stop() { kill "$SERVER"; wait "$SERVER" 2>/dev/null || true; SERVER=""; }
sink() {
	python3 "$HERE/smtp_sink.py" "$SMTP_PORT_SINK" "$WORK/mailbox" >/dev/null 2>&1 &
	SINK=$!
	sleep 1
}
fresh() { rm -rf "$WORK/pb_data"; cp -r "$WORK/pb_data_clean" "$WORK/pb_data"; }
mails() { ls "$WORK/mailbox" 2>/dev/null | wc -l | tr -d ' '; }
rows() {
	python3 -c "import sqlite3; print(sqlite3.connect('$WORK/pb_data/data.db').execute(\"select count(*) from ticket_notifications where ${1:-1=1}\").fetchone()[0])"
}
expect() { # label actual wanted
	if [ "$2" = "$3" ]; then echo "PASS  $1 ($2)"; else echo "FAIL  $1: got $2, wanted $3"; exit 1; fi
}
step() { printf '\n== %s\n' "$1"; }

step "Build, migrate and seed a throwaway database in $WORK"
cd "$ROOT/backend"
go build -o "$WORK/pb" .
"${clean_env[@]}" "$WORK/pb" migrate up --dir "$WORK/pb_data" >"$WORK/migrate.log" 2>&1
"${clean_env[@]}" "$WORK/pb" superuser upsert su@datathon.test superprueba123 --dir "$WORK/pb_data" >/dev/null 2>&1
python3 "$HERE/seed.py" "$WORK/pb_data/data.db" --registered
cp -r "$WORK/pb_data" "$WORK/pb_data_clean"
sink

step "A. Notifications off"
serve
bun "$HERE/notify.mjs" setup
bun "$HERE/notify.mjs" advance
sleep 3
stop
expect "emails with notifications off" "$(mails)" 0
expect "rows with notifications off" "$(rows)" 0

step "B. Dry run"
fresh
serve PITCH_NOTIFY_ENABLED=true PITCH_NOTIFY_DRY_RUN=true
bun "$HERE/notify.mjs" setup
bun "$HERE/notify.mjs" advance
sleep 3
stop
expect "emails in a dry run" "$(mails)" 0
expect "rows in a dry run" "$(rows)" 0
expect "people the dry run would have written to" "$(grep -c 'would email' "$WORK/server.log")" 39

step "C. On, against the local sink"
fresh
serve PITCH_NOTIFY_ENABLED=true
bun "$HERE/notify.mjs" setup
sleep 3
expect "published: one per confirmed member of the 11 teams with a turn" "$(mails)" 33
bun "$HERE/notify.mjs" advance
sleep 3
expect "one team ahead: two teams reached it, three members each" "$(rows "kind='ahead1'")" 6
bun "$HERE/notify-edge.mjs" again
sleep 3
expect "a team reaching one-left again gets no second email (one new team did)" "$(rows "kind='ahead1'")" 9
expect "every email sent, none twice" "$(rows "status='sent'")" "$(mails)"
outside="$(grep -h "^X-Sink-To" "$WORK"/mailbox/*.eml | grep -vc "@datathon.test" || true)"
expect "recipients outside the @datathon.test test accounts" "$outside" 0

step "D. The sink goes down, then the retry delivers"
kill "$SINK"; wait "$SINK" 2>/dev/null || true; SINK=""
bun "$HERE/notify-edge.mjs" next
sleep 3
expect "failed while the sink is down" "$(rows "status='failed'")" 3
before="$(mails)"
sink
for _ in $(seq 1 45); do [ "$(rows "status='failed'")" = "0" ] && break; sleep 2; done
expect "failed after the retry timer" "$(rows "status='failed'")" 0
expect "delivered by the retry" "$(( $(mails) - before ))" 3
stop

printf '\nALL NOTIFICATION CHECKS PASSED (the temporary database and mailbox are deleted now)\n'
