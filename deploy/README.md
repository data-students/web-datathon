# Deploying the backend

How the Datathon backend goes to production and how it's kept running.
Written for someone who has never deployed anything: follow the steps in
order.

## What there is and why

```
browser ──► www.datathon.cat  (Cloudflare Pages: the website, static files)
    │
    └──────► api.datathon.cat  (Cloudflare) ──tunnel──► VPS: cloudflared ──► pocketbase
                                                                   │
                                                             ./pb_data (SQLite + files)
                                                                   │
                                                  nightly copy ──► Cloudflare R2
```

- **The website** is already on Cloudflare Pages and doesn't move. It's a
  static build: in production, none of our own code runs.
- **The backend** is PocketBase (our Go binary). It keeps everything in a
  SQLite database inside `pb_data/`, so it needs a machine that's always on
  and has disk: a VPS.
- **cloudflared** opens an *outbound* connection from the VPS to Cloudflare,
  and Cloudflare publishes `api.datathon.cat` through it. That way the
  server doesn't open any ports to the internet, doesn't have to manage
  HTTPS certificates, and its IP never shows up anywhere.
- **Backups:** every night PocketBase makes a consistent zip of `pb_data`
  and uploads it to a Cloudflare R2 bucket.

Everything the server needs to know (passwords, keys, mail) lives in a
single file, `deploy/.env`, which never gets pushed to git.

## 1. The server (once)

