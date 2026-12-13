# Usage stats: contract for the game client

`POST https://<site>/api/submissions/usage` (production: `https://voidmech.com`).

The game sends one summary per play session, and only for a player who turned on **Send usage
stats**. A summary is a set of counters (the machine, the frame rate, time per mode, features
used, flight outcomes), never a stream of events, and holds no name, path, free text or IP. The
stats are pseudonymous, not anonymous: a random install id links one install's sessions.

As with crash reports (`crash-reports.md`), the game is an untrusted client and its key can be
extracted, so **the server enforces every limit** ("What the server does"). "What the game must
do" keeps a well-behaved build far from those limits; it is not a security measure.

This is **schema 1**. It defines every measure the game will send, and its maps take any game id as
a key, so a new feature's counter is a new key, not a new schema.

## Request

Headers, as for crash reports:

| Header | Value |
| --- | --- |
| `Content-Type` | `application/json` (UTF-8). Anything else gets 415. |
| `X-VoidMech-Client` | The client key (secret `GAME_CLIENT_KEY`; stamped into the build). |

The body is one batch, under **128 KB** (413 otherwise):

```json
{ "schema": 1, "forgets": ["<install_id>", "..."], "sessions": [{ "...": "a summary" }] }
```

| Member | Limit | Notes |
| --- | --- | --- |
| `schema` | must be `1` | |
| `forgets` | at most **4** install ids | Each deletes every stored session of that install (see "Forgets"). May be empty or absent. |
| `sessions` | at most **10** summaries | Oldest first, all with the same `install_id`: a summary of a second install is `invalid`. May be empty or absent. |

The game makes **one request a launch**, holding every queued forget and up to 10 queued summaries.
The only other request is a batch of forgets alone, sent at once when the player withdraws.

### A session summary

The example is [`usage-session-v1.json`](usage-session-v1.json). It is a file so that the site's
tests and the game's test fixture (`Fixtures/usage-session-v1.json`, a copy) use the same one:
change both together.

