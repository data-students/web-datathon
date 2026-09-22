package extensions

import (
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/subscriptions"
)

// Keeping the realtime stream audible.
//
// Signing in with a provider is not a redirect: the SDK opens a popup, holds an
// SSE connection to /api/realtime, and the result of the sign-in comes back over
// *that* connection (`authWithOAuth2` in the JS client). If the stream drops
// while the popup is open, the client's `onDisconnect` rejects the sign-in, and
// the popup simply sits there.
//
// PocketBase writes PB_CONNECT and then blocks on the client's channel
// (apis/realtime.go), so between those two moments it sends nothing at all. A
// silent connection is what an idle-timeout proxy exists to close, and every
// request here arrives through a Cloudflare Tunnel.
//
// That is why the failure looked so strange: signing in a second time skips the
// consent screen and completes in a couple of seconds, well inside any timeout,
// while a *first* sign-in — where Google asks the applicant to pick an account
// and agree to share their details — leaves the stream silent for as long as
// reading takes. First registration failed; every attempt after it worked.
//
// So the stream says something on a timer. Any message will do: the JS client
// dispatches by topic and quietly ignores one nobody subscribed to.
const realtimeKeepalive = 25 * time.Second

func registerRealtimeKeepalive(app *pocketbase.PocketBase) {
	app.OnRealtimeConnectRequest().BindFunc(func(e *core.RealtimeConnectRequestEvent) error {
		client := e.Client
		// Cancelled when the request ends, which is what stops the ticker: the
		// alternative is a goroutine per connection that outlives it.
		done := e.Request.Context().Done()

		go func() {
			ticker := time.NewTicker(realtimeKeepalive)
			defer ticker.Stop()

			for {
				select {
				case <-done:
					return
				case <-ticker.C:
					if client.IsDiscarded() {
						return
					}
					// Send is a no-op on a discarded client and recovers from the
					// race with a channel closing under it, so this cannot take
					// the connection down with it.
					client.Send(subscriptions.Message{
						Name: "PB_KEEPALIVE",
						Data: []byte("{}"),
					})
				}
			}
		}()

		return e.Next()
	})
}
