#!/usr/bin/env bash
#
# End-to-end checks against a running stack (docker compose up, PB_DEV_SEED=true).
#
# These cover the rules that have to hold in the real server rather than in a
# unit test: collection API rules, Go hooks and the custom endpoints, exercised
# over HTTP the way the frontend calls them.
#
#   set -a && . ./.env && set +a && ./scripts/smoke.sh
#
# The seeded draft account is reset as it goes, so this can be run repeatedly.
# Run it with REGISTRATION_WAITLIST off: the review checks need a submitted
# form to land in the queue, not on the waitlist.

set -u

PB="${PB_URL:-http://localhost:8090}"
MAIL="${MAILPIT_URL:-http://localhost:8025}"
SUPERUSER_EMAIL="${PB_SUPERUSER_EMAIL:?set PB_SUPERUSER_EMAIL (source your .env)}"
SUPERUSER_PASSWORD="${PB_SUPERUSER_PASSWORD:?set PB_SUPERUSER_PASSWORD}"
DEV_PASSWORD="${PB_DEV_PASSWORD:-datathon123}"
# ADMIN_EMAILS may list several; the first one is the account we log in as.
STAFF_EMAIL="$(printf '%s' "${ADMIN_EMAILS:-staff@datathon.test}" | cut -d, -f1 | tr -d '[:space:]')"

pass=0
fail=0

check() { # check <label> <expected> <actual>
	if [ "$2" = "$3" ]; then
		echo "  PASS  $1"
		pass=$((pass + 1))
	else
		echo "  FAIL  $1 (expected '$2', got '$3')"
		fail=$((fail + 1))
	fi
}

# code <curl args...> -> prints the HTTP status, body left in /tmp/smoke-body.json
code() { curl -s -m 15 -o /tmp/smoke-body.json -w "%{http_code}" "$@"; }

# json <expr> -> evaluates the expression over the JSON on stdin.
#
# A body that does not hold what the expression asks for prints `ERR:<reason>`
# and exits non-zero, rather than writing a traceback to stderr and leaving
# stdout empty: a check that compares the output against a value must not pass
# just because the request 404'd and the key was never there to read.
json() {
	python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    print($1)
except Exception as exc:
    print('ERR:' + type(exc).__name__)
    sys.exit(1)
"
}

authenticate() { # authenticate <collection> <identity> <password>
	curl -s -m 15 -X POST "$PB/api/collections/$1/auth-with-password" \
		-H 'Content-Type: application/json' \
		-d "{\"identity\":\"$2\",\"password\":\"$3\"}"
}

SU=$(authenticate _superusers "$SUPERUSER_EMAIL" "$SUPERUSER_PASSWORD" | json 'd["token"]')
APPLICANT=$(authenticate users "draft@datathon.test" "$DEV_PASSWORD")
TOKEN=$(printf '%s' "$APPLICANT" | json 'd["token"]')
USER_ID=$(printf '%s' "$APPLICANT" | json 'd["record"]["id"]')
PROFILE_ID=$(curl -s -m 15 "$PB/api/collections/profiles/records?filter=uid='$USER_ID'" \
	-H "Authorization: $TOKEN" | json 'd["items"][0]["id"]')

# --- reset to a blank DRAFT application ------------------------------------
PENDING_ID=$(curl -s -m 15 "$PB/api/collections/users/records?filter=email='pending@datathon.test'" \
	-H "Authorization: $SU" | json 'd["items"][0]["id"]')

# forget_votes: clear every vote cast on the two accounts this script moves.
forget_votes() {
	for VOTE_ID in $(curl -s -m 15 "$PB/api/collections/review_votes/records?perPage=500&filter=applicant='$USER_ID'||applicant='$PENDING_ID'" \
		-H "Authorization: $SU" | json '" ".join(v["id"] for v in d["items"])'); do
		curl -s -m 15 -X DELETE "$PB/api/collections/review_votes/records/$VOTE_ID" -H "Authorization: $SU" -o /dev/null
	done
}
curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$PENDING_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"status":"PENDING"}' -o /dev/null
curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"status":"DRAFT"}' -o /dev/null
# The mail checks ask "has this been sent?", which a previous run would answer.
curl -s -m 15 -X DELETE "$MAIL/api/v1/messages" -o /dev/null
# Votes from a previous run would still be counted against the fresh application.
forget_votes
curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{
		"name":"","birthdate":"","gender":"","country":"","city":"","study_level":"",
		"email_academic":"","university":"","degree_raw":"","study_year":"","first_hackathon":"",
		"skill_level":"","motivation":"","shirt_size":"","heard_about":"","diet":[],
		"dietary_notes":"","accessibility_notes":"","privacy_accepted_at":"","consent_catering":false
	}' -o /dev/null

echo "SIGNUP"

# Participants arrive through OAuth2 only. Before users.createRule was set, an
# anonymous POST created an account with whatever status it named — a way past
# staff review, and a way to squat somebody else's address before they sign up.
check "an account cannot be created without OAuth2" 400 \
	"$(code -X POST "$PB/api/collections/users/records" -H 'Content-Type: application/json' \
		-d '{"email":"squatter@datathon.test","password":"12345678","passwordConfirm":"12345678","status":"VERIFIED"}')"

