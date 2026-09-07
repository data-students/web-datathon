package extensions

import (
	"os"
	"strconv"
	"strings"
)

// Environment lookups shared by the bootstrap steps and main.go, so the rules
// for "what counts as true" and "how a list is written" are defined once.

// EnvBool reports whether an environment variable holds an affirmative value.
// Anything unset or unrecognised is false, so a typo fails closed.
func EnvBool(key string) bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv(key))) {
	case "1", "true", "yes", "on":
		return true
	default:
		return false
	}
}

// env returns a trimmed environment variable, or "" when unset.
func env(key string) string {
	return strings.TrimSpace(os.Getenv(key))
}

// envOr returns a trimmed environment variable, falling back to a default.
func envOr(key, fallback string) string {
	if value := env(key); value != "" {
		return value
	}
	return fallback
}

// envInt returns an environment variable parsed as an int, falling back to a
// default when unset or unparsable.
func envInt(key string, fallback int) int {
	value, err := strconv.Atoi(env(key))
	if err != nil {
		return fallback
	}
	return value
}

// envList splits a comma-separated environment variable, dropping blanks.
func envList(key string) []string {
	var items []string
	for _, item := range strings.Split(env(key), ",") {
		if item = strings.TrimSpace(item); item != "" {
			items = append(items, item)
		}
	}
	return items
}
