#!/usr/bin/env bash
#
# Runs the k6 load tests against a THROWAWAY PocketBase, in a network namespace
# whose only interface is loopback. Nothing here can reach production, Discord,
# Google or a mail host, because from inside there is no route to them.
#
#   K6_BIN=/path/to/k6 ./run.sh                   every test, about 40 minutes
#   K6_BIN=/path/to/k6 ./run.sh smoke             20 VUs, a couple of minutes
#   K6_BIN=/path/to/k6 ./run.sh 04-vr-turns,07-combined
#
# RESULTS_DIR (default results/<date>) keeps the figures; the database is deleted.
# CPUS (default 0,1) are the cores the server may use: deploy/README.md's VPS has 2.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
SELECT="${1:-full}"
: "${K6_BIN:?set K6_BIN to the k6 binary}"
CPUS="${CPUS:-0,1}"
PORT=18090
MOCK_PORT=18099
SMTP_PORT=18025

if [ -z "${K6_ISOLATED:-}" ]; then
	WORK="$(mktemp -d "${TMPDIR:-/tmp}/k6-simulacre.XXXXXX")"
	echo "== building in $WORK (network still available for go modules)"
	(cd "$ROOT/backend" && go build -o "$WORK/pb" .)
	# A second binary only for the Discord test: a copy of the sources where the
	# schedule can be moved to "now". The real sources are not changed.
	mkdir -p "$WORK/src"
	(cd "$ROOT/backend" && cp -r go.mod go.sum main.go extensions "$WORK/src/")
	cat >"$WORK/src/extensions/zz_simulacre_clock.go" <<'GO'
package extensions

import (
	"os"
	"strings"
	"time"
)

func init() {
	for _, pair := range strings.Split(os.Getenv("SIMULACRE_MISSIONS"), ",") {
		id, at, ok := strings.Cut(pair, "=")
		if !ok {
			continue
		}
		when, err := time.Parse(time.RFC3339, at)
		if err != nil {
			panic(err)
		}
		for i := range missionCatalog {
			if missionCatalog[i].ID == id {
				missionCatalog[i].ScheduledAt = when
			}
		}
	}
}
GO
	(cd "$WORK/src" && go build -o "$WORK/pb-clock" .)
	(cd "$HERE/mock" && go build -o "$WORK/mock" mock.go)
	cp -r "$ROOT/backend/pb_migrations" "$WORK/pb_migrations"
	RESULTS_DIR="${RESULTS_DIR:-$HERE/results/$(date +%Y%m%d-%H%M%S)}"
	mkdir -p "$RESULTS_DIR"
	export K6_BIN WORK RESULTS_DIR CPUS
	K6_ISOLATED=1 exec unshare -rn bash "$0" "$@"
fi

ip link set lo up
ulimit -n 65535
if curl -s -m 3 -o /dev/null https://discord.com/ || curl -s -m 3 -o /dev/null https://api.datathon.cat/; then
	echo "ABORT: this namespace can reach the internet"; exit 1
fi
echo "== isolated: discord.com and api.datathon.cat are unreachable from here"

cd "$WORK"
BASE="http://127.0.0.1:$PORT"
ENV_BASE=(env -i PATH=/usr/bin:/bin HOME="$WORK" TZ=UTC JWT_SECRET=simulacre-local
	VR_ENABLED=true PITCH_ENABLED=true PB_RATE_LIMITS=true PB_TRUSTED_PROXY_HEADERS=CF-Connecting-IP
	SMTP_HOST=127.0.0.1 "SMTP_PORT=$SMTP_PORT" SMTP_TLS=false MAIL_SENDER_ADDRESS=no-reply@datathon.test
	SMTP_SEND_INTERVAL_SECONDS=0)

PIDS=()
cleanup() {
	for pid in "${PIDS[@]:-}"; do [ -n "$pid" ] && kill "$pid" 2>/dev/null || true; done
	rm -rf "$WORK"
}
trap cleanup EXIT

echo "== migrating and seeding throwaway databases"
for seeded in 500 0; do
	"${ENV_BASE[@]}" "$WORK/pb" migrate up --dir "$WORK/tpl-$seeded/pb_data" >/dev/null 2>&1
	"${ENV_BASE[@]}" "$WORK/pb" superuser upsert su@datathon.test superprueba123 --dir "$WORK/tpl-$seeded/pb_data" >/dev/null 2>&1
	python3 "$HERE/seed.py" "$WORK/tpl-$seeded/pb_data/data.db" "$seeded"
done

json() { python3 -c "import json,sys; print(json.load(sys.stdin)$1)"; }