echo "REGISTRATION RULES"

check "incomplete application is refused" 400 \
	"$(code -X POST "$PB/api/applications/submit" -H "Authorization: $TOKEN")"

# Submitting has exactly one door. A participant cannot move their own status by
# editing the record, whichever value they aim at — including PENDING, which the
# endpoint above is the only way to reach.
check "applicant cannot self-verify" 403 \
	"$(code -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"status":"VERIFIED"}')"

check "applicant cannot PATCH their own status to PENDING either" 403 \
	"$(code -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"status":"PENDING"}')"

check "under-16 birthdate is refused" 400 \
	"$(code -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"birthdate":"2011-05-01 00:00:00.000Z"}')"

curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' -d '{
		"name":"Anna Puig","birthdate":"2002-03-14 00:00:00.000Z","gender":"WOMAN","country":"ES",
		"city":"Barcelona","study_level":"GRAU","university":"UPC",
		"email_academic":"anna@estudiantat.upc.edu","study_year":"3",
		"degree_raw":"Ciencia i Enginyeria de Dades","first_hackathon":"YES",
		"skill_level":"Intermediate","motivation":"I want to learn.","shirt_size":"M",
		"heard_about":"UNIVERSITY","privacy_accepted_at":"2020-01-01 00:00:00.000Z"
	}' -o /tmp/smoke-profile.json

check "degree free-text is normalised on save" DATA_AI \
	"$(json 'd["degree_field"]' < /tmp/smoke-profile.json)"
check "privacy policy version is stamped" 1 \
	"$(json 'd["privacy_version"]' < /tmp/smoke-profile.json)"
check "privacy acceptance cannot be backdated" True \
	"$(json 'not d["privacy_accepted_at"].startswith("2020")' < /tmp/smoke-profile.json)"

curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' -d '{"diet":["VEGAN"]}' -o /dev/null
check "dietary need without catering consent blocks submission" 400 \
	"$(code -X POST "$PB/api/applications/submit" -H "Authorization: $TOKEN")"

curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' -d '{"consent_catering":true}' -o /dev/null
# A sixth-former or an FP student is not at a university, so they are not asked
# to pick one — they are asked for their school by name. Both halves are worth a
# check, because a rule that stops demanding a university has to start demanding
# something, or the field simply goes unanswered.
curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' \
	-d '{"study_level":"BATXILLERAT","university":"","university_other":"","email_academic":"","study_year":"2"}' \
	-o /dev/null
check "a sixth-former without a school name cannot submit" 400 \
	"$(code -X POST "$PB/api/applications/submit" -H "Authorization: $TOKEN")"

curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' -d '{"university_other":"Institut Jaume Balmes"}' -o /dev/null
check "a sixth-former submits with no university and no academic email" 200 \
	"$(code -X POST "$PB/api/applications/submit" -H "Authorization: $TOKEN")"

# Back to a university application in DRAFT, so everything below reads the same
# account the rest of this script expects.
curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"status":"DRAFT"}' -o /dev/null
curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' \
	-d '{"study_level":"GRAU","university":"UPC","university_other":"","email_academic":"anna@estudiantat.upc.edu","study_year":"3"}' \
	-o /dev/null

check "a complete application submits" 200 \
	"$(code -X POST "$PB/api/applications/submit" -H "Authorization: $TOKEN")"

check "an application cannot be submitted twice" 400 \
	"$(code -X POST "$PB/api/applications/submit" -H "Authorization: $TOKEN")"

check "submitting stamps the time it happened" yes \
	"$(curl -s -m 15 "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $TOKEN" |
		json '"yes" if d["submitted_at"] else "no"')"

# The queue is ordered by it, so writing it would be a way to the front.
check "a participant cannot move their own submission time" 403 \
	"$(code -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"submitted_at":"2020-01-01 00:00:00.000Z"}')"

# The form is also the profile editor, so a sent application must not be able to
# untick the consents it was sent with (keepSubmittedConsents).
code -X PATCH "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' -d '{"privacy_accepted_at":"","consent_catering":false}' >/dev/null
check "a sent application keeps its privacy acceptance" yes \
	"$(curl -s -m 15 "$PB/api/collections/profiles/records/$PROFILE_ID" -H "Authorization: $TOKEN" |
		json '"yes" if d["privacy_accepted_at"] and d["privacy_version"] else "no"')"

# mailed <address> <subject fragment> -> "yes" when mailpit holds such a message.
# Both go through the environment: a subject like "You're in" would otherwise
# end the quoted string it is spliced into.
mailed() {
	curl -s -m 15 "$MAIL/api/v1/messages?limit=200" | TO="$1" SUBJECT="$2" \
		json '"yes" if any(any(t["Address"] == __import__("os").environ["TO"] for t in m["To"]) and __import__("os").environ["SUBJECT"] in m["Subject"] for m in d["messages"]) else "no"'
}

echo "STAFF REVIEW"

OTP_ID=$(curl -s -m 20 -X POST "$PB/api/collections/admins/request-otp" \
	-H 'Content-Type: application/json' -d "{\"email\":\"$STAFF_EMAIL\"}" | json 'd["otpId"]')
