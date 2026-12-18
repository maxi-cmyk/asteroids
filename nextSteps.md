# Next steps

Updated 2026-12-18. This file contains remaining work in priority order. Completed work is
archived in `docs/nextSteps-2026-12-18.archive.md`, `docs/nextSteps-2026-12-10.archive.md`,
`docs/nextSteps-2026-12-09.archive.md`, and git history
(`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

**Priority: playtest and tune (R1), then LAN (S3–S4),
then website features and deployment (W1–W3, R6–R8).**
Local co-op is the only multiplayer mode; LAN and online play reuse its rules.
Optional items remain optional and need an explicit build-or-defer decision before shipping.

The implemented rules live in `web/COMBAT.md`; art in `web/assets/ART.md`; architecture in
`web/ARCHITECTURE.md`; design rationale in `DESIGN-DECISIONS.md`; networking in
`docs/NETWORK-AND-SECURITY.md`; verification evidence in `docs/ACCEPTANCE.md`.

## Priority order

| Order | Stage | Remaining outcome |
| --- | --- | --- |
| 1 | R1 | **Still pending:** final feature-complete human playtest and tuning, before LAN |
| 2 | S3 → S4 | Pre-LAN modularisation (`docs/MODULARISATION-PLAN.md` M1–M5), network foundation, LAN co-op, diagnostics and two-machine acceptance |
| 3 | W1 → W2/S5 → optional W3 | Website, online rooms, optional accounts/saves/leaderboards |
| 4 | R6 → R8 | Final browser/hardware checks, release tag and production deployment |

Stage IDs are retained for existing references. Within each stage, implement its remaining
checklist in order. Routine automated verification continues throughout; R1 is the deferred
human playtest, not a reason to skip checks while building features.

---

## R1. Final feature playtest and tuning — still open, deferred

**Do this after the gameplay feature phase, immediately before starting S3/S4 LAN work.**
It is not a prerequisite for building the remaining local features. Release tagging waits until R8.
R1 must pass before LAN development and public website publishing; repeat targeted checks
if later networking or website changes affect gameplay.

- [ ] **Final feature-complete playtest** (2–4 people; `docs/PLAYTEST-PROTOCOL.md`; the fight log exports
  JSON). Targets: the Sentinel cleared first try by a new player with 3 lives; the Zodiarch
  takes most players several attempts; fight lengths inside the `COMBAT.md` table, with people
  taking about 1.5× the bot.
- [ ] **Questions to answer in play:**
  - **Tidecaller:** does the bubble shield make it clear the bubbles go first? Should the
    bell take damage only while it contracts (now: any time)?
  - **Bastion:** does the reworked ramming run feel threatening and fair? Its outriggers
    (±98 px) reach past the lane (±70 px) without hurting: widen the lane or let the engines hurt.
  - **Ninefold & Kindle (Ember Wastes):** do Ninefold's Phase 2 Cinder Pounce and Phase 3 Solar
    Flare Ring read clearly? Does Kindle's basalt plate opening feel long enough?
  - **Solstice (The Rift):** are the two Key-Star siphon nodes readable as the way to crack the
    petals open?
  - **Ringwarden:** most bot hits come from the repel ring and the prism beam. Are they readable?
  - **Act 2 bosses & Arbiter:** do the 2026-12-10 projectile reductions make Act 2 ramp cleanly
    from Level 7 (Syzygy) through Level 12 (Arbiter)?
  - **VfxSmith effects and Reduce flashing (2026-12-11):** do the new hit, shield, warp and
    explosion effects read at speed? With Reduce flashing on, are there no full-screen flashes
    left? Is the Nova charge hum silent while the practice drawer, quit dialog or upgrade bay
    is open (verified on the audio graph, not by ear)?
  - **S9 Upgrade Bay & Prestige balance:** tune track costs/caps against P0–P3 boss times;
    decide whether an optional auto-open/bank-all bay setting or in-visit refund is needed.
- [ ] **Tune from the logs:** `BOSS_K`, rest lengths, window lengths, per-attack frequency,
  pickup drops at phases 2 and 3. One change per commit, with the evidence in the message.
- [ ] **Re-verify after tuning:** every boss beatable without pickups or laser at 1×
  multiplier, each with a faster mechanic route. Re-run `node tests/boss-baseline.mjs 5 0,1,2`
  and update `COMBAT.md`.
- [ ] **Full feature acceptance:** play all 12 campaign levels with keyboard and controller;
  verify a co-op level on two physical input devices. Check the Variant A+C UI across all screens,
  clear/failure/final-level states, save migration, all weapon families, prestige, Act 2,
  C4 achievements, and S9 Endless Upgrade Bay.
- [ ] **Design questions:**
  - Event pull: keep or cut (calm forces already removes it).
- [ ] **Only if the playtest asks for them:**
  - **The fox run** for Ninefold, if the fight needs more variety.
  - **A boss backstop barrier**, if someone finds a safe spot behind a boss.

---

## The three ways to play together

Co-op (local now, LAN in S4, online in S5) is offered as three options in one lobby,
using one rules engine and one codebase:

| Option | Where the game runs | Who needs what | Built in |
| --- | --- | --- | --- |
| **Local** | In each browser, one computer, no server | Two input devices on one machine | Done (local co-op) |
| **LAN** | The same Node server, started on one player's computer (`npm run host`) | Both on the same network; the guest opens `http://<host-ip>:<port>/` | S4 |
| **Online** | The same server in a container on a cloud host | Internet; a room code or invite link; `wss://` | S5 |

Rules: the lobby never shows an option that does not work yet (Local first, then LAN,
then Online); the server image for Online is the same program as `npm run host`, so LAN
and Online cannot drift apart. On LAN that server also serves the page (same origin); online
the page comes from Vercel and connects to the room server at `wss://rooms.<domain>/ws`
(decision N3 in `docs/NETWORK-AND-SECURITY.md`).

### LAN vetting notes (recheck when S3 starts)

- **The scene is bigger than the plan assumed.** Re-measure `scene-layout.mjs` first; the codec
  target (under 20 kB/s per client) stays.
- **Painter memory.** Several painters remember earlier frames (shatters, exhaust and missile
  trails, tendrils, blocked-shot sparks). With snapshots at 25 Hz and interpolation they will see
  half as many distinct frames. S3.2 must list every painter that compares frames and either move
  the fact into the event list or make the painter tolerant of gaps.
- **Sound.** The boss sound observer also compares scenes; the same audit applies.
- **`ws` is still needed.** Node has a built-in WebSocket *client* but no server; `ws` stays
  the one runtime dependency (decision 2). Ask before installing it.
- **Browsers' local-network rules.** The same-origin design (guest opens `http://<host-ip>:<port>/`
  served by the host) avoids Chrome's private-network prompt; never offer LAN from the public site.
