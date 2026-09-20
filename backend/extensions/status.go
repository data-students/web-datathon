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
const (
	StatusDraft    = "DRAFT"
	StatusPending  = "PENDING"
	StatusAccepted = "ACCEPTED"
	StatusDeclined = "DECLINED"
	StatusVerified = "VERIFIED"
	StatusRejected = "REJECTED"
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