sleep 2
MESSAGE_ID=$(curl -s -m 15 "$MAIL/api/v1/messages" | json '[m["ID"] for m in d["messages"] if "OTP" in m["Subject"]][0]')
OTP=$(curl -s -m 15 "$MAIL/api/v1/message/$MESSAGE_ID" |
	python3 -c 'import sys,json,re;print(re.search(r"password is: <strong>([A-Za-z0-9]+)</strong>", json.load(sys.stdin)["HTML"]).group(1))')
STAFF=$(curl -s -m 15 -X POST "$PB/api/collections/admins/auth-with-otp" \
	-H 'Content-Type: application/json' -d "{\"otpId\":\"$OTP_ID\",\"password\":\"$OTP\"}" | json 'd["token"]')

check "staff cannot PATCH a participant directly" 404 \
	"$(code -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $STAFF" \
		-H 'Content-Type: application/json' -d '{"status":"VERIFIED"}')"

# vote <applicant id> <vote> [token] -> HTTP code. An empty vote takes it back.
vote() { code -X POST "$PB/api/applications/$1/vote" -H "Authorization: ${3:-$STAFF}" \
	-H 'Content-Type: application/json' -d "{\"vote\":\"$2\"}"; }
status_of() { curl -s -m 15 "$PB/api/collections/users/records/$1" -H "Authorization: $SU" | json 'd["status"]'; }

check "a participant cannot vote" 403 "$(vote "$USER_ID" FOR "$TOKEN")"
check "an invalid vote is refused" 400 "$(vote "$USER_ID" NONSENSE)"
check "a status is not a vote" 400 "$(vote "$USER_ID" VERIFIED)"

# Votes are written by the endpoint alone, because it moves the pool with them.
check "votes cannot be written directly, even by staff" 403 \
	"$(code -X POST "$PB/api/collections/review_votes/records" -H "Authorization: $STAFF" \
		-H 'Content-Type: application/json' -d "{\"applicant\":\"$USER_ID\",\"vote\":\"FOR\"}")"

check "a participant cannot read the votes" 0 \
	"$(curl -s -m 15 "$PB/api/collections/review_votes/records" -H "Authorization: $TOKEN" | json 'd["totalItems"]')"

check "staff vote for" 200 "$(vote "$USER_ID" FOR)"
check "the vote comes back counted" "1 0 FOR" "$(json "' '.join(str(d[k]) for k in ('for', 'against', 'vote'))" </tmp/smoke-body.json)"
check "a lone vote for parks an acceptance" ACCEPTED "$(status_of "$USER_ID")"
check "nothing is mailed while a decision is parked" no "$(mailed draft@datathon.test "tens plaça")"

# A vote is its caster's to change until the batch goes out.
check "a vote can carry a note" "strong motivation" \
	"$(code -X POST "$PB/api/applications/$USER_ID/vote" -H "Authorization: $STAFF" \
		-H 'Content-Type: application/json' -d '{"vote":"FOR","note":"  strong motivation "}' >/dev/null; json 'd["note"]' </tmp/smoke-body.json)"
check "a vote can be changed" 200 "$(vote "$USER_ID" AGAINST)"
check "changing the vote keeps its note" "strong motivation" "$(json 'd["note"]' </tmp/smoke-body.json)"
check "a lone vote against parks a refusal" DECLINED "$(status_of "$USER_ID")"
check "a vote can be taken back" 200 "$(vote "$USER_ID" "")"
check "with no votes left the application is back in the queue" PENDING "$(status_of "$USER_ID")"

# The waitlist (waitlist.go). The switch itself is the environment's, so this
# reads it rather than flipping it, and parks the applicant there by hand.
check "anyone can ask whether registration has gone to the waitlist" 200 "$(code "$PB/api/registration")"
check "the answer is a yes or a no, never a count" '["waitlist"] bool' \
	"$(json '"%s %s" % (json.dumps(sorted(d)), type(d["waitlist"]).__name__)' </tmp/smoke-body.json)"
check "only a waitlisted application can be admitted" 400 \
	"$(code -X POST "$PB/api/applications/$USER_ID/admit" -H "Authorization: $STAFF")"
curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"status":"WAITLIST"}' -o /dev/null
check "a waitlisted application cannot be voted on" 400 "$(vote "$USER_ID" FOR)"
check "a participant cannot admit themselves" 403 \
	"$(code -X POST "$PB/api/applications/$USER_ID/admit" -H "Authorization: $TOKEN")"
check "staff admit an application from the waitlist" 200 \
	"$(code -X POST "$PB/api/applications/$USER_ID/admit" -H "Authorization: $STAFF")"
check "an admitted application joins the queue" PENDING "$(status_of "$USER_ID")"

# Park one of each, then send the batch.
vote "$USER_ID" FOR >/dev/null
vote "$PENDING_ID" AGAINST >/dev/null

check "a participant cannot dispatch the pool" 403 \
	"$(code -X POST "$PB/api/applications/dispatch" -H "Authorization: $TOKEN")"

check "a dispatch must name its pile" 400 \
	"$(code -X POST "$PB/api/applications/dispatch" -H "Authorization: $STAFF")"

check "only a parked pile can be sent" 400 \
	"$(code -X POST "$PB/api/applications/dispatch" -H "Authorization: $STAFF" \
		-H 'Content-Type: application/json' -d '{"pile":"PENDING"}')"