| Member | Required | Rule | Notes |
| --- | --- | --- | --- |
| `schema` | yes | `1` | |
| `install_id` | yes | a UUID | Random, made when the player turns stats on, replaced by Reset id. Never derived from the machine, the account or the user name. The server stores only `HMAC(USAGE_SALT, install_id)` of its lowercase form. |
| `session_id` | yes | a UUID | One per session (a run of the game, launch to quit). A resend of the same session is a `duplicate`. |
| `version` | yes | `[0-9A-Za-z][0-9A-Za-z.+_-]{0,39}` | `AppVersion.Text` without its `v`. A version with no `content/releases/<version>.md` (`0.7.0-3-gabc1234`, `dev`) is stored and flagged `unknown_version`; the report leaves it out. |
| `platform` | yes | a game id | `windows`. |
| `started` | yes | UTC, `YYYY-MM-DDTHH:00:00Z` | The hour the session started. The server cuts any finer time down to the hour and refuses a start more than an hour ahead of its clock or more than 30 days ago. |
| `duration_s` | yes | 0 to 86,400 | The session's wall time, in seconds. Over 24 hours is refused. |
| `build` | no | 80 chars | |
| `os` | no | 120 chars | |
| `gpu` | no | 200 chars | The adapter's name. |
| `cpu_cores` | no | 1 to 1024 | |
| `ram_gb` | no | a band: 4, 8, 16, 32, 64 | Any other number falls to the band at or below it (12 → 8); 4 holds anything smaller, 64 anything larger. |
| `screen` | no | `1920x1080` | The window's screen. |
| `ui_scale` | no | 0.25 to 8 | |
| `modes` | no | map: mode → seconds | Time in `menu`, `dock`, `sandbox`, `world`. |
| `frames` | no | map: mode → 9 numbers | Per mode, the **seconds** spent in each frame-rate bucket, in this order: 120+, 90, 60, 50, 40, 30, 20, 10, under 10 fps. A bucket holds the time from its rate up to the next one (60 is 60 to 89.9 fps). Time, not frame counts, so a fast machine's frames do not outweigh a slow one's. Only focused, unminimised time, and not the 2 seconds after a load or a screen change. |
| `loads` | no | map: kind → `{ count, total_ms, max_ms }` | Kinds `world`, `dock`. |
| `use` | no | map: feature → count | `ship_made`, `ship_edited`, `launch`, `world_made`, `world_loaded`, `dock`, `ore_mined_kg`, `block_salvaged`, `clip_saved`, and any later feature's id. |
| `blocks` | no | map: block id → count | Blocks placed. |
| `outcomes` | no | object of five maps | `lost_by` (ships lost per `DamageType`), `lost_to` (per `NpcRole` of the last ship to hit it, `none` when nothing did), `kills` (NPC ships destroyed per role), `hits` and `damage` (the player's, per `WeaponKind`). |

**Maps.** Every key is a game id, `^[a-z][a-z0-9_]{0,31}$` (the enum's name in snake case:
`Kinetic` → `kinetic`), and a map holds at most 64 keys. Every value is a number of at least 0:
seconds are capped at 86,400, counters at 1,000,000,000, `loads` at 100,000 loads and 86,400,000
ms, and `max_ms` at `total_ms`. Numbers are stored rounded to whole units. An absent map is empty.

**Strict parse.** Members not named here are dropped, at every level. A value of the wrong type, a
key outside the pattern, or a map with too many keys makes the summary `invalid`; so does an
**implausible** one: `duration_s` over 24 hours, or `modes`, or all the `frames` buckets together,
adding up to more than `duration_s` (by more than a second per value, for rounding). A mistyped
optional machine member (`gpu`, `screen`, ...) is stored as absent instead.

### Forgets

A forget is an `install_id` whose stored sessions are all deleted: the player turned stats off or
reset the id. **A batch's forgets are applied before its sessions**, in one transaction, so a resent
summary can never bring back what a forget deleted, and a summary whose `install_id` the same batch
forgets is not stored (`forgotten`). A forget that is not a UUID is `done` and writes nothing:
nothing can be stored under it.

## Responses

`200` with one outcome per item, in the batch's order:

```json
{
  "forgets": ["done"],
  "sessions": [
    { "session_id": "5f3c2a10-7e4b-4c8d-9a61-2b7d8e9f0a13", "status": "stored" },
    { "session_id": null, "status": "invalid", "error": "duration_s is over 24 hours" }
  ]
}
```

| Session status | Meaning | Client action |
| --- | --- | --- |
| `stored` | Kept. | Delete the queued summary. |
| `duplicate` | This install already sent this session; nothing changed. | Delete it. |
| `invalid` | Broke a rule above; `error` names it. `session_id` is null if it was not a UUID. | Delete it (retrying cannot help); log the error locally. |
| `capped` | The install already has 50 sessions stored today (UTC, by arrival). | Delete it. |
| `forgotten` | The same batch forgot its install. | Delete it. |

Every forget is `done`: delete the queued forget. One bad summary never fails the others.

A failure of the **whole request** is as in the crash contract, `{ "error": "..." }`:

| Status | Meaning | Client action |
| --- | --- | --- |
| 400 | The batch's shape: `schema` is not 1, `forgets` or `sessions` is not an array or is over its limit, or the body is not a JSON object. | Delete its summaries (a client bug); keep its forgets. |
| 401 | Unknown client key. | Keep everything; send nothing more this launch. |
| 413 / 415 | Over 128 KB / not JSON. | As 400. |
| 429 | Rate limited, per IP or by the site-wide cap. Has `Retry-After` (seconds). | Keep everything; do not send before `Retry-After`. |
| 5xx, timeout, no network | Server or network trouble. | Keep everything for a later launch. |

## What the server does

1. **Guards, in order:** per IP (10/min, `GAME_LIMITER`, shared with crash reports) → client key
   → **site-wide cap** (`USAGE_LIMITER`, one batch a minute). The cap comes after the key so junk
   cannot spend it, and if its binding is ever missing the endpoint answers 503 rather than running
   uncapped. Counters are per Cloudflare location, so the cap is best effort.
2. **Strict parse** of each item, as above.
3. **One row per request**, in `usage_batches`: the batch's stored sessions, as JSON. One read of
   the install's rows from the last 8 days finds what it already sent (`duplicate`) and how many
   sessions it stored today (at most **50 a day**; the rest are `capped`). Then one `D1.batch` (one
   transaction, in order) runs each forget's delete, then the insert.
4. **`unknown_version`** is set when the version has no release file, as for crash reports.
5. **Never stored:** the IP, the country, the raw install id, a body. Nothing in the endpoint logs a
   body or an id.

**The write budget.** D1 bills rows written, and each index entry is one more. A batch writes
1, however many sessions it stores (the table has no index but its primary key), a crash report 2
(the row and its index). On the Free plan (100,000 a day), the two site-wide caps at their limits
write at most 1,440 (1,440 batches × 1) and 14,400 (7,200 crash reports × 2), 15,840 together. The
rest covers forgets, the daily retention delete, the forms and votes. A real client sends one batch
a launch, so the cap bites only on abuse; a batch it refuses stays queued in the game for a later
launch.

**Logs.** Workers Logs (`observability` in `wrangler.jsonc`) keeps an invocation log of every
request for 7 days: the URL, the method, **the request headers** (so the client IP, in
`cf-connecting-ip`, and the user agent; only headers whose name contains `auth`, `jwt`, `key`,
`secret` or `token`, and cookies, are redacted, so the client key is kept too, which is harmless
since every build carries it) and some of Cloudflare's `cf` properties (which can include a
location). It keeps no body. Workers Logs can turn invocation logs
off only for the whole Worker (`observability.logs.invocation_logs: false`), not for one route. So
while they are on, the privacy policy must say that the host's request logs keep the IP for 7 days.

