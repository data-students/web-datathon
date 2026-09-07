package extensions

import (
	"strings"
	"unicode"
)

// Normalised study fields. These mirror the `degree_field` select in the
// profiles schema — the raw answer is kept alongside in `degree_raw`, because
// the applicant's own words are the record and this is only our reading of it.
const (
	DegreeDataAI      = "DATA_AI"
	DegreeSoftware    = "SOFTWARE"
	DegreeMathsStats  = "MATHS_STATS"
	DegreeEngineering = "ENGINEERING"
	DegreeBusiness    = "BUSINESS"
	DegreeOther       = "OTHER"
)

// degreeRules maps what applicants actually type onto the buckets you can group
// by. **First match wins**, so the list runs from most to least specific:
// "ciència i enginyeria de dades" has to land in Data & AI, and "enginyeria
// informàtica" in Software, even though both also say "enginyeria".
//
// Single-word keywords match whole words only — "ia" must not fire on
// "ingenieria". Keywords containing a space are matched as substrings.
var degreeRules = []struct {
	field    string
	keywords []string
}{
	{DegreeDataAI, []string{
		"data", "dades", "datos", "ia", "ai", "artificial",
		"intelligence", "intelligencia", "inteligencia",
		"machine learning", "deep learning", "data science", "big data",
		"aprenentatge automatic", "aprendizaje automatico",
	}},
	{DegreeMathsStats, []string{
		"matematiques", "matematicas", "matematica", "mathematics", "maths", "math",
		"estadistica", "estadistiques", "statistics", "fisica", "physics",
	}},
	{DegreeSoftware, []string{
		"informatica", "informatics", "software", "computacio", "computacion",
		"computing", "computer", "programacio", "programacion", "telematica",
		"videojocs", "videojuegos", "ciberseguretat", "ciberseguridad",
	}},
	{DegreeBusiness, []string{
		"empresa", "empresarials", "empresariales", "business", "ade",
		"administracio", "administracion", "economia", "economics", "economicas",
		"management", "marketing", "finances", "finanzas",
	}},
	{DegreeEngineering, []string{
		"enginyeria", "ingenieria", "engineering", "electronica", "electronics",
		"industrial", "telecomunicacions", "telecomunicaciones", "mecanica",
		"aeroespacial", "aeronautica", "biomedica", "quimica", "civil",
	}},
}

// accentFolder flattens the accented characters that appear in Catalan and
// Spanish degree names, so "matemàtiques" and "matematiques" match the same
// keyword. A small explicit table beats pulling in a Unicode normalisation
// dependency for the handful of characters this actually needs.
var accentFolder = strings.NewReplacer(
	"à", "a", "á", "a", "ä", "a", "â", "a",
	"è", "e", "é", "e", "ë", "e", "ê", "e",
	"ì", "i", "í", "i", "ï", "i", "î", "i",
	"ò", "o", "ó", "o", "ö", "o", "ô", "o",
	"ù", "u", "ú", "u", "ü", "u", "û", "u",
	"ç", "c", "ñ", "n", "·", "",
)

// NormaliseDegree buckets a free-text degree name. It returns "" for empty
// input, so callers can tell "nothing to classify" from "classified as other".
func NormaliseDegree(raw string) string {
	normalised := accentFolder.Replace(strings.ToLower(strings.TrimSpace(raw)))
	if normalised == "" {
		return ""
	}

	words := make(map[string]struct{})
	for _, word := range strings.FieldsFunc(normalised, func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	}) {
		words[word] = struct{}{}
	}

	for _, rule := range degreeRules {
		for _, keyword := range rule.keywords {
			if strings.ContainsRune(keyword, ' ') {
				if strings.Contains(normalised, keyword) {
					return rule.field
				}
				continue
			}
			if _, ok := words[keyword]; ok {
				return rule.field
			}
		}
	}

	return DegreeOther
}