# A send runs in the background; wait_dispatch polls until it is done.
wait_dispatch() {
	for _ in $(seq 1 60); do
		[ "$(curl -s -m 15 "$PB/api/applications/dispatch" -H "Authorization: $STAFF" | json 'd and d["running"]')" = "False" ] && return
		sleep 1
	done
}

check "staff start sending the accepted pile" 202 \
	"$(code -X POST "$PB/api/applications/dispatch" -H "Authorization: $STAFF" \
		-H 'Content-Type: application/json' -d '{"pile":"ACCEPTED"}')"
check "the send reports its size" 1 "$(json 'd["total"]' </tmp/smoke-body.json)"
wait_dispatch

check "sending one pile leaves the other parked" DECLINED "$(status_of "$PENDING_ID")"

check "staff start sending the declined pile" 202 \
	"$(code -X POST "$PB/api/applications/dispatch" -H "Authorization: $STAFF" \
		-H 'Content-Type: application/json' -d '{"pile":"DECLINED"}')"
wait_dispatch
check "the finished send counts what went out" "1 0" \
	"$(curl -s -m 15 "$PB/api/applications/dispatch" -H "Authorization: $STAFF" | json "f'{d[\"sent\"]} {d[\"failed\"]}'")"

check "the acceptance became verified" VERIFIED \
	"$(curl -s -m 15 "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $SU" | json 'd["status"]')"

check "the refusal became rejected" REJECTED \
	"$(curl -s -m 15 "$PB/api/collections/users/records/$PENDING_ID" -H "Authorization: $SU" | json 'd["status"]')"

check "a sent decision cannot be sent again on its own" 400 \
	"$(code -X POST "$PB/api/applications/$USER_ID/dispatch" -H "Authorization: $STAFF")"

check "a participant cannot send a decision" 403 \
	"$(code -X POST "$PB/api/applications/$USER_ID/dispatch" -H "Authorization: $TOKEN")"

check "a sent decision cannot be voted on again" 400 "$(vote "$USER_ID" AGAINST)"

# The decision is only half of a review: the applicant has to hear about it, and
# now hears exactly once, when the batch goes out.
sleep 2
check "an approved applicant is told they are in" yes "$(mailed draft@datathon.test "tens plaça")"
check "a turned-down applicant hears too" yes "$(mailed pending@datathon.test "sobre la teva inscripció")"

echo "ATTENDANCE"

VERIFIED_RECORD=$(authenticate users "verified@datathon.test" "$DEV_PASSWORD")
VERIFIED=$(printf '%s' "$VERIFIED_RECORD" | json 'd["token"]')
VERIFIED_ID=$(printf '%s' "$VERIFIED_RECORD" | json 'd["record"]["id"]')

# Attendance has a unique index on the participant, so an earlier run would make
# the first scan below report "already confirmed". Clear it first.
for record in $(curl -s -m 15 "$PB/api/collections/attendance/records?filter=uid='$VERIFIED_ID'" \
	-H "Authorization: $SU" | json '" ".join(i["id"] for i in d["items"])'); do
	curl -s -m 15 -X DELETE "$PB/api/collections/attendance/records/$record" -H "Authorization: $SU" -o /dev/null
done

QR=$(curl -s -m 15 "$PB/api/attendance/qr-token" -H "Authorization: $VERIFIED" | json 'd["token"]')

OUTSIDER=$(authenticate users "pending@datathon.test" "$DEV_PASSWORD" | json 'd["token"]')
OUTSIDER_ID=$(authenticate users "pending@datathon.test" "$DEV_PASSWORD" | json 'd["record"]["id"]')
check "an unverified participant has no entry QR" 403 \
	"$(code "$PB/api/attendance/qr-token" -H "Authorization: $OUTSIDER")"

check "first scan records attendance" confirmed \
	"$(curl -s -m 15 -X POST "$PB/api/attendance/confirm/$QR" -H "Authorization: $STAFF" | json 'd["status"]')"
check "a repeated scan is deduplicated" "already confirmed" \
	"$(curl -s -m 15 -X POST "$PB/api/attendance/confirm/$QR" -H "Authorization: $STAFF" | json 'd["status"]')"
check "a forged token is rejected" 403 \
	"$(code -X POST "$PB/api/attendance/confirm/eyJhbGciOiJIUzI1NiJ9.eyJ1aWQiOiJ4In0.bogus" -H "Authorization: $STAFF")"

# --- teams, participation and invitations -----------------------------------
echo "TEAMS AND PARTICIPATION"

VERIFIED_PROFILE=$(curl -s -m 15 "$PB/api/collections/profiles/records?filter=uid='$VERIFIED_ID'" \
	-H "Authorization: $VERIFIED" | json 'd["items"][0]["id"]')

# A previous run leaves a team and a declaration behind; both decide what the
# checks below are allowed to do.
for record in $(curl -s -m 15 "$PB/api/collections/teams/records?perPage=200" \
	-H "Authorization: $SU" | json '" ".join(i["id"] for i in d["items"])'); do
	curl -s -m 15 -X DELETE "$PB/api/collections/teams/records/$record" -H "Authorization: $SU" -o /dev/null
done
curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$VERIFIED_PROFILE" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"participation":"","participation_name":""}' -o /dev/null