- **Gamepads on the guest.** The Gamepad API may require a secure context or `localhost` on
  some browsers. Test this first in S4 (Chrome, Safari, Firefox); if it bites, serve HTTPS with a
  self-signed certificate or fall back to keyboard.
- **Joining.** Show the join address as a QR code and a short link in the host lobby as well as text.

---

## S3. Network foundation (after R1; for LAN and hosted play)

Single authoritative server whose snapshots clients only render; clients never advance the
simulation themselves. Replays are for desync checks and tests.

- [ ] Complete pre-LAN modularisation ([Modularisation plan](docs/MODULARISATION-PLAN.md) M1–M5,
  plus M5 art-tool / M8 shared C++ splits in `git show 213149f:docs/nextSteps-2026-11-19.archive.md`)
  before freezing the LAN protocol.
- [ ] Record the first hosted `.github/workflows/check.yml` CI pass on GitHub after pushing
  `dev` / `main` (and verify Linux LLVM/`wasm-ld`, web checks, host tests, and PlatformIO build).

**S3.1 Spike: headless engine under Node.** Tools: Node, `wasm-host.mjs`.
- [ ] Run `WasmHost` in a Node process with no DOM; loop it at 20 ms ticks with a drift-corrected
  timer; confirm CPU cost per room per tick so S5 can size hosting.
- [ ] Confirm which parts of the engine need the browser (audio, storage bridge, records)
  and give each a no-op or server-side implementation.

**S3.2 Scene completeness audit** (`docs/NETWORK-AND-SECURITY.md` §7).
- [ ] Verify the scene alone is enough to render everything and drive every sound cue. Move any
  missing locally-derived facts into the scene or an **event list** appended to each snapshot.
- [ ] Identify state not in the scene that a late joiner or reconnecting client needs (record
  tables, unlock state, run statistics).

**S3.3 Snapshot format.** Tools: Node, codec test.
- [ ] Measure current scene length and raw bytes/client at 50 ticks/s. Design a compact binary
  snapshot (quantised int16 positions, live entities only, delta against last ack, 25 Hz with
  client interpolation). Target under 20 kB/s per client in busy boss fights.
- [ ] Write the codec as a pure shared module with round-trip and fuzz tests.

