package extensions

import (
	"testing"
	"time"
)

// ageOn decides who is refused entry for being under age, and it used to get
// that wrong by comparing days of the year: the day number of a given date
// shifts by one between a leap year and an ordinary one, so a birthday in a
// leap year after February landed a day late. The cases below are the ones that
// distinguish a calendar comparison from a day-of-year one.
func TestAgeOn(t *testing.T) {
	date := func(value string) time.Time {
		parsed, err := time.Parse(time.DateOnly, value)
		if err != nil {
			t.Fatalf("bad date in test: %v", err)
		}
		return parsed
	}

	cases := []struct {
		name  string
		birth string
		at    string
		want  int
	}{
		{"born in a leap year, on the birthday", "2008-09-22", "2026-09-22", 18},
		{"born in a leap year, the day before", "2008-09-22", "2026-09-21", 17},
		{"born in a leap year, the day after", "2008-09-22", "2026-09-23", 18},
		{"born in a leap year, before February", "2008-01-10", "2026-01-10", 18},
		{"ordinary year, on the birthday", "2007-06-01", "2026-06-01", 19},
		{"ordinary year, the day before", "2007-06-01", "2026-05-31", 18},
		{"29 February, on 28 February", "2004-02-29", "2026-02-28", 21},
		{"29 February, on 1 March", "2004-02-29", "2026-03-01", 22},
		{"birthday later in the year", "2002-12-31", "2026-03-14", 23},
		{"birthday earlier in the year", "2002-01-01", "2026-03-14", 24},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := ageOn(date(tc.birth), date(tc.at)); got != tc.want {
				t.Errorf("ageOn(%s, %s) = %d, want %d", tc.birth, tc.at, got, tc.want)
			}
		})
	}
}

// The minimum age is a condition of entry, so the boundary is worth pinning:
// somebody turning 16 today is in, and yesterday's fifteen-year-old is not.
func TestAgeOnMinimumBoundary(t *testing.T) {
	at := time.Date(2026, time.September, 22, 12, 0, 0, 0, time.UTC)

	justOldEnough := time.Date(2026-minimumAge, time.September, 22, 0, 0, 0, 0, time.UTC)
	if age := ageOn(justOldEnough, at); age < minimumAge {
		t.Errorf("somebody turning %d today was refused: got %d", minimumAge, age)
	}

	oneDayShort := time.Date(2026-minimumAge, time.September, 23, 0, 0, 0, 0, time.UTC)
	if age := ageOn(oneDayShort, at); age >= minimumAge {
		t.Errorf("somebody a day short of %d was let through: got %d", minimumAge, age)
	}
}