# Nobody competes alone: somebody without a team is paired up on the day, so the
# mode no longer asks for a name to compete under.
check "entering without a team needs no name" 200 \
	"$(code -X PATCH "$PB/api/collections/profiles/records/$VERIFIED_PROFILE" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d '{"participation":"SOLO","participation_name":""}')"

# RANDOM was a second way to say the same thing, for a placement the organisers
# do not run. The schema no longer offers it and the hook no longer accepts it.
check "the random placement mode is gone" 400 \
	"$(code -X PATCH "$PB/api/collections/profiles/records/$VERIFIED_PROFILE" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d '{"participation":"RANDOM"}')"

check "a participant may enter without a team" 200 \
	"$(code -X PATCH "$PB/api/collections/profiles/records/$VERIFIED_PROFILE" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d '{"participation":"SOLO"}')"

check "no founding a team while entered alone" 400 \
	"$(code -X POST "$PB/api/collections/teams/records" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"name\":\"Nope\",\"leader\":\"$VERIFIED_ID\"}")"

curl -s -m 15 -X PATCH "$PB/api/collections/profiles/records/$VERIFIED_PROFILE" -H "Authorization: $VERIFIED" \
	-H 'Content-Type: application/json' -d '{"participation":"","participation_name":""}' -o /dev/null

check "undoing the declaration frees them to found one" 200 \
	"$(code -X POST "$PB/api/collections/teams/records" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"name\":\"Els Frikis\",\"leader\":\"$VERIFIED_ID\"}")"
cp /tmp/smoke-body.json /tmp/smoke-team.json
TEAM_ID=$(json 'd["id"]' < /tmp/smoke-team.json)

check "no entering alone while in a team" 400 \
	"$(code -X PATCH "$PB/api/collections/profiles/records/$VERIFIED_PROFILE" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d '{"participation":"SOLO","participation_name":"Anna"}')"

# A rule miss on update or delete answers 404, not 403, so that PocketBase never
# leaks whether the record exists. What matters is that the team is untouched.
curl -s -m 15 -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $TOKEN" \
	-H 'Content-Type: application/json' -d '{"name":"Hijacked"}' -o /dev/null
curl -s -m 15 -X DELETE "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $TOKEN" -o /dev/null

check "a stranger cannot rename or delete someone else's team" "Els Frikis" \
	"$(curl -s -m 15 "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $SU" | json 'd["name"]')"

# Teams form alongside the application: the registration form has a team step,
# so a draft may found one, and only somebody turned down may not. pending@ was
# turned down above, so it is walked through the states by hand here and put back.
set_status() { curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$OUTSIDER_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d "{\"status\":\"$1\"}" -o /dev/null; }
found_as_outsider() { code -X POST "$PB/api/collections/teams/records" -H "Authorization: $OUTSIDER" \
	-H 'Content-Type: application/json' -d "{\"name\":\"Early\",\"leader\":\"$OUTSIDER_ID\"}"; }

check "a turned-down applicant cannot found a team" 400 "$(found_as_outsider)"

set_status DRAFT
check "a draft can found a team while applying" 200 "$(found_as_outsider)"
curl -s -m 15 -X DELETE "$PB/api/collections/teams/records/$(json 'd["id"]' < /tmp/smoke-body.json)" \
	-H "Authorization: $SU" -o /dev/null

set_status PENDING
check "an applicant waiting on review can found a team" 200 "$(found_as_outsider)"
EARLY_ID=$(json 'd["id"]' < /tmp/smoke-body.json)

code "$PB/api/teams/mine/members" -H "Authorization: $OUTSIDER" > /dev/null
check "the roster says a waiting applicant is pending" pending \
	"$(json 'd["members"][0]["state"]' < /tmp/smoke-body.json)"

# A parked decision must not reach the team before it reaches the applicant.
set_status ACCEPTED
code "$PB/api/teams/mine/members" -H "Authorization: $OUTSIDER" > /dev/null
check "a parked acceptance still reads as pending in the roster" pending \
	"$(json 'd["members"][0]["state"]' < /tmp/smoke-body.json)"

curl -s -m 15 -X DELETE "$PB/api/collections/teams/records/$EARLY_ID" -H "Authorization: $SU" -o /dev/null
set_status REJECTED

check "a team cannot be founded with other people written in" 400 \
	"$(code -X POST "$PB/api/collections/teams/records" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d "{\"name\":\"Press gang\",\"leader\":\"$USER_ID\",\"team_members\":[\"$OUTSIDER_ID\"]}")"

# The code is the key to POST /api/teams/join/{code}, so a team is visible to
# the people on it and to staff, and to nobody else.
check "someone outside a team cannot list it or its code" 0 \
	"$(curl -s -m 15 "$PB/api/collections/teams/records" -H "Authorization: $TOKEN" | json 'd["totalItems"]')"

check "staff still see every team" 1 \
	"$(curl -s -m 15 "$PB/api/collections/teams/records" -H "Authorization: $STAFF" | json 'd["totalItems"]')"

check "a turned-down applicant cannot join with a code" 403 \
	"$(code -X POST "$PB/api/teams/join/$(json 'd["code"]' < /tmp/smoke-team.json)" -H "Authorization: $OUTSIDER")"

