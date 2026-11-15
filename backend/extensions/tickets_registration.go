package extensions

import (
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// The team's ticket to present, on Sunday until the last call: a team without
// one does not present. Any member asks for it, changes it or withdraws it while
// the window is open. One row per team
// in pitch_registrations; withdrawing deletes it.
//
// With PITCH_ROUNDS_ENABLED (off by default) the ticket also asks which side
// challenges the team opts for, zero, one or two. The answer is a field of
// the team's own row (pb_migrations/1790001500), which only staff may read,
// and goes with it when the ticket is withdrawn. Stored as the chosen ids
// joined with "--", in the same text column one side alone used to fill — no
// schema change needed for several. The column's own pattern only allows
// `[a-z0-9_-]`, which is also every side id's own pattern (sideIDPattern), so
// "--" is a safe separator unless a side id itself contains it — side ids are
// staff-typed and short, today just "tukey" and "tinybird".

var (
	errNoChallenge            = errors.New("no challenge")
	errUnknownSide            = errors.New("unknown side challenge")
	errEvaluationNameRequired = errors.New("evaluation team name required")
)

func pitchRoundsEnabled() bool { return EnvBool("PITCH_ROUNDS_ENABLED") }

// pitchAnswer is one team's answers, and who gave them last.
type pitchAnswer struct {
	pitchRequest
	By string `json:"by"`
	// Which submission to grade, for a team on the UPC Sostenible challenge.
	// Not gated by PITCH_ROUNDS_ENABLED — unlike pitchRequest, this is asked
	// for whether the side rounds are on or not.
	EvaluationTeamName string `json:"evaluationTeamName"`
	// The team's public repo, under "Submissions". Also not gated by
	// PITCH_ROUNDS_ENABLED.
	RepoURL string `json:"repoUrl"`
}

// loadPitchAnswers is every ticket's answers, by team. A ticket asked for with
// the rounds off has none, and no `By`: the card then names who asked for it.
func loadPitchAnswers(app core.App) map[string]pitchAnswer {
	answers := map[string]pitchAnswer{}
	rows, err := app.FindAllRecords("pitch_registrations")
	if err != nil {
		return answers
	}
	for _, row := range rows {
		answers[row.GetString("team")] = answerOf(row)
	}
	return answers
}

func answerOf(row *core.Record) pitchAnswer {
	return pitchAnswer{
		pitchRequest:       pitchRequest{Sides: splitSides(row.GetString("side_challenge"))},
		By:                 row.GetString("updated_by"),
		EvaluationTeamName: row.GetString("evaluation_team_name"),
		RepoURL:            row.GetString("repo_url"),
	}
}

func setAnswer(row *core.Record, r pitchRequest, by string) {
	row.Set("side_challenge", strings.Join(r.Sides, "--"))
	row.Set("updated_by", by)
}

// splitSides reads back what setAnswer joined with "--". "" (no sides) is
// nil, never [""].
func splitSides(raw string) []string {
	if raw == "" {
		return nil
	}
	return strings.Split(raw, "--")
}

// loadSideChallenges: staff's list for the day if they saved one, else the
// defaults in tickets_rules.go.
func loadSideChallenges(app core.App) []sideChallenge {
	sides := slices.Clone(sideChallengeDefaults)
	loadSetting(app, "side_challenges", &sides)
	return sides
}

// registrationOpen: whether teams may sign up or withdraw right now.
func registrationOpen(app core.App, now time.Time) bool {
	return pitchWindowOpen(loadWindowSettings(app, "registration").Manual, registrationOpensAt, registrationHardCloseAt, now)
}

func findRegistration(app core.App, team string) *core.Record {
	row, err := app.FindFirstRecordByData("pitch_registrations", "team", team)
	if err != nil {
		return nil
	}
	return row
}

// registeredTeams is every team that signed up, for the draw.
func registeredTeams(app core.App) (map[string]bool, error) {
	rows, err := app.FindAllRecords("pitch_registrations")
	if err != nil {
		return nil, err
	}
	out := make(map[string]bool, len(rows))
	for _, r := range rows {
		out[r.GetString("team")] = true
	}
	return out, nil
}

// needsEvaluationName: whether the ticket also asks which exact repo/team to
// grade — UPC Sostenible or Tinybird as the team's main challenge, or
// Tinybird among its side challenges (several people created their own
// GitHub team for the same submission, on either).
func needsEvaluationName(mainChallenge string, sides []string, allSides []sideChallenge) bool {
	if isUpcSostenibleChallenge(mainChallenge) || isTinybirdName(mainChallenge) {
		return true
	}
	for _, id := range sides {
		if i := slices.IndexFunc(allSides, func(s sideChallenge) bool { return s.ID == id }); i >= 0 &&
			isTinybirdName(allSides[i].Name) {
			return true
		}
	}
	return false
}

// registrationView is the team's part of pitch/me before the order is out.
func registrationView(app core.App, team *core.Record, now time.Time) map[string]any {
	mainChallenge := challengeNameByID(app, team.GetString("challenge"))
	allSides := loadSideChallenges(app)
	view := map[string]any{
		"open":                registrationOpen(app, now),
		"opensAt":             iso(registrationOpensAt),
		"closesAt":            iso(registrationClosesAt),
		"registered":          false,
		"by":                  nil,
		"rounds":              false,
		"request":             nil,
		"sides":               []map[string]string{},
		"needsEvaluationName": needsEvaluationName(mainChallenge, nil, allSides),
		"evaluationTeamName":  "",
		"repoUrl":             "",
	}
	rounds := pitchRoundsEnabled()
	if rounds {
		view["rounds"] = true
		sides := []map[string]string{}
		for _, s := range allSides {
			sides = append(sides, map[string]string{"id": s.ID, "name": s.Name})
		}
		view["sides"] = sides
	}
	if row := findRegistration(app, team.Id); row != nil {
		view["registered"] = true
		answer := answerOf(row)
		by := row.GetString("registered_by")
		if answer.By != "" {
			by = answer.By
		}
		if rounds {
			view["request"] = requestJSON(answer.pitchRequest)
			view["needsEvaluationName"] = needsEvaluationName(mainChallenge, answer.Sides, allSides)
		}
		view["evaluationTeamName"] = answer.EvaluationTeamName
		view["repoUrl"] = answer.RepoURL
		view["by"] = attendeeName(app, by)
	}
	return view
}

func requestJSON(r pitchRequest) map[string]any {
	sides := r.Sides
	if sides == nil {
		sides = []string{}
	}
	return map[string]any{"sides": sides}
}

// requestBody is a ticket's answers as the screens send them: no sides is an
// empty or missing list, never null entries.
type requestBody struct {
	Sides []string `json:"sides"`
}

func (b requestBody) request() pitchRequest {
	return pitchRequest{Sides: b.Sides}
}

// registerPitch asks for the team's ticket, changes its answers or withdraws
// it, for any member while open. Asking for what is already so changes nothing.
// With `expect`, a ticket another member changed since this one's screen loaded
// is refused ("changed").
func registerPitch(re *core.RequestEvent) error {
	uid := re.Auth.Id
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants can sign up", nil)
	}
	var body struct {
		Register bool         `json:"register"`
		Request  *requestBody `json:"request"`
		// Which submission to grade, for a team on the UPC Sostenible
		// challenge. Not gated by the side rounds, unlike Request.
		EvaluationTeamName *string `json:"evaluationTeamName"`
		// The team's public repo, under "Submissions". Also not gated by the
		// side rounds.
		RepoURL *string `json:"repoUrl"`
		// The ticket shows the challenge, fixed. A screen that sends another
		// one is trying to change it, and is refused (challenge-locked).
		Challenge *string `json:"challenge"`
		Expect    *struct {
			Registered         bool   `json:"registered"`
			EvaluationTeamName string `json:"evaluationTeamName"`
			RepoURL            string `json:"repoUrl"`
			requestBody
		} `json:"expect"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if tooSoon(uid) {
		return re.JSON(http.StatusTooManyRequests, map[string]string{"code": "too-fast"})
	}
	err := re.App.RunInTransaction(func(tx core.App) error {
		team := teamOf(tx, uid)
		if team == nil {
			return errNoTeam
		}
		if !registrationOpen(tx, time.Now()) {
			return errWindowClosed
		}
		if body.Challenge != nil && *body.Challenge != team.GetString("challenge") {
			return errChallengeLocked
		}
		existing := findRegistration(tx, team.Id)
		rounds := pitchRoundsEnabled()
		allSides := loadSideChallenges(tx)
		candidateSides := []string{}
		if existing != nil {
			candidateSides = answerOf(existing).Sides
		}
		if rounds && body.Request != nil {
			candidateSides = body.Request.Sides
		}
		needsEvalName := needsEvaluationName(challengeNameByID(tx, team.GetString("challenge")), candidateSides, allSides)
		newEvalName := ""
		if body.EvaluationTeamName != nil {
			newEvalName = strings.TrimSpace(*body.EvaluationTeamName)
		}
		currentEvalName := ""
		newRepoURL := ""
		if body.RepoURL != nil {
			newRepoURL = strings.TrimSpace(*body.RepoURL)
		}
		currentRepoURL := ""
		if existing != nil {
			currentEvalName = answerOf(existing).EvaluationTeamName
			currentRepoURL = answerOf(existing).RepoURL
		}
		if body.Register && needsEvalName && newEvalName == "" {
			return errEvaluationNameRequired
		}
		var current *pitchRequest
		if rounds {
			if existing != nil {
				r := answerOf(existing).pitchRequest
				current = &r
			}
		} else if existing != nil {
			current = &pitchRequest{}
		}
		if body.Expect != nil {
			seenRequest := body.Expect.request()
			if !rounds {
				seenRequest = pitchRequest{}
			}
			if pitchRequestChanged(body.Expect.Registered, seenRequest, current) {
				return errChanged
			}
			if existing != nil && body.Expect.EvaluationTeamName != currentEvalName {
				return errChanged
			}
			if existing != nil && body.Expect.RepoURL != currentRepoURL {
				return errChanged
			}
		}
		request := pitchRequest{}
		if rounds && body.Request != nil {
			request = body.Request.request()
			if pitchRequestProblem(request, allSides) != "" {
				return errUnknownSide
			}
		}
		// With the rounds on, the answers are saved on the ticket's row; a
		// withdrawal deletes the row, and the answers with it.
		action := "register"
		switch {
		case body.Register && existing != nil:
			requestSame := !rounds || sameRequest(*current, request)
			evalNameSame := newEvalName == currentEvalName
			repoURLSame := newRepoURL == currentRepoURL
			if requestSame && evalNameSame && repoURLSame {
				return nil
			}
			if rounds {
				setAnswer(existing, request, uid)
			}
			existing.Set("evaluation_team_name", newEvalName)
			existing.Set("repo_url", newRepoURL)
			existing.Set("updated_by", uid)
			if err := tx.Save(existing); err != nil {
				return err
			}
			return writeAudit(tx, auditEntry{
				User: uid, Action: "registration_change", TargetType: "pitch_slot", TargetID: team.Id,
				TargetLabel: teamName(team), Reason: "by a team member",
				Before: map[string]any{"request": current, "evaluationTeamName": currentEvalName, "repoUrl": currentRepoURL},
				After:  map[string]any{"request": request, "evaluationTeamName": newEvalName, "repoUrl": newRepoURL},
			})
		case !body.Register && existing == nil:
			return nil
		case body.Register:
			if team.GetString("challenge") == "" {
				return errNoChallenge
			}
			collection, err := tx.FindCollectionByNameOrId("pitch_registrations")
			if err != nil {
				return err
			}
			row := core.NewRecord(collection)
			row.Set("team", team.Id)
			row.Set("challenge", team.GetString("challenge"))
			row.Set("registered_by", uid)
			row.Set("evaluation_team_name", newEvalName)
			row.Set("repo_url", newRepoURL)
			if rounds {
				setAnswer(row, request, uid)
			}
			// Two members at once: the unique index on team keeps one row, and
			// the second request fails here and is answered as already done.
			if err := tx.Save(row); err != nil {
				return errors.Join(errSlotTaken, err)
			}
		default:
			action = "withdraw"
			if err := tx.Delete(existing); err != nil {
				return err
			}
		}
		var after any
		if rounds && body.Register {
			after = request
		}
		return writeAudit(tx, auditEntry{
			User: uid, Action: "registration_" + action, TargetType: "pitch_slot", TargetID: team.Id,
			TargetLabel: teamName(team), Reason: "by a team member", After: after,
		})
	})
	switch {
	case errors.Is(err, errNoTeam):
		return refuse(re, "no-team")
	case errors.Is(err, errWindowClosed):
		return refuse(re, "registration-closed")
	case errors.Is(err, errNoChallenge):
		return refuse(re, "no-challenge")
	case errors.Is(err, errChallengeLocked):
		return refuse(re, "challenge-locked")
	case errors.Is(err, errUnknownSide):
		return refuse(re, "unknown-side")
	case errors.Is(err, errEvaluationNameRequired):
		return refuse(re, "evaluation-name-required")
	case errors.Is(err, errChanged):
		return refuse(re, "changed")
	case errors.Is(err, errSlotTaken):
		// Another member signed the team up a moment earlier: it is done.
	case err != nil:
		return re.InternalServerError("Could not save the sign-up", err)
	}
	return pitchMe(re)
}