**Retention.** A batch of sessions is kept 12 months from when it arrived, as the privacy policy
(`/privacy`, `src/content/legal.ts`) says. A Cron Trigger (`triggers.crons` in `wrangler.jsonc`,
daily at 04:17 UTC) runs `scheduled` in `src/server.ts`, the Worker's own entry around TanStack
Start's handler, which deletes older rows (`src/lib/retention.ts`, with the site's other data). The `previews` block declares no Cron Trigger, so the preview
database is not pruned.

## What the game must do

1. **Opt-in, asked once.** Nothing is counted, kept or sent while the switch is off or unanswered.
   The only thing sent while it is off is a forget.
2. **Queue, then send on a later launch.** Write the running session's summary to the player's
   folder as it goes (every 5 minutes and at quit), never send it during its own session, and send
   it in the next launch's batch, from a background task. No request at exit.
3. **One request a launch:** every queued forget and up to 10 summaries, oldest first. A longer
   backlog waits for the next launch.
4. **Withdrawing deletes.** Turning stats off, or Reset id, deletes the old id's queued summaries
   and queues a forget for it, sent at once in a batch of forgets alone; until it is answered it
   rides in each later launch's batch.
5. **Never block play.** A 5-second timeout, no retry loop, nothing shown to the player.
6. **Respect the server:** the tables above. Drop a queued summary older than 7 days unsent.
7. **HTTPS only**, no redirects followed.
8. **Numbers and game ids only.** No names, paths, ship or world names, or free text, anywhere.

## Operations

- Secrets: `USAGE_SALT`, a long random string, one for production and a different one for
  previews (`openssl rand -hex 32`):
  `npx wrangler secret put USAGE_SALT` and
  `npx wrangler preview secret put USAGE_SALT --name preview` (an existing preview Worker; for new
  ones, `npx wrangler preview base-config secret put USAGE_SALT`). Without it the endpoint answers
  500 and stores nothing. **Never change it:** every install would become a new one, and a forget
  would no longer find the rows stored under the old salt.
- Schema: `migrations/0003_usage_batches.sql`: one row per request, its sessions in `sessions_json`.
- Code: `src/lib/endpoints/usage.ts` (the batch), `src/lib/usage-summary.ts` (the summary's parse),
  `src/lib/retention.ts` and `src/server.ts` (retention).
- **The report:** `node scripts/usage-report.mjs [--remote | --preview] [--since 30d] [--version x.y.z] [--include-unknown]`
  prints Markdown: installs and returns by the week first seen, versions, machines, frame rates per
  mode and per GPU, load times, time per mode, feature use and the funnel, blocks placed, and
  flight outcomes. A build from a branch (a version like `0.6.0-12-g25e7a0f`) has no release file,
  so seeing a playtest's sessions takes `--include-unknown`. It reads the local database by
  default; `node scripts/seed-usage-local.mjs` fills that with made-up sessions (`--clear` removes
  them).
- Smoke test with writes (a summary, then its forget, about a minute):
  `node scripts/smoke-api.mjs <preview url> --client-key <preview GAME_CLIENT_KEY>`.
- Look at rows directly (keep a query on one line: `npx` on Windows cuts it at the first newline):

```bash
npx wrangler d1 execute voidmech-site --remote --command "SELECT s.value->>'version' version, COUNT(DISTINCT install_hash) installs, COUNT(*) sessions FROM usage_batches, json_each(sessions_json) s WHERE s.value->>'unknown_version' = 0 GROUP BY 1"
```