check "a team cannot be founded on someone else's behalf" 400 \
	"$(code -X POST "$PB/api/collections/teams/records" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d "{\"name\":\"Fake\",\"leader\":\"$VERIFIED_ID\"}")"

check "the leader may invite" 200 \
	"$(code -X POST "$PB/api/collections/team_invites/records" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"team\":\"$TEAM_ID\",\"email\":\"a@example.com\"}")"

check "a non-leader cannot invite to that team" 400 \
	"$(code -X POST "$PB/api/collections/team_invites/records" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d "{\"team\":\"$TEAM_ID\",\"email\":\"b@example.com\"}")"

check "the same address is not invited twice" 400 \
	"$(code -X POST "$PB/api/collections/team_invites/records" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"team\":\"$TEAM_ID\",\"email\":\"a@example.com\"}")"

for address in c d; do
	code -X POST "$PB/api/collections/team_invites/records" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"team\":\"$TEAM_ID\",\"email\":\"$address@example.com\"}" > /dev/null
done

# The whole point of POST /api/teams/join/{code}: teams.updateRule is scoped to
# the leader and existing members, so a newcomer editing the record directly is
# refused, and the endpoint is the only way in.
check "a newcomer cannot PATCH themselves into a team" 404 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d "{\"team_members\":[\"$USER_ID\"]}")"

check "a newcomer joins with the code" 200 \
	"$(code -X POST "$PB/api/teams/join/$(json 'd["code"]' < /tmp/smoke-team.json)" -H "Authorization: $TOKEN")"

check "joining twice is refused" 400 \
	"$(code -X POST "$PB/api/teams/join/$(json 'd["code"]' < /tmp/smoke-team.json)" -H "Authorization: $TOKEN")"

check "an unknown code is not found" 404 \
	"$(code -X POST "$PB/api/teams/join/zzzzz" -H "Authorization: $TOKEN")"

check "a team of four cannot invite a fifth" 400 \
	"$(code -X POST "$PB/api/collections/team_invites/records" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"team\":\"$TEAM_ID\",\"email\":\"e@example.com\"}")"

# GET /api/teams/mine/members is the only way a member sees their teammates:
# users and profiles are readable by their owner and by staff alone, and the
# route exists so that stays true. What matters is as much what it leaves out as
# that it answers, so the shape of the response is checked, not just the status.
check "a member reads their own team's roster" 200 \
	"$(code "$PB/api/teams/mine/members" -H "Authorization: $TOKEN")"

check "the roster holds the leader and the member" 2 \
	"$(json 'len(d["members"])' < /tmp/smoke-body.json)"

check "the roster reports each member's state" "verified verified" \
	"$(json '" ".join(m["state"] for m in d["members"])' < /tmp/smoke-body.json)"

# "none" rather than "" so the check cannot pass on a body that has no roster in
# it at all: a 404 or a 500 answers ERR:KeyError, an empty list answers "empty",
# and only a real roster with no email-shaped key in it answers "none".
check "the roster carries no email address" "none" \
	"$(json '" ".join(k for m in d["members"] for k in m if "email" in k.lower()) or ("none" if d["members"] else "empty")' < /tmp/smoke-body.json)"

# The leader is on the roster once, and cannot be listed twice. Adding themselves
# to team_members is a save teams.updateRule allows and checkUserNotInTeam does
# not catch (it excludes the team being edited), so it is refused by name — and
# the roster de-duplicates regardless, because a repeated id throws in the
# facepile and takes the whole card down with it.
check "the leader cannot also be listed as a member" 400 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"team_members\":[\"$USER_ID\",\"$VERIFIED_ID\"]}")"

code "$PB/api/teams/mine/members" -H "Authorization: $TOKEN" > /dev/null
check "the roster still holds each person once" 2 \
	"$(json 'len(d["members"]) if len({m["id"] for m in d["members"]}) == len(d["members"]) else "duplicated"' < /tmp/smoke-body.json)"

check "someone outside the team gets no roster" 404 \
	"$(code "$PB/api/teams/mine/members" -H "Authorization: $OUTSIDER")"

check "the roster is refused without authentication" 401 \
	"$(code "$PB/api/teams/mine/members")"

# teams.updateRule lets members through because a member must be able to leave;
# checkTeamEdit is what stops them doing anything else.
check "a member cannot make themselves leader" 403 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d "{\"leader\":\"$USER_ID\"}")"

check "a member cannot rename the team" 403 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"name":"Mine now"}')"

check "the team's code cannot be changed" 403 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d '{"code":"abcde"}')"

check "a member can leave" 200 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"team_members":[]}')"

check "the leader cannot write somebody into the team" 400 \
	"$(code -X PATCH "$PB/api/collections/teams/records/$TEAM_ID" -H "Authorization: $VERIFIED" \
		-H 'Content-Type: application/json' -d "{\"team_members\":[\"$USER_ID\"]}")"

echo "REMINDER AND WITHDRAWAL"

curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"status":"VERIFIED","reminded_at":""}' -o /dev/null
curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$VERIFIED_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"reminded_at":""}' -o /dev/null

# The reminder only exists while REMINDER_ENABLED is on (reminder.go).
if [ "$(code "$PB/api/announcements/reminder" -H "Authorization: $STAFF")" = 404 ]; then
	echo "  SKIP  reminder checks: REMINDER_ENABLED is off"
