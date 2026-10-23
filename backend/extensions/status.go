package extensions

// The stages of a `users.status` value, mirroring the select values in the
// schema (see 1786722305_registration_form.js and 1790000500_users_decision_pool.js).
//
// DRAFT is an account with no submitted form yet. PENDING is submitted and
// waiting for somebody to look at it.
//
// ACCEPTED and DECLINED are decisions that have been *made* and not yet *sent*.
// Staff work through the queue over weeks, and everyone has to hear on the same
// day, so a decision parks here until the batch goes out. Nothing about the
// applicant changes while it does: the portal treats these exactly as PENDING,
// no mail leaves, and staff can change their mind or put somebody back in the
// queue right up until they press send. That reversibility is the whole point
// of the pair existing.
//
// VERIFIED and REJECTED are the same two decisions once they have been sent.
// They are terminal, and they are the only two the applicant ever sees.
//
// WAITLIST is a complete application submitted after the places ran out (see
// waitlist.go). It is not in the review queue and cannot be voted on: it waits
// until a place frees up and staff move it to PENDING, after which it is an
// application like any other.
//
// WITHDRAWN is somebody who gave up their place themselves (withdraw.go). It
// is terminal, like the two sent decisions.
const (
	StatusDraft     = "DRAFT"
	StatusWithdrawn = "WITHDRAWN"
	StatusWaitlist  = "WAITLIST"
	StatusPending   = "PENDING"
	StatusAccepted  = "ACCEPTED"
	StatusDeclined  = "DECLINED"
	StatusVerified  = "VERIFIED"
	StatusRejected  = "REJECTED"
)

// decisionOutcome maps a parked decision onto the status it becomes when the
// batch is sent. It is also the set of what may sit in the pool.
var decisionOutcome = map[string]string{
	StatusAccepted: StatusVerified,
	StatusDeclined: StatusRejected,
}

// underReview is every status that means "submitted, nothing sent yet". The
// portal shows one screen for all three, and the review queue counts them as
// work that is either waiting or already parked.
func underReview(status string) bool {
	return status == StatusPending || status == StatusAccepted || status == StatusDeclined
}

// The two votes a member of staff can cast on an application, mirroring the
// select values of `review_votes.vote` (1790000700_review_votes.js).
const (
	VoteFor     = "FOR"
	VoteAgainst = "AGAINST"
)

// poolFor is where an unsent application sits, given the votes cast on it. It
// is the only place that rule lives: the vote endpoint calls it after every
// vote, and the panel only ever reads the status it produces.
//
// A decision is parked only when the staff agree. Every vote for accepts it,
// every vote against declines it, and a split leaves it PENDING: it cannot be
// sent either way until somebody changes their mind. The panel shows that case
// as "ambiguous", read off the same counts, but nothing on this server treats
// it as anything other than undecided, which is what keeps it out of a batch.
func poolFor(votesFor, votesAgainst int) string {
	switch {
	case votesFor > 0 && votesAgainst == 0:
		return StatusAccepted
	case votesAgainst > 0 && votesFor == 0:
		return StatusDeclined
	default:
		return StatusPending
	}
}

// canTeamUp is who may found or join a team: every participant who has not
// been turned down or given up their place.
//
// Teams form alongside the application, not after it. Friends apply together —
// the registration form has a team step — and staff can only take a group
// together if the group exists while they are deciding. Somebody turned down
// is the one exception: they keep the team they had until the leader removes
// them, but cannot start or join another. Somebody who withdrew has already
// left theirs (withdraw.go).
func canTeamUp(status string) bool {
	return status != StatusRejected && status != StatusWithdrawn
}

// The three states a teammate may see of each other. A parked decision reads
// as pending: the applicant cannot tell ACCEPTED or DECLINED from PENDING, and
// neither can the people in their team, until the batch goes out.
const (
	StateVerified = "verified"
	StatePending  = "pending"
	StateRejected = "rejected"
)

// publicState is what a teammate is told of somebody's status.
func publicState(status string) string {
	switch status {
	case StatusVerified:
		return StateVerified
	case StatusRejected:
		return StateRejected
	default:
		return StatePending
	}
}
