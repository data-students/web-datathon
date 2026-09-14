package extensions

import "testing"

func TestNormaliseDegree(t *testing.T) {
	cases := []struct {
		raw  string
		want string
	}{
		// Specificity: these all also say "enginyeria", but the subject wins.
		{"Ciència i Enginyeria de Dades", DegreeDataAI},
		{"Enginyeria Informàtica", DegreeSoftware},
		{"Enginyeria Industrial", DegreeEngineering},

		// Accents and casing must not matter.
		{"matemàtiques", DegreeMathsStats},
		{"MATEMATICAS", DegreeMathsStats},

		// Acronyms are whole words, never substrings.
		{"IA", DegreeDataAI},
		{"ADE", DegreeBusiness},
		{"Ingenieria Mecanica", DegreeEngineering}, // must NOT match "ia"

		// Multi-word keywords.
		{"Master in Machine Learning", DegreeDataAI},

		{"Grau en Administració i Direcció d'Empreses", DegreeBusiness},
		{"Física", DegreeMathsStats},
		{"Belles Arts", DegreeOther},

		// Empty stays empty so callers can tell it apart from OTHER.
		{"", ""},
		{"   ", ""},
	}

	for _, tc := range cases {
		if got := NormaliseDegree(tc.raw); got != tc.want {
			t.Errorf("NormaliseDegree(%q) = %q, want %q", tc.raw, got, tc.want)
		}
	}
}