else
	check "a participant cannot read the reminder counts" 403 \
		"$(code "$PB/api/announcements/reminder" -H "Authorization: $TOKEN")"
	check "a participant cannot send the reminder" 403 \
		"$(code -X POST "$PB/api/announcements/reminder" -H "Authorization: $TOKEN")"
	check "staff start the reminder" 202 \
		"$(code -X POST "$PB/api/announcements/reminder" -H "Authorization: $STAFF")"
	sleep 3
	check "the reminder reaches somebody with a place" yes "$(mailed verified@datathon.test "ens veiem aviat")"
	check "once sent, nobody with a place is left to remind" 0 \
		"$(code "$PB/api/announcements/reminder" -H "Authorization: $STAFF" >/dev/null; json 'd["pending"]' </tmp/smoke-body.json)"
	check "sending again mails nobody twice" 0 \
		"$(code -X POST "$PB/api/announcements/reminder" -H "Authorization: $STAFF" >/dev/null; json 'd["total"]' </tmp/smoke-body.json)"
	sleep 1
fi

check "somebody with a place can give it up" 200 \
	"$(code -X POST "$PB/api/applications/withdraw" -H "Authorization: $TOKEN")"
check "giving it up is recorded" WITHDRAWN "$(status_of "$USER_ID")"
check "a place cannot be given up twice" 400 \
	"$(code -X POST "$PB/api/applications/withdraw" -H "Authorization: $TOKEN")"
check "withdrawing is refused without an account" 401 \
	"$(code -X POST "$PB/api/applications/withdraw")"
check "somebody who withdrew cannot found a team" 400 \
	"$(code -X POST "$PB/api/collections/teams/records" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d "{\"name\":\"Back again\",\"leader\":\"$USER_ID\"}")"
sleep 2
check "the person who withdrew is told" yes "$(mailed draft@datathon.test "has renunciat")"
if [ -n "${CONTACT_EMAIL:-}" ]; then
	check "the registrations inbox is told who left" yes "$(mailed "$CONTACT_EMAIL" "ha renunciat a la plaça")"
fi

echo "WITHDRAWALS STAFF RECORD, AND WHAT THEY DO TO A TEAM"

users_patch() { # users_patch <id> <json>
	curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$1" -H "Authorization: $SU" \
		-H 'Content-Type: application/json' -d "$2" -o /dev/null
}
user_field() { # user_field <id> <field>
	curl -s -m 15 "$PB/api/collections/users/records/$1" -H "Authorization: $SU" | json "d['$2']"
}
for record in $(curl -s -m 15 "$PB/api/collections/teams/records?perPage=200" \
	-H "Authorization: $SU" | json '" ".join(i["id"] for i in d["items"])'); do
	curl -s -m 15 -X DELETE "$PB/api/collections/teams/records/$record" -H "Authorization: $SU" -o /dev/null
done
users_patch "$USER_ID" '{"status":"VERIFIED","withdrawn_at":"","withdrawn_from":"","withdrawn_by":""}'
users_patch "$PENDING_ID" '{"status":"PENDING"}'
users_patch "$VERIFIED_ID" '{"status":"VERIFIED"}'
HANDOVER_TEAM=$(curl -s -m 15 -X POST "$PB/api/collections/teams/records" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' \
	-d "{\"name\":\"Handover\",\"leader\":\"$USER_ID\",\"team_members\":[\"$PENDING_ID\",\"$VERIFIED_ID\"]}" | json 'd["id"]')

check "a participant cannot record somebody else's withdrawal" 403 \
	"$(code -X POST "$PB/api/applications/$PENDING_ID/withdraw" -H "Authorization: $TOKEN")"
check "a participant cannot rewrite their own record of it" 403 \
	"$(code -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"withdrawn_by":"nobody"}')"
check "a participant cannot take themselves off a mailing" 403 \
	"$(code -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $TOKEN" \
		-H 'Content-Type: application/json' -d '{"reminded_at":"2026-01-01 00:00:00.000Z"}')"
check "staff record a withdrawal" 200 \
	"$(code -X POST "$PB/api/applications/$USER_ID/withdraw" -H "Authorization: $STAFF")"
check "it is the same withdrawal" WITHDRAWN "$(status_of "$USER_ID")"
check "it records what they held" VERIFIED "$(user_field "$USER_ID" withdrawn_from)"
check "it records who recorded it" "$STAFF_EMAIL" "$(user_field "$USER_ID" withdrawn_by)"
check "it records when" yes "$(user_field "$USER_ID" withdrawn_at | grep -q '^20' && echo yes || echo no)"
check "the team passes to somebody with a place, not the next in line" "$VERIFIED_ID" \
	"$(curl -s -m 15 "$PB/api/collections/teams/records/$HANDOVER_TEAM" -H "Authorization: $SU" | json 'd["leader"]')"
check "the rest stay on it" "$PENDING_ID" \
	"$(curl -s -m 15 "$PB/api/collections/teams/records/$HANDOVER_TEAM" -H "Authorization: $SU" | json '",".join(d["team_members"])')"
