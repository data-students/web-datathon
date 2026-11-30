// A local stand-in for the two third parties the backend talks to: Discord's
// webhook and Google's OAuth2 endpoints. It answers on 127.0.0.1 and calls
// nothing itself, so the load test never depends on, or reaches, the real ones.
package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

type post struct {
	At        string `json:"at"`
	Content   string `json:"content"`
	Status    int    `json:"status"`
	NoMention bool   `json:"noMentions"`
}

var (
	mu       sync.Mutex
	posts    []post
	accepted int
	oauth    int
)

func discord(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Content         string `json:"content"`
		AllowedMentions struct {
			Parse []string `json:"parse"`
		} `json:"allowed_mentions"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	// About what a Discord webhook takes to answer.
	time.Sleep(120 * time.Millisecond)
	status := http.StatusNoContent
	// One notice is answered the way a busy Discord does, to see what the
	// backend does with a refusal.
	if strings.Contains(body.Content, "Xerrada 1") {
		status = http.StatusTooManyRequests
	}
	mu.Lock()
	posts = append(posts, post{time.Now().UTC().Format(time.RFC3339Nano), body.Content, status, len(body.AllowedMentions.Parse) == 0})
	if status < 300 {
		accepted++
	}
	mu.Unlock()
	if status == http.StatusTooManyRequests {
		w.Header().Set("Retry-After", "2")
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		fmt.Fprint(w, `{"message":"You are being rate limited.","retry_after":2.0,"global":false}`)
		return
	}
	w.WriteHeader(status)
}

func token(w http.ResponseWriter, r *http.Request) {
	_ = r.ParseForm()
	// About what Google's token endpoint takes.
	time.Sleep(150 * time.Millisecond)
	mu.Lock()
	oauth++
	mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{"access_token": r.Form.Get("code"), "token_type": "Bearer", "expires_in": 3600})
}

func userinfo(w http.ResponseWriter, r *http.Request) {
	time.Sleep(80 * time.Millisecond)
	code := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	var n int
	fmt.Sscanf(code, "user-%d", &n)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"sub": fmt.Sprintf("simulacre-%d", n), "name": fmt.Sprintf("Persona %d", n),
		"email": fmt.Sprintf("p%03d@datathon.test", n), "email_verified": true,
	})
}

func stats(w http.ResponseWriter, _ *http.Request) {
	mu.Lock()
	defer mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{"accepted": accepted, "oauth": oauth, "posts": posts})
}

func main() {
	http.HandleFunc("/api/webhooks/simulacre/token", discord)
	http.HandleFunc("/oauth/token", token)
	http.HandleFunc("/oauth/userinfo", userinfo)
	http.HandleFunc("/__stats", stats)
	addr := "127.0.0.1:" + os.Args[1]
	log.Fatal(http.ListenAndServe(addr, nil))
}