**S3.4 Input protocol.**
- [ ] Sequenced input frames `{seq, tick, stick, aim, buttons}` sent at tick rate; server stores
  latest per player, ignores duplicates/stale frames, caps queue length, and acks `seq`.
- [ ] Define the server-side input delay buffer (1 tick) and late-input handling (repeat last,
  never stall the room).

**S3.5 Write `docs/NET-PROTOCOL.md`** (settle open decisions in `docs/NETWORK-AND-SECURITY.md`
first). Message list with version byte, build hash compatibility check, size limits, and reconnect
handshake. Review before building S4.

**S3 done when:** a headless server tick loop runs a full co-op fight from recorded inputs,
the codec round-trips, and the protocol document is agreed.

---

## S4. LAN co-op (after S3)

First network release: the completed co-op rules on two machines, one hosting.

**S4.1 Server package** (`web/server/`, Node, depends on `ws`).
- [ ] Room object: owns one headless engine, two player slots, latched roster, tick loop,
  snapshot fan-out, and shared run options (friendly fire).
- [ ] Authority rules: server owns collisions, damage, pickups, RNG, scores, combos, and power-up
  expiry; clients never submit scores or damage.
- [ ] Security for LAN (`docs/NETWORK-AND-SECURITY.md` §5–6): explicit opt-in to listen on all
  interfaces with printed warning, optional passcode, WebSocket `Origin` check, message size/rate
  limits, lobby note that LAN traffic is unencrypted.
- [ ] `npm run host` starts the server and serves the built game from the same port; print LAN addresses.
- [ ] Host setup note in `docs/SETUP.md`: macOS firewall prompt, same-subnet requirement, AP isolation.

**S4.2 Client network layer** (`src/net/`).
- [ ] `NetSession` implementing the same interface as `SoloSession` / `CoopSession` (`app/sessions.mjs`).
- [ ] Snapshot buffer (~2-snapshot interpolation delay), input send loop, local input feedback.
- [ ] Connection state machine: connecting, lobby, playing, paused, reconnecting, closed.

**S4.3 Lobby UI.**
- [ ] Play → Co-op → **Local** / **LAN** / **Online** (only built options appear). LAN: **Host
  game** (address + room code + QR), **Join game**. Player slots, colours, profile choice, ready
  states, friendly-fire setting, build-version mismatch message.
- [ ] Reuse local co-op lobby components and release-before-start guards; keyboard/controller/mouse.

**S4.4 Pause.**
- [ ] Pause request goes to the server; server pauses the room and broadcasts who asked; only
  requester or host resumes.

**S4.5 Disconnect and reconnect.**
- [ ] 10-second grace period: room pauses, ship stays, other player sees "waiting for P2";
  returning client resumes same slot via resume token.
- [ ] No host migration. Clean host-exit notice; finished run results delivered before room closes.

**S4.6 Diagnostics.**
- [ ] Measure RTT, jitter, snapshot staleness and loss; show in lobby and Pause; small gameplay
  warning only when degraded.
- [ ] Decide on client-side movement prediction from LAN measurements (if input-to-motion > ~80 ms).

**S4.7 Records for network play.**
- [ ] Separate record namespace from local co-op and solo; each machine keeps its own bests.

**S4.8 Automated tests.**
- [ ] Unit tests (codec, input sequencing, room state machine, reconnect token) + Node integration
  test (server + 2 scripted clients playing a boss fight, asserting identical final scores).
- [ ] Optional Playwright test through host → join → ready → play.

**S4.9 Real-network acceptance.** Tools: second computer, net-conditioner proxy, gamepads.
- [ ] Two machines over LAN with a gamepad on each; verify loadouts, campaign, Endless upgrades,
  achievements, and scoring.
- [ ] Inject latency (50 / 100 / 200 ms), jitter, 2–5% loss, duplicate/late inputs, and reconnect;
  scores and attribution agree on both machines.
- [ ] Host departure and late join handled cleanly. Record results in `docs/ACCEPTANCE.md`.

---

## Website features — after LAN acceptance

Build W1, then W2/S5, then W3 only if selected. Prepare and test privately; public production
deployment is the final R8 step after R6. Planned stack: Vercel (page/API), Railway (room
server, Redis, optional Postgres), optional Clerk. Revalidate terms and pricing before provisioning.

### W1. Static site (the completed local game)

- [ ] **Host: Vercel.** `vercel.json` at repo root (`cd web && npm ci && npm run build`,
  output `web/dist/site`, or GitHub Actions prebuilt deploy via `vercel deploy --prebuilt`).