sleep 2
check "the teammates are told" yes "$(mailed pending@datathon.test "canvis a l'equip")"
check "and so is the new leader" yes "$(mailed verified@datathon.test "canvis a l'equip")"
check "a member leaving keeps the team" 200 \
	"$(code -X POST "$PB/api/applications/$PENDING_ID/withdraw" -H "Authorization: $STAFF")"
check "a leader on their own takes the team with them" 200 \
	"$(code -X POST "$PB/api/applications/$VERIFIED_ID/withdraw" -H "Authorization: $STAFF")"
check "and it is gone" 404 \
	"$(code "$PB/api/collections/teams/records/$HANDOVER_TEAM" -H "Authorization: $SU")"
users_patch "$USER_ID" '{"status":"DRAFT"}'
check "a draft has no place to withdraw from" 400 \
	"$(code -X POST "$PB/api/applications/$USER_ID/withdraw" -H "Authorization: $STAFF")"

echo "ANNOUNCEMENTS"

users_patch "$VERIFIED_ID" '{"status":"VERIFIED","reminded_at":""}'
if [ "$(code "$PB/api/announcements/reminder" -H "Authorization: $STAFF")" != 404 ]; then
	check "a participant cannot ask for a test of the reminder" 403 \
		"$(code -X POST "$PB/api/announcements/reminder/preview" -H "Authorization: $TOKEN")"
	check "staff get every version of the reminder" 6 \
		"$(code -X POST "$PB/api/announcements/reminder/preview" -H "Authorization: $STAFF" >/dev/null; json 'd["sent"]' </tmp/smoke-body.json)"
	check "a test goes to whoever asked" yes "$(mailed "$STAFF_EMAIL" "[Prova: sense equip]")"
	check "a test marks nobody as sent" 1 \
		"$(code "$PB/api/announcements/reminder" -H "Authorization: $STAFF" >/dev/null; json 'd["pending"]' </tmp/smoke-body.json)"
fi
if [ "$(code "$PB/api/announcements/draft" -H "Authorization: $STAFF")" = 404 ]; then
	echo "  SKIP  draft reminder checks: DRAFT_REMINDER_ENABLED is off"
else
	users_patch "$USER_ID" '{"draft_nudged_at":""}'
	check "a participant cannot send the draft reminder" 403 \
		"$(code -X POST "$PB/api/announcements/draft" -H "Authorization: $TOKEN")"
	check "staff get every version of the draft reminder" 3 \
		"$(code -X POST "$PB/api/announcements/draft/preview" -H "Authorization: $STAFF" >/dev/null; json 'd["sent"]' </tmp/smoke-body.json)"
	check "staff start the draft reminder" 202 \
		"$(code -X POST "$PB/api/announcements/draft" -H "Authorization: $STAFF")"
	sleep 3
	check "it reaches somebody with an unsent form" yes "$(mailed draft@datathon.test "encara no està enviada")"
	check "nobody is left to remind" 0 \
		"$(code "$PB/api/announcements/draft" -H "Authorization: $STAFF" >/dev/null; json 'd["pending"]' </tmp/smoke-body.json)"
	check "it never goes twice" 0 \
		"$(code -X POST "$PB/api/announcements/draft" -H "Authorization: $STAFF" >/dev/null; json 'd["total"]' </tmp/smoke-body.json)"
	sleep 1
fi

# --- leave the stack as it was found ----------------------------------------
#
# The seeded accounts are named after the state they exist to demonstrate, and
# this run moved two of them on: draft@ was approved, pending@ was turned down.
# Someone walking through the app by hand right after a smoke run should find
# them where the docs say they are, so they go back. (Restarting the backend
# does the same thing — see applyDevelopmentAccess in bootstrap.go.)
for pair in "$USER_ID:DRAFT" "$PENDING_ID:PENDING" "$VERIFIED_ID:VERIFIED"; do
	curl -s -m 15 -X PATCH "$PB/api/collections/users/records/${pair%:*}" -H "Authorization: $SU" \
		-H 'Content-Type: application/json' -d "{\"status\":\"${pair#*:}\"}" -o /dev/null
done
# A draft has not been submitted, so it has no submission time either, and
# nobody seeded has had the reminder.
curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$USER_ID" -H "Authorization: $SU" \
	-H 'Content-Type: application/json' -d '{"submitted_at":"","reminded_at":"","draft_nudged_at":"","withdrawn_at":"","withdrawn_from":"","withdrawn_by":""}' -o /dev/null
for record in "$PENDING_ID" "$VERIFIED_ID"; do
	curl -s -m 15 -X PATCH "$PB/api/collections/users/records/$record" -H "Authorization: $SU" \
		-H 'Content-Type: application/json' -d '{"reminded_at":"","withdrawn_at":"","withdrawn_from":"","withdrawn_by":""}' -o /dev/null
done
# Their votes go too, or pending@ would sit in the queue with a vote against.
forget_votes

for record in $(curl -s -m 15 "$PB/api/collections/teams/records?perPage=200" \
	-H "Authorization: $SU" | json '" ".join(i["id"] for i in d["items"])'); do
	curl -s -m 15 -X DELETE "$PB/api/collections/teams/records/$record" -H "Authorization: $SU" -o /dev/null
done

echo
echo "=== $pass passed, $fail failed ==="
[ "$fail" -eq 0 ]
