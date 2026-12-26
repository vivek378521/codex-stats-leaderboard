# codex-stats-leaderboard

The public board for [codex-stats](https://github.com/vivek378521/codex-stats) all-time token totals, plus the
signed endpoint that accepts submissions.

```
codex-stats (local Python)            this app                     Turso
  reads ~/.codex, ~/.claude, ...
  computes totals in memory
  HMAC-signs with a shared key  ──▶  POST /api/submit  ──▶  upsert by device_id
  browser only ever sends a name       verify signature            one row per machine
                                        reject stale/forged        ORDER BY tokens DESC
  GET /api/leaderboard  ◀──  renders the board
```

## Agent discovery

The static guide at [/agents](https://codex-stats-leaderboard.vercel.app/agents) links the local installation instructions and public API. The GET form works without JavaScript. The board links the exact JSON request for its current results. Public reads support browser clients without credentials. Submission and local dashboard behavior are unchanged.

Keep `public/openapi.json`, `public/agents.html`, `public/agents.txt`, `public/llms.txt` and `public/llms-full.txt` in sync with `api/leaderboard.js` and `lib/db.js`. Run `npm test` to check static discovery and API behavior. The local preview serves the guide at `/agents`.

## Rank cards

Choose **Share** on any row to preview a snapshot of that entry's global rank and usage. The browser builds the PNG from the public leaderboard response. Copy it or download it, then add it to the draft opened by **Open X draft**. The draft links to the leaderboard filtered by the public name. Multiple entries can use the same name.

With the sample preview running and Playwright installed, run `node scripts/check-cards.cjs` to check filtered ranks, downloads and pagination on desktop and mobile.

## Dashboard demo

The hosted report uses fictional sessions. Open `/demo#comms` for a scripted Codex to OpenCode handoff with pause, resume and reset controls. Open `/demo#canvas` to see a parent, two subagents and another project. **Play** replays six scripted events through the dashboard's snapshot update hook. Pause or move between events to inspect a session. It never connects to a local worker. The default demo opens Insights → Overview. Use `/demo#list`, `/demo#board`, `/demo#workspace` and `/demo#timeline` to open specific views. The demo runs in offline mode. The build distributes fictional request times across each sample session and supplies illustrative Codex context readings. No local session files are used.

With the codex_stats checkout alongside this repository, run the following from this repository. Override `CODEX_STATS_CHECKOUT` and `PYTHON` for another checkout or Python 3.11+ interpreter. The media and browser checks need Playwright with Chromium and FFmpeg with libx264 and libvpx-vp9. If Playwright is installed in the sibling frontend, use `export NODE_PATH="$PWD/../codex_stats/frontend/canvas/node_modules"`.

```bash
npm run build:demo
npm run build:previews
npm run build:canvas
npm run test:canvas
npm test
```

The homepage view picker uses screenshots captured from the local demo by `scripts/build-previews.cjs`. Rebuild and commit the five `public/assets/preview-*.jpg` files with the demo when the dashboard changes.

The homepage shows a switch between a linked Canvas sample and a keyboard-accessible daily usage chart, plus interactive usage, cost, activity and Wrapped previews. The values in `public/home.js` and `public/index.html` match the April 17–23 sample and its activity history. Check these against the fixture if the sample week changes.

The 32-second silent walkthrough opens on demand or at `/#walkthrough`. Visitors can seek to any of six topics. The demo supports direct links for Canvas cards (`#parent`, `#waiting`, `#offline`) and dashboard sections (`#usage`, `#cost`, `#sessions`, `#requests`, `#projects`, `#activity`, `#wrapped`, `#graphs`, `#stats`). The build captures the actual dashboard with fictional data and generates the poster, MP4 and WebM in `public/assets`. Commit the generated report and media with their sources.

### Social previews

After regenerating the demo or updating the branding, run `npm run build:social` with Playwright and Chromium installed. This renders the cards from `scripts/social.html`, hashes their contents into the filenames and writes static Open Graph and X tags into the homepage, leaderboard, demo and tour. Commit the updated HTML and PNGs together. Run `node scripts/social.mjs` to check the cards without a browser.

### Dashboard tour

The silent 24-second walkthrough at `/tour` uses only the generated demo. The player loads media on demand. After refreshing the demo, use Node 20+, Playwright with Chromium, and FFmpeg with libx264 and libvpx-vp9 to regenerate both formats.

```sh
node scripts/build-tour.cjs
```

Check the six scenes and the text description in `public/tour.html` when the demo data or layout changes.

## One-line runner

The runner installs codex-stats if needed and opens the dashboard with leaderboard submission enabled.

```bash
curl -fsSL https://codex-stats-leaderboard.vercel.app/run.sh | bash
```

`run.sh` runs `codex-stats` with `CODEX_STATS_ENABLE_LEADERBOARD=1`. Nothing is published
until you enter a name and click **Publish to leaderboard** in the local dialog. Set
`CODEX_STATS_FORCE_INSTALL=1` to reinstall/upgrade instead of reusing a copy already on
`PATH`. The script lives in [`public/`](public/) and is served as a plain static file.
`wrapped.sh` remains as a legacy alias; it now runs the same dashboard flow.

## Why it is built this way

**The dashboard is never trusted with a number.** The HTML that `codex-stats` writes to a
temp file and opens over `file://` is fully readable by anyone who has it. So the page can
only send a username. The token totals are read out of the already-computed
`DashboardData` object inside the Python process, and the loopback endpoint that the page
talks to is the only thing that can read them.

**The shared key never reaches a browser.** It lives in the submitter's environment and in
this app's server environment. The page has no key, so there is nothing in the HTML to
steal, and a forged request cannot produce a valid signature.

**Signatures cover every field.** The HMAC spans the version, device id, username, totals,
cost, CLI breakdown, timestamp, and nonce. Changing any one of them invalidates it. The
comparison is constant-time.

**The website buttons use the same boundary.** **Calculate my tokens** opens
`codexstats://calculate`, which runs a total-only path in the installed Python helper and
opens a local confirm dialog. **Open full dashboard** opens `codexstats://dashboard`. The
browser still only sends a username; the local helper recomputes and signs the aggregate.

**Cost is zero.**
 Turso's free plan allows 100 databases and 5GB of storage, which is
several orders of magnitude more than a leaderboard needs. Note that on the free plan,
exceeding a limit blocks the database rather than billing you, so there is no surprise
invoice, but also no overage.

## What is and is not protected

| | |
| --- | --- |
| A third party submitting numbers without the key | Blocked. No valid signature. |
| Editing the generated HTML to inflate a total | Useless. The browser's numbers are discarded. |
| Replaying a captured request | Blocked after 5 minutes by the timestamp window. |
| Truncating your local history to deflate a row | Blocked. All-time totals may only grow. |
| A mismatch between the total and the per-CLI breakdown | Blocked. They must sum exactly. |
| Someone patching their own copy of `codex-stats` | **Not blocked.** They can inflate their own row. |

That last row is the honest limit. The key is a shared secret distributed to users, so it
cannot also function as an anti-cheat device. What the design does buy you is that nobody
can inflate *your* number, and deflation and forgery are both closed off.

## Setup

### 1. Database

Create a database at [app.turso.tech](https://app.turso.tech), then:

```bash
npm install
cp .env.example .env
# fill in TURSO_DATABASE_URL and TURSO_AUTH_TOKEN
npm run init-db
```

The API also runs this DDL lazily on first request, so `init-db` is optional.

### 2. Shared key

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set the result as `LEADERBOARD_SUBMIT_KEY` in this app's environment. Contributors set the
same value as `CODEX_STATS_LEADERBOARD_KEY`.

Because the key identifies contributors rather than protecting the public read path, it
does not need to be a secret from the board's viewers — only from people who are not
contributors.

### 3. Deploy

```bash
npx vercel --prod
npx vercel env add TURSO_DATABASE_URL production
npx vercel env add TURSO_AUTH_TOKEN production
npx vercel env add LEADERBOARD_SUBMIT_KEY production
```

## Endpoints

### `POST /api/submit`

Signed submissions only. The signature is checked before any database work, so forged
requests cost nothing and cannot consume rows-written quota.

```jsonc
{
  "v": 1,
  "device_id": "<32 hex>",       // HMAC of the local MAC; never the MAC itself
  "username": "ada_lovelace",    // [A-Za-z0-9_-]{1,20}
  "total_tokens": 619280282,
  "requests": 1129,
  "sessions": 78,
  "cost_micros": 310793800,      // integer, to avoid float disagreement
  "clis": { "claude": 256742158, "opencode": 233718986, "codex": 128819138 },
  "ts": 1780000000,
  "nonce": "<32 hex>",
  "signature": "<64 hex>"
}
```

The signed message is pipe-delimited rather than JSON so the Python and JavaScript
runtimes cannot disagree about key order, float formatting, or unicode escaping:

```
1|<device_id>|<username>|<tokens>|<requests>|<sessions>|<cost_micros>|<k:v,k:v>|<ts>|<nonce>
```

Responses: `200` accepted, `400` malformed, `401` bad signature or stale timestamp,
`409` lower than the stored total, `503` not configured.

### `GET /api/leaderboard?limit=50&offset=0`

Public and unauthenticated. `limit` is capped at 100. Rows are returned in
`total_tokens DESC, created_at ASC` order, so ties go to whoever joined first. The
`device_id` is never included in the response.

Use `q` to search for part of a username and `agent` to show machines with recorded
tokens for a particular agent, for example `?q=ada&agent=codex`. Both filters apply
before pagination. Each row keeps its global rank and all-agent totals. The response
includes the filtered count in `matches`. The fields `total`, `totalTokens`, `newest`
and `byAgent` always describe the entire board.

## Tests

```bash
npm test
```

`scripts/e2e-check.mjs` runs the real handlers against a local libSQL file and signs every
payload with the actual Python implementation, so it fails if the two sides of the wire
format ever drift apart. It covers acceptance, upsert-in-place, renaming, the monotonic
guard, tampering with each signed field, replay, breakdown consistency, unknown CLI names,
paging, and the guarantee that no device id or signature leaks into the public payload.

## Local development

```bash
npm run dev                      # Vercel dev server
PORT=8787 npm run mock           # just the API, on a local libSQL file
```

The mock server exists so the Python client can be exercised end to end without a Turso
account:

```bash
CODEX_STATS_LEADERBOARD_URL=http://127.0.0.1:8787 \
CODEX_STATS_LEADERBOARD_KEY=mock-key \
codex-stats
```
