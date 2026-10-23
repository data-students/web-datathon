package extensions

import "testing"

// poolFor is the whole of the voting rule, so its cases are the rule written
// out: a decision parks only when every vote points the same way.
func TestPoolFor(t *testing.T) {
	cases := []struct {
		name              string
		votesFor, against int
		want              string
	}{
		{"nobody has voted", 0, 0, StatusPending},
		{"one vote for", 1, 0, StatusAccepted},
		{"one vote against", 0, 1, StatusDeclined},
		{"several for, none against", 3, 0, StatusAccepted},
		{"several against, none for", 0, 4, StatusDeclined},
		{"a split stays undecided", 1, 1, StatusPending},
		{"one dissent holds back a majority", 3, 1, StatusPending},
		{"one advocate holds back a majority", 1, 3, StatusPending},
	}

	for _, tc := range cases {
		if got := poolFor(tc.votesFor, tc.against); got != tc.want {
			t.Errorf("%s: poolFor(%d, %d) = %s, want %s", tc.name, tc.votesFor, tc.against, got, tc.want)
		}
	}
}

// Teams form alongside the application, and close only to anyone turned down.
func TestCanTeamUp(t *testing.T) {
	cases := map[string]bool{
		StatusDraft:     true,
		StatusPending:   true,
		StatusAccepted:  true,
		StatusDeclined:  true,
		StatusVerified:  true,
		StatusRejected:  false,
		StatusWithdrawn: false,
	}
	for status, want := range cases {
		if got := canTeamUp(status); got != want {
			t.Errorf("canTeamUp(%s) = %v, want %v", status, got, want)
		}
	}
}

// A parked decision must not reach a teammate before it reaches the applicant.
func TestPublicState(t *testing.T) {
	cases := map[string]string{
		StatusDraft:    StatePending,
		StatusPending:  StatePending,
		StatusAccepted: StatePending,
		StatusDeclined: StatePending,
		StatusVerified: StateVerified,
		StatusRejected: StateRejected,
	}
	for status, want := range cases {
		if got := publicState(status); got != want {
			t.Errorf("publicState(%s) = %s, want %s", status, got, want)
		}
	}
}