- [ ] **Previews:** `main` → production (tagged releases), `dev` → fixed staging alias,
  feature previews protected/off, `firmware/`-only commits skip web builds.
- [ ] **Headers & hashing:** `Content-Type: application/wasm`, strict CSP (`default-src 'self'`),
  `X-Content-Type-Options`, `Referrer-Policy`, content-hashed asset names with long cache lifetimes
  and short cache on `index.html`.
- [ ] **Optional:** service worker/manifest for offline install; self-hosted stack-trace-only error
  reporting endpoint on W2.
- [ ] **Privacy note** in Help: nothing leaves the browser in W1.
- [ ] **Acceptance:** Chrome, Safari, Firefox, mid-range laptop, stress budget; records survive
  refresh and deploy.

### W2 / S5. Online rooms

Same rules and protocol as LAN, running the same server packaged as a container on **Railway**
(one replica per room service — never add replicas because Railway has no sticky sessions; scale
via separate room services + Redis room directory) with **Redis** for room directory, rate limits,
and 10 s reconnect-token TTLs.

- [ ] **S5.1 Container & build:** multi-stage `Dockerfile` (Stage 1 builds `dist/` + `game.wasm`,
  Stage 2 `node:*-slim` non-root with `HEALTHCHECK`), `.dockerignore`, env vars (`PORT`,
  `MAX_ROOMS`, `MAX_ROOMS_PER_IP`, `ALLOWED_ORIGINS`, `LOG_LEVEL`, `REGION`, `PUBLIC_URL`,
  `REDIS_URL`, `DATABASE_URL`), `deploy/railway.json` + `vercel.json`, GitHub Actions GHCR publish
  on tag, 20 s WebSocket keepalive ping, graceful redeploy handling.
- [ ] **S5.2 Rooms:** private room codes, capacity limits, ready checks, idle/abandoned cleanup,
  per-connection message size/rate limits, strict input validation.
- [ ] **S5.3 User-readable errors:** room not found, full, version mismatch, busy, connection lost.
- [ ] **S5.4 Operations:** structured logs, graceful shutdown notice, restart behaviour, one-page runbook.
- [ ] **S5.5 Capacity:** set room cap from S3.1 CPU cost; load-test with scripted bot clients.
- [ ] **S5.6 Security pass:** complete `docs/NETWORK-AND-SECURITY.md` §5 and §8 checklist.
- [ ] **S5.7 Acceptance:** two machines on different networks over TLS, high latency/loss,
  reconnect, simultaneous rooms, server restart mid-run (both hosted and local-container LAN).

### W3. Accounts, cloud saves and leaderboards (optional; decide before building)

Guests always keep the full game. Build only if cloud save sync, global leaderboards, or
friends/invites are wanted. Planned stack: **Clerk** + **Railway Postgres** (only servers touch
the database).

- [ ] **Auth & DB:** Vercel `/api` + room server verify Clerk session tokens; tables `players`,
  `saves`, `runs`, leaderboard views; no email/name stored by game.
- [ ] **Cloud save sync:** merge local + cloud saves (larger bests, union of unlocks, newer settings).
- [ ] **Verified leaderboards:** only server-simulated online runs or server re-simulated solo
  replays (WASM under Node in `/api`, capped size/length, rate-limited). Three-letter initials only.
- [ ] **Developer role:** server-checked Clerk public metadata for live dev tools.
- [ ] **Deletion & legal:** Settings account deletion + Clerk webhook cleanup, data export, privacy
  policy, terms, 13+ account age requirement.
- [ ] **Security updates:** update `docs/NETWORK-AND-SECURITY.md` (N6, Clerk bot protection & email
  verification, weekly Postgres backups, `/api` rate limits).

---

## R6. Final release checks (after LAN and website implementation)

Music rights and code licence checks are complete and archived; re-verify only if new assets or
dependencies are added.

- [ ] Stress test on a mid-range laptop: `cd web && npm run stress`, then
  `stress.html?auto=1&boss=5&phase=2&seconds=60` in front (no frame > 25 ms after first); record
  in `docs/ACCEPTANCE.md`.
- [ ] Firefox replay: `replay.html?check=1`; compare hash with Safari, Chromium, and Node.
- [ ] Final Chrome/Safari/Firefox checks against the staged build (records persistence, input
  devices, optional offline install).
- [ ] Re-run feature, LAN, and online acceptance affected by post-R1 changes.

## R8. Release and deploy — last

