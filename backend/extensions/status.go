package extensions

// The stages of a `users.status` value, mirroring the select values in the
// schema (see 1786722305_registration_form.js). DRAFT is an account with no
// submitted form yet; PENDING is submitted and awaiting review; VERIFIED and
// REJECTED are the two decisions staff can record.
const (
	StatusDraft    = "DRAFT"
	StatusPending  = "PENDING"
	StatusVerified = "VERIFIED"
	StatusRejected = "REJECTED"
)