# run <name> <script> [SEED=500] [BIN=pb] [RULES=prod] [VENUE=0] [SRV_X=..] [K6_X=..]
run() {
	local name="$1" script="$2"; shift 2
	local seed=500 bin=pb rules=prod venue=0 srv=() k6env=()
	for arg in "$@"; do
		case "$arg" in
			SEED=*) seed="${arg#SEED=}" ;;
			BIN=*) bin="${arg#BIN=}" ;;
			RULES=*) rules="${arg#RULES=}" ;;
			VENUE=*) venue="${arg#VENUE=}" ;;
			SRV_*) srv+=("${arg#SRV_}") ;;
			K6_*) k6env+=(-e "${arg#K6_}") ;;
		esac
	done
	echo; echo "== $name (cpus $CPUS, seed $seed, rules $rules, venue ip $venue) $(date +%H:%M:%S)"
	local run="$WORK/run"
	rm -rf "$run"; mkdir -p "$run/app"
	cp -r "$WORK/tpl-$seed/pb_data" "$run/pb_data"
	cp -r "$WORK/pb_migrations" "$run/app/pb_migrations"

	taskset -c 2,3 "$WORK/mock" "$MOCK_PORT" >"$run/mock.log" 2>&1 &
	local mock=$!
	taskset -c 2,3 python3 "$ROOT/scripts/tickets/smtp_sink.py" "$SMTP_PORT" "$run/mailbox" >/dev/null 2>&1 &
	local sink=$!
	(cd "$run/app" && exec "${ENV_BASE[@]}" "${srv[@]+"${srv[@]}"}" taskset -c "$CPUS" "$WORK/$bin" serve "--http=127.0.0.1:$PORT" --dir "$run/pb_data") >"$run/server.log" 2>&1 &
	local server=$!
	PIDS=("$mock" "$sink" "$server")
	for _ in $(seq 1 60); do curl -sf -m 2 "$BASE/api/health" >/dev/null && break; sleep 1; done

	local su
	su=$(curl -sf -m 10 -H 'Content-Type: application/json' -d '{"identity":"su@datathon.test","password":"superprueba123"}' \
		"$BASE/api/collections/_superusers/auth-with-password" | json "['token']")
	curl -sf -m 10 -o /dev/null -X PATCH -H "Authorization: $su" -H 'Content-Type: application/json' "$BASE/api/collections/users" -d "{\"oauth2\":{\"enabled\":true,\"providers\":[{\"name\":\"google\",\"clientId\":\"simulacre\",\"clientSecret\":\"simulacre\",\"authURL\":\"http://127.0.0.1:$MOCK_PORT/oauth/auth\",\"tokenURL\":\"http://127.0.0.1:$MOCK_PORT/oauth/token\",\"userInfoURL\":\"http://127.0.0.1:$MOCK_PORT/oauth/userinfo\"}]}}"
	if [ "$rules" = proposed ]; then
		curl -sf -m 10 -o /dev/null -X PATCH -H "Authorization: $su" -H 'Content-Type: application/json' "$BASE/api/settings" \
			-d '{"rateLimits":{"enabled":true,"rules":[{"label":"*:auth","maxRequests":300,"duration":10},{"label":"*:create","maxRequests":300,"duration":5},{"label":"/api/batch","maxRequests":3,"duration":1},{"label":"/api/","maxRequests":3000,"duration":10}]}}'
	fi

	if [ "$rules" = signed-in-free ]; then
		# PocketBase refills a quota only after a full quiet interval, so a busy
		# shared IP runs dry whatever the number. Signed-in traffic gets no
		# general limit; guests and logins keep one, set far above the event's size.
		curl -sf -m 10 -o /dev/null -X PATCH -H "Authorization: $su" -H 'Content-Type: application/json' "$BASE/api/settings" \
			-d '{"rateLimits":{"enabled":true,"rules":[{"label":"*:auth","maxRequests":5000,"duration":10},{"label":"*:create","maxRequests":5000,"duration":5},{"label":"/api/batch","maxRequests":3,"duration":1},{"label":"/api/","audience":"@guest","maxRequests":3000,"duration":10}]}}'
	fi

	python3 "$HERE/sampler.py" "$server" "$RESULTS_DIR/$name.cpu.json" &
	local sampler=$!

	local rc=0
	(cd "$HERE" && env -i PATH=/usr/bin:/bin HOME="$WORK" K6_NO_USAGE_REPORT=true taskset -c 4-23 "$K6_BIN" run --quiet \
		-e "RESULTS_DIR=$RESULTS_DIR" -e "BASE_URL=$BASE" -e "MOCK_URL=http://127.0.0.1:$MOCK_PORT" -e "VENUE_IP=$venue" -e "RUN_NAME=$name" \
		"${SMOKE_ARGS[@]+"${SMOKE_ARGS[@]}"}" "${k6env[@]+"${k6env[@]}"}" "$script") >"$RESULTS_DIR/$name.k6.log" 2>&1 || rc=$?

	kill "$sampler" 2>/dev/null; wait "$sampler" 2>/dev/null || true
	# The queued mail keeps going after the requests stop.
	if [ "$name" = 11-publish-mail ]; then
		local before=-1 now=0
		while [ "$now" != "$before" ]; do before=$now; sleep 5; now=$(ls "$run/mailbox" 2>/dev/null | wc -l); done
	fi
	curl -s -m 5 "http://127.0.0.1:$MOCK_PORT/__stats" >"$RESULTS_DIR/$name.mock.json" || true
	kill "$server"; wait "$server" 2>/dev/null || true
	kill "$mock" "$sink" 2>/dev/null; wait "$mock" "$sink" 2>/dev/null || true
	PIDS=()
	python3 "$HERE/collect.py" "$run" "$RESULTS_DIR/$name.meta.json" "$rc" "$rules" "$venue" "$CPUS"
	echo "   k6 exit $rc (99 = some threshold crossed)"
}