- [ ] Protect `main` (PRs + passing checks, no force-push/deletion) and `dev` (no force-push/deletion).
- [ ] Wire staging (`dev`) and production (`main`) with separate Redis/Postgres; skip site builds
  for `firmware/`-only changes.
- [ ] Run `cd web && npm run check`, `sh engine/tests/run_host.sh`, and `pio run` on RC; update
  `README.md`, `COMBAT.md`, Help, `SETUP.md`, `ACCEPTANCE.md`, and `CHANGELOG.md`.
- [ ] Confirm R1, R6, S4, and selected website acceptance are complete; choose release version.
- [ ] Merge `dev` → `main` with merge commit, tag on `main`, push tag, deploy, smoke-test
  production, and record rollback instructions.

---

## Standing rules (every stage)

- Solo and practice keep working at every commit.
- Branches (B1): work on `dev`; `main` only by a release pull request from `dev` or a hotfix;
  every merge to `main` is tagged.
- Before merging: `cd web && npm run check`, `sh engine/tests/run_host.sh` from repo root, and
  `pio run` whenever shared C/C++ changes. A new scene field means scene golden and layout test
  change in the same commit.
- Per-player shot ownership, 2× pending events, laser/shield state, CPS, accuracy, chains,
  results and profile records carry through every mode. Friendly hits never count as enemy
  accuracy or score.
- New modes appear in navigation only when they work. Reuse Home → Play, lobby, pause, results,
  and Records instead of adding pages.
- Update `COMBAT.md`, `README.md`, `SETUP.md`, Help, and `CHANGELOG.md` with each release.
- Keep evidence types separate in `docs/ACCEPTANCE.md`: automated, rendered, physical input,
  two-machine. Anything not performed stays unchecked.

---

## Open decisions

| # | Question | Blocks | Proposed |
| --- | --- | --- | --- |
| 11 | Portable power and enclosure (S8.7) | None (S8 shipped wired) | Optional; defer or build separately |
| 2 | Allow `ws` as the one runtime dependency, and put the server in `web/server/` | S4 | Yes |
| 3 | Client-side prediction for the local ship | S4.6 | Decide after measuring LAN latency |
| 26 | A domain name | W1 (and Clerk production) | Buy one before W1 |
| 23 | Do we want accounts at all, and for what (cloud saves, global boards, friends)? | W3 | Optional accounts, guests keep the full game; build after W2 |
| 24 | Auth and database provider | W3 | Clerk, with Postgres in the Railway project; only servers touch the database |

---

## Tools needed

**Already installed and used:** Node 26, Homebrew `llvm` + `lld`, Xcode command-line tools,
PlatformIO, Prettier, ESLint, `postcss`, Python 3 with Pillow, NumPy and fontTools, the
built-in browser pane, Safari, Chrome, `web/tests/boss-bot.mjs` and `web/tests/boss-baseline.mjs`.

**To acquire (ask before installing any package):**

| Tool | Needed by | Notes |
| --- | --- | --- |
| 2–4 playtesters, a screen recorder, a notes sheet | R1 | Real-player tuning |
| A mid-range laptop | R6 | Stress budget |
| Firefox | R6, W1 | Replay check and browser acceptance |
| A domain name | W1, W3 | Clerk production needs one |
| Vercel account (and Vercel CLI if prebuilt deploy from CI) | W1 | Recheck plan terms and limits before provisioning |
| Two physical gamepads (identical pair + different brand) | S4 | Same model twice is an acceptance case |
| Second computer on same network + phone hotspot | S4, W2 | Two browser tabs are not acceptance |
| `ws` npm package | S4 | The one new runtime dependency |
| Playwright (dev dependency, optional) | S4.8 | Two-context lobby tests |
| Lossy/latency proxy script (`web/dev/net-conditioner.mjs`) | S4.9 | Written in Node |
| `cloudflared` or `ngrok` | W2 testing | Quick `wss` tunnel before real hosting |
| Docker (Desktop or Colima), GHCR, GitHub Actions | W2 | Build and test image locally first |
| Railway account & CLI; Redis service | W2 | Set usage limit before first deploy |
| Redis client in room server (`ioredis` or `redis`) | W2 | Ask before installing |
| Clerk account; Railway Postgres; `@clerk/backend` + Postgres client | W3 | Only if W3 goes ahead |
| ESP32 DevKit, SSD1306 OLED, joystick, button, passive buzzer; PlatformIO monitor | S8 | Wiring in `firmware/HARDWARE.md` |
| Battery, charger board and enclosure | S8.7 | Optional |