1. Create an account at [Hetzner Cloud](https://console.hetzner.cloud). It
   asks for a card.
2. On your computer, if you don't have an SSH key: `ssh-keygen -t ed25519`.
   Copy the contents of `~/.ssh/id_ed25519.pub`.
3. *New project* → *Add server*:
   - **Location**: one in the EU (Falkenstein, Nuremberg or Helsinki).
   - **Image**: Ubuntu 24.04.
   - **Type**: CX22 (2 vCPU, 4 GB; about €4–5/month).
   - **SSH key**: paste the key from step 2.
   - **Firewall**: create one with a single inbound rule, TCP 22 (SSH).
     Nothing else: the tunnel needs no open ports.
4. Log in: `ssh root@<server ip>`.
5. Install Docker and update the system:

   ```bash
   apt update && apt -y upgrade
   curl -fsSL https://get.docker.com | sh
   ```

6. Download the code:

   ```bash
   git clone https://github.com/data-students/web-datathon.git /opt/datathon
   cd /opt/datathon
   ```

   If the repository is private, GitHub will ask for credentials. Use a
   read-only *fine-grained token* scoped to this repo as the password.

## 2. The tunnel (once)

In Cloudflare → **Zero Trust** → **Networks** → **Tunnels**:

1. *Create a tunnel* → type **Cloudflared** → name `datathon-api`.
2. The install screen shows a command with `--token eyJ...`. Copy **only the
   token**: it goes in `TUNNEL_TOKEN`. Don't run the command; cloudflared is
   already part of `compose.yaml`.
3. *Public hostname*: subdomain `api`, domain `datathon.cat`, service
   **HTTP**, URL `pocketbase:8090`. Cloudflare creates the DNS record on its
   own.

## 3. Backups in R2 (once)

In Cloudflare → **R2**:

1. *Create bucket* → name `datathon-backups` → **Jurisdiction: EU**.
2. *Manage API tokens* → *Create API token* → **Object Read & Write**
   permission, scoped to that bucket. Once created it gives you the *Access
   Key ID*, *Secret Access Key* and the *endpoint*
   (`https://<id>.eu.r2.cloudflarestorage.com`). They go in
   `PB_BACKUPS_S3_*`. The secret is only shown once.

## 4. Login with Google and GitHub (once)

The redirect URL is the same for both:
`https://api.datathon.cat/api/oauth2-redirect`.

**Google** — [console.cloud.google.com](https://console.cloud.google.com):

1. Create a project "Datathon FME".
2. **Google Auth Platform** → *Get started*: app name "Datathon FME",
   support email, audience **External**, contact email.
3. *Branding*: authorized domain `datathon.cat`, and links to
   `https://www.datathon.cat/privacitat` and `/condicions`. **Don't upload a
   logo**: with a logo, Google requires a verification that takes days.
4. *Data access*: only `openid`, `.../auth/userinfo.email` and
   `.../auth/userinfo.profile`. Not sensitive, so no review is needed.
5. *Audience* → **Publish app** → *In production*. If it stays in
   *Testing*, only accounts you add by hand can sign in.
6. *Clients* → *Create client* → **Web application** → *Authorized redirect
   URIs*: the URL above. Copy the ID and secret into `OAUTH_GOOGLE_*`.

**GitHub** — in the `data-students` organization → *Settings* → *Developer
settings* → **OAuth Apps** → *New OAuth App*:

- Homepage URL: `https://www.datathon.cat`
- Authorization callback URL: the URL above
- Generate a *client secret* and copy both values into `OAUTH_GITHUB_*`.

## 5. Email (once, done by whoever administers aed.cat's Google Workspace)

1. **The sending account** has to be a real user, not a group. For example,
   `registrations.datathon@aed.cat`.
2. On that account, turn on **two-step verification** and create an **app
   password** (myaccount.google.com → Security → App passwords). It goes in
   `SMTP_PASSWORD`. If the option isn't there, the admin has it blocked in
   the Workspace console.

   Google shows it in four groups of four — `abcd efgh ijkl mnop` — to make
   it readable. **The three spaces aren't part of it**: the password is 16
   characters. With the spaces, Gmail rejects the authentication without
   saying why.

3. **The port is 587, not 465.** Hetzner Cloud drops outbound connections to
   465 on a new account, silently, so PocketBase doesn't get a rejection: it
   just sits there waiting and eventually times out after a while. 587 is
   open. Check it from the server before fighting with anything else:

   ```bash
   timeout 8 bash -c 'cat < /dev/null > /dev/tcp/smtp.gmail.com/465' && echo open || echo blocked
   timeout 8 bash -c 'cat < /dev/null > /dev/tcp/smtp.gmail.com/587' && echo open || echo blocked
   ```

   `SMTP_TLS` chooses **how** it's encrypted, not whether it is: `false`
   means STARTTLS, which is what 587 speaks. Leaving it `true` against 587
   hangs the connection all the same.
4. **Keeping it out of spam.** In Cloudflare → `aed.cat` → DNS:
   - **SPF**: replace `aed.cat`'s TXT record starting with `v=spf1` with
     `v=spf1 include:_spf.google.com include:_spf.mx.cloudflare.net include:resend.com ~all`.
     The current one has `~all` in the middle of the record (everything
     after it gets ignored) and doesn't include Google.
   - **DKIM**: Workspace console → Apps → Gmail → *Authenticate email* →
     *Generate new record*. Add the `google._domainkey` TXT record that
     Cloudflare gives you and click *Start authentication*.
   - **DMARC**: TXT `_dmarc` with `v=DMARC1; p=none; rua=mailto:hola@aed.cat`.

Google limits sending to about 2,000 emails a day per account, which is
plenty.

## 6. Starting it up

```bash
cd /opt/datathon
cp deploy/.env.example deploy/.env
nano deploy/.env                # fill in everything that's blank
docker compose -f deploy/compose.yaml up -d --build
docker compose -f deploy/compose.yaml logs -f pocketbase
```

The log should show `bootstrap:` lines confirming SMTP, backups, the
superuser, staff and the OAuth2 providers. If one is missing, the matching
variable is empty. Exit the log with Ctrl+C: the server keeps running.

**Checks:**

```bash
curl https://api.datathon.cat/api/health                   # {"message":"API is healthy."...}
curl -sI -H "Origin: https://www.datathon.cat" https://api.datathon.cat/api/health | grep -i access-control-allow-origin
curl -sI -H "Origin: https://example.com"     https://api.datathon.cat/api/health | grep -i access-control-allow-origin  # should print nothing
```

Then, at `https://api.datathon.cat/_/`, log in with the superuser and:

- *Settings → Mail settings → Send test email* to your own address. Check
  whether it lands in the inbox or in spam.
- *Settings → Backups → Initialize new backup*, and check that the zip
  shows up in the R2 bucket.
- (Recommended) *Collections → _superusers → Options → Multi-factor
  authentication*, so the admin panel also asks for an email code.

## 7. The website

In Cloudflare → **Workers & Pages** → the project → *Settings* → *Variables
and Secrets*. First in **Preview**:

| Variable                   | Value                       |
| --------------------------- | ---------------------------- |
| `PUBLIC_REGISTRATION_OPEN` | `true`                      |
| `PUBLIC_POCKETBASE_URL`    | `https://api.datathon.cat`  |
| `PUBLIC_APP_URL`           | `https://www.datathon.cat`  |

Any push to a branch other than `main` generates a preview
(`<branch>.<project>.pages.dev`) with those variables. Test the full flow
there. On opening day, put the same values in **Production** and merge to
`main`.

Variables are read **at build time**. If you change one, you need to
redeploy (*Deployments* → the latest → *Retry deployment*).

**Before opening:** delete, in the panel (*Collections → users*), any test
accounts you created from the preview. Deleting a user also deletes their
profile and their teams.

## Updating

```bash
cd /opt/datathon
git pull
docker compose -f deploy/compose.yaml up -d --build
```

New migrations apply themselves on startup. PocketBase restarts within a few
seconds; the website shows an error in the meantime, but nothing is lost.

To update cloudflared: `docker compose -f deploy/compose.yaml pull
cloudflared`, then the `up -d` above.

## Backups

- **Automatic**: every night at 03:00 UTC. The last 14 are kept in R2.
- **Manual**, before any risky change: panel → *Settings → Backups →
  Initialize new backup*.
- **Restoring on the server**:

  ```bash
  cd /opt/datathon
  docker compose -f deploy/compose.yaml stop pocketbase
  mv deploy/pb_data deploy/pb_data.before-restore
  mkdir deploy/pb_data && unzip <backup>.zip -d deploy/pb_data
  docker compose -f deploy/compose.yaml up -d
  ```

  It can also be restored from the panel (*Backups* → the zip → *Restore*).

**Rehearse it once before opening**: download a zip from R2 to your computer
and start it locally (`cd backend && JWT_SECRET=x go run main.go serve
--dir=<unzipped folder>`). A backup that's never been restored is a backup
you don't know works.

## Before an event

- **Capacity:** with 500 people, the load test used at most 1.5 cores and
  150 MB of RAM. The CX22 is enough, but scale up to 4 vCPU / 8 GB the day
  before, for margin (Hetzner → *Rescale*, a few minutes of downtime). Never
  during the event. Keep ≥ 10 GB of disk free (`df -h`).
- **Monitoring:** an uptime service (UptimeRobot, Better Stack) hitting
  `https://api.datathon.cat/api/health` and `https://www.datathon.cat` every
  minute, with a mobile alert.
- **Rollback image:** `alpine` and `cloudflared` are pinned to `:latest`, so
  every `--build` can bring in new versions. Before each deploy, save the
  image that's working:

  ```bash
  docker tag datathon-pocketbase datathon-pocketbase:pre-event
  ```

- **During the event, no pushes to any branch:** `PB_ORIGINS` allows Pages
  previews, and every preview talks to the real API.

## Rolling back a backend deploy

```bash
cd /opt/datathon
docker compose -f deploy/compose.yaml stop pocketbase
docker tag datathon-pocketbase:pre-event datathon-pocketbase
docker compose -f deploy/compose.yaml up -d --no-build
```

If the deploy applied a migration that breaks the data, also restore the
previous backup (see the backups section). The website rolls back from
Pages → *Deployments* → *Rollback*.

## If the API goes down: the first 5 minutes

1. `curl https://api.datathon.cat/api/health`.
2. `docker compose -f deploy/compose.yaml ps` and `logs --tail=200
   pocketbase`.
3. `docker compose -f deploy/compose.yaml restart pocketbase` (and
   `cloudflared` too if the backend is healthy but unreachable from
   outside).
4. If it started right after a deploy, roll back (see above).
5. Post a notice in the event's Discord channel.
6. Manual door mode: `/admin/attendance` or the printed list.

## If something goes wrong: closing registrations

From fastest to most drastic:

1. **Close only new sign-ups (1 minute, no deploy).** Panel →
   *Collections → users* → ⚙ → *API Rules* → *Create rule* → click the lock
   (superusers only) → *Save*. No one new can register; anyone with an
   account can still log in and edit their form. To reopen, set the rule
   back to `@request.context = "oauth2"`.
2. **Roll the website back to closed (seconds).** Pages → *Deployments* →
   the last deploy made with registrations closed → ⋯ → *Rollback to this
   deployment*. For it to stick, set `PUBLIC_REGISTRATION_OPEN=false` in
   Production, so the next build doesn't reopen them.
3. **Stop the backend.** `docker compose -f deploy/compose.yaml stop
   pocketbase`. Login reports the service as unavailable, and no data is
   touched. `up -d` brings it back.

## Common issues

- **Google/GitHub login never finishes.** The popup needs the browser to
  keep an open real-time connection to the backend. Check `docker compose
  -f deploy/compose.yaml logs pocketbase` and confirm the redirect URL
  registered with the provider is exactly the one above.
- **"Too many requests" on login or in the portal.** Many people behind the
  same IP (eduroam, the campus wifi). Panel → *Settings → Application →
  Rate limiting*. Raising just `*:auth` or `/api/` isn't enough: with 500
  people behind one IP, 16% still fail. Use the rule set that passed the
  load test, in `docs/README_ACTIVITIES_TICKETS.md` (§ Rolling it out to
  production).
- **Emails aren't arriving.** Try *Send test email* and look at **how long
  it takes to fail**, which is what tells the two causes apart. If it fails
  instantly, it's the password (16 characters, without Google's spaces?).
  If it takes a while and then dies, there's no connection: check that
  `SMTP_PORT=587` and `SMTP_TLS=false`, because Hetzner silently drops 465.
  In the log, each failure shows as `Failed to send ...`. If they arrive but
  land in spam, revisit step 5.4.
- **CORS error in the browser console.** The website's origin isn't in
  `PB_ORIGINS`. Add it and run `up -d`.