want() { [ "$SELECT" = full ] || [ "$SELECT" = smoke ] || [[ ",$SELECT," == *",$1,"* ]]; }

# MAX_VUS, RAMP, HOLD and HOLD_COMBINED shrink a run; "smoke" is the shortest.
if [ "$SELECT" = smoke ]; then MAX_VUS=20 RAMP=4s HOLD=8s HOLD_COMBINED=8s; fi
SMOKE_ARGS=()
for knob in MAX_VUS RAMP HOLD HOLD_COMBINED; do
	if [ -n "${!knob:-}" ]; then SMOKE_ARGS+=(-e "$knob=${!knob}"); fi
done

want 01-login && run 01-login 01-login.js
want 02-portal-profile && run 02-portal-profile 02-portal-profile.js
want 03-missions && run 03-missions 03-missions.js
want 04-vr-turns && run 04-vr-turns 04-vr-turns.js
want 05-qr-door && run 05-qr-door 05-qr-door.js SEED=0
want 06-pitch && run 06-pitch 06-pitch.js
want 08-peak-same-slot && run 08-peak-same-slot 08-peak-same-slot.js
want 09-peak-auto-assign && run 09-peak-auto-assign 09-peak-auto-assign.js
want 07-combined && run 07-combined 07-combined.js SEED=0
want 07-combined-venue-default && run 07-combined-venue-default 07-combined.js SEED=0 VENUE=1 K6_HOLD_COMBINED="${HOLD_COMBINED:-90s}"
want 07-combined-venue-signed-in-free && run 07-combined-venue-signed-in-free 07-combined.js SEED=0 VENUE=1 RULES=signed-in-free K6_HOLD_COMBINED="${HOLD_COMBINED:-90s}"
want 07-combined-venue-proposed && run 07-combined-venue-proposed 07-combined.js SEED=0 VENUE=1 RULES=proposed K6_HOLD_COMBINED="${HOLD_COMBINED:-90s}"

if want 10-discord-herd; then
	# Two notices on consecutive minutes, each due at the cron's tick: the mock
	# accepts the first and refuses the second (429), like a busy Discord. The run
	# continues one more tick to see whether the refused notice is tried again.
	now=$(date +%s)
	t1=$(( (now + 100) / 60 * 60 + 60 ))
	t2=$(( t1 + 60 ))
	at() { date -u -d "@$(( $1 + 300 ))" +%Y-%m-%dT%H:%M:%SZ; }
	duration=$(( t2 + 75 - now ))
	run 10-discord-herd 10-discord-herd.js BIN=pb-clock K6_DURATION="${duration}s" \
		SRV_MISSIONS_NOTIFY_ENABLED=true "SRV_DISCORD_WEBHOOK_URL=http://127.0.0.1:$MOCK_PORT/api/webhooks/simulacre/token" \
		"SRV_SIMULACRE_MISSIONS=github=$(at "$t1"),xerrada1=$(at "$t2")"
fi

want 11-publish-mail && run 11-publish-mail 11-publish-mail.js SRV_PITCH_NOTIFY_ENABLED=true

python3 "$HERE/report.py" "$RESULTS_DIR" | tee "$RESULTS_DIR/RESULTS.md"
