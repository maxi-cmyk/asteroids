# Next steps

Updated 2026-12-11. This file contains remaining work in priority order. Completed work is
archived in `docs/nextSteps-2026-12-10.archive.md`, `docs/nextSteps-2026-12-09.archive.md`, and
git history (`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

**Priority: finish local polish & handheld, then playtest and tune (R1), then LAN (S3–S4),
then website features and deployment (W1–W3, R6–R8).**
Local co-op is the only multiplayer mode; LAN and online play reuse its rules.
Optional items remain optional and need an explicit build-or-defer decision before shipping.

The implemented rules live in `web/COMBAT.md`; art in `web/assets/ART.md`; architecture in
`web/ARCHITECTURE.md`; design rationale in `DESIGN-DECISIONS.md`; networking in
`docs/NETWORK-AND-SECURITY.md`; verification evidence in `docs/ACCEPTANCE.md`.

## Priority order

| Order | Stage | Remaining outcome |
| --- | --- | --- |
| 1 | S8 | Barebones ESP32 handheld release; decide on optional portability |
| 2 | Maintenance / B1 | Remaining M5/M8 refactors, clean commits on `dev`, and hosted GitHub Actions CI verification |
| 3 | R1 | **Still pending:** final feature-complete human playtest and tuning, before LAN |
| 4 | S3 → S4 | Network foundation, LAN co-op, diagnostics and two-machine acceptance |
| 5 | W1 → W2/S5 → optional W3 | Website, online rooms, optional accounts/saves/leaderboards |
| 6 | R6 → R8 | Final browser/hardware checks, release tag and production deployment |

Stage IDs are retained for existing references. Within each stage, implement its remaining
checklist in order. Routine automated verification continues throughout; R1 is the deferred
human playtest, not a reason to skip checks while building features.

---

## S8. ESP32 handheld: barebones single-player release

S8 work happens on a feature branch off `dev`; the handheld-only code is in `firmware/` (B1).
The firmware (`engine/` and `firmware/`) is the original game: rocks, waves, multishot and shield
pickups, chain scoring, a persistent top-five table with initials, a demo, buzzer sound, on a
128×64 monochrome OLED with a joystick and one fire button. It has **no bosses, no aim, no laser
and no hulls**. The web engine already compiles the shared `engine/src/*.cpp` files (see
`web/native/bridge.cpp`) and layers co-op, bosses and combat on top in `web/native/`, so the two
share a base. The goal of this stage is a polished, small handheld build that is also a good
hardware and C++ learning project, not parity with the browser.

**Hardware limits to design around:** 128×64 one-bit display, one fire button and one
stick that only moves the ship in 2D. There is **no aiming**: shots always go right, so the
player lines up a shot by moving to the target's height. Also: a passive buzzer (one tone at
a time, no music files), about 520 kB RAM and a few MB of flash shared with the radio stack
(Wi-Fi stays on for entropy), I²C refresh time that caps frame rate.

**S8.0 Scope (settled 2026-10-26, updated 2026-12-13).** The "barebones" set:
- **In:** everything the firmware already does, the single-player combo rule from S2 (already in
  `engine/core/scoring.c`), region pacing as a simple wave counter `W<n>` shown on the HUD
  (already done), Sentinel-lite boss every 5th wave (S8.3), the highscore table with initials,
  pause, demo, and a **Settings screen** with a **Press to fire / Hold to fire** toggle
  (default Press to fire, persisted in NVS).
- **Out:** co-op, any network, hulls and unlocks, laser, mute/volume toggle, music, tiers,
  Endless power-ups.

**S8.1 Baseline and budget.** Tools: PlatformIO, serial monitor.
- [ ] Build the current firmware and record flash and RAM use (`pio run -t size`, recorded in
  `docs/SETUP.md`), plus hardware-measured frame time per loop, I²C refresh time (400 kHz vs
  800 kHz), `game_ms / wall_ms` ratio, and worst-case free heap on the board.
- [ ] Set realistic budgets: under 70% of flash on default `esp32dev` partition (`<WiFi.h>`
  RF entropy takes ~60% baseline), under 50% of dynamic RAM/free heap at the worst moment,
  50 fps target (verify I²C 400 vs 800 kHz on hardware so `game_ms` does not drift behind
  wall-clock audio).

**S8.2 Pull shared logic into the platform-free core.** Tools: strict C17 flags, host tests.
- [x] `engine/core/scoring.c`, `engine/core/difficulty.c`, `engine/core/score_table.c`, and
  `engine/core/sentinel_lite.c` are in `engine/core/`.
- [x] C-compatible headers, `.clang-format` (`tools/format-core.sh`), strict-C17 host tests in
  `engine/tests/host/core_test.c`, and web build (`npm run check`) all pass.

**S8.3 One boss, simplified for a right-shooting ship.**
- [x] **Sentinel-lite** every fifth wave (`engine/core/sentinel_lite.c`): plate-rhythm fight
  with shots only while the plate is open (18 HP, cap 3 hits/window), lance lane with 900 ms
  dashed warning, and three-needle fan; Alert mode at ≤ 50% health.
- [x] Fairness rules in core: harmless entrance, every lethal hazard warned, safe corridor
  ≥ 20 px across the 54 px playfield, projectile cap (`SENTINEL_SHOT_MAX = 6`), dying clears
  shots/active attack without resetting boss HP or Alert.
- [x] 1-bit closed/open sprites via `engine/include/sprite.h` (`drawPixel` rows, portable
  across ESP32/WASM/host).
- [x] Warning cues on a monochrome screen: dashed blinking lance line, blinking fan tick, and
  rising buzzer warning tone (`SFX_BOSS_TELL`).
- [x] Host-tested through C17 core (`core_test.c`) and gameplay (`test_wave5_sentinel_boss`);
  simulated fight length lands inside 30–45 s.

**S8.4 Input and feel.**
- [ ] Re-check joystick calibration at boot, deadzone, diagonal speed cap, double-click
  pause and debounce with the final game on hardware; adjust constants in `config.h` only.
- [x] Locked to **shots only, no laser**; Settings screen (`STATE_SETTINGS`, joystick click
  from menu) switches between **Press to fire** (default) and **Hold to fire**
  (`HOLD_FIRE_INTERVAL_MS` in `config.h`), persisted in NVS (`hold-fire`).

**S8.5 Display and sound.**
- [x] 1-bit sprite pass (2026-12-11, `engine/include/sprite.h`): solid ship sprite with engine
  flicker that stays inside the shield halo, chevron/diamond pickup icons, ship-shaped life icons,
  rotating craters on medium and large rocks, a `W<n>` wave counter on the HUD (the S8.0 wave
  counter) and a ship flying under the title. Checked in the browser OLED build and `pio run`;
  not yet seen on the real panel.
- [x] Flash is 60.6% (`794,353 / 1,310,720` bytes) and static RAM is 14.6% (`47,836 / 327,680`
  bytes) with Sentinel-lite and Settings included, within the 70% default-partition budget.
- [ ] HUD fits 128×64: lives, score, chain multiplier and timer underline, wave or boss
  health bar (verified in `display_test.cpp`; check legibility at arm's length on real panel).
- [ ] Buzzer: effects only, plus boss sting (`SFX_BOSS_STING`) and lance tell (`SFX_BOSS_TELL`)
  above `SFX_SHOOT` priority; non-blocking patterns. Verify audibility on real passive buzzer.

**S8.6 Verification.** Tools: ESP32, PlatformIO, serial monitor, host harness.
- [x] `sh engine/tests/run_host.sh` (strict C17 + UBSan), `cd web && npm run check`, and
  `pio run` are green.
- [ ] Flash and play: a full run past wave 5 and the boss, toggle Settings fire mode, pause,
  game over, initials, power cycle and confirm table + setting persist, a corrupted table loads
  empty, 10-minute soak with no heap growth or watchdog reset.
- [x] Update `README.md` (controls, rules) and `docs/SETUP.md` (wiring, flashing, budget).

**S8.7 Make it portable (optional).** Tools: battery, charger board, enclosure.
- [ ] Power from a LiPo through a charger board; measure runtime. With Wi-Fi left on for
  entropy the draw is higher: evaluate whether the hardware RNG alone is enough once the
  radio is off, and keep the "never use a software PRNG" rule if so.
- [ ] Enclosure, button placement, a power switch, and a photo for the README.

**S8 done when:** the handheld plays a full run including one boss on real hardware,
host and strict-C17 checks pass, the budgets hold, and the README describes the build.

---

## Maintenance and B1 follow-up (before R1)

Architecture review and staged changes: [Modularisation plan](docs/MODULARISATION-PLAN.md).
Narrower runtime dependencies and explicit C++ contexts/translation units still need M1–M5
before the LAN protocol is frozen.

- [ ] M5 art tools and M8 shared C++ clean-up: use the retained plans in
  `git show 213149f:docs/nextSteps-2026-11-19.archive.md`. Keep structural moves separate from behaviour changes;
  shared `engine/src/asteroid.cpp` and `engine/src/game.cpp` affect both browser and ESP32.
- [ ] Save the feature work in reviewable commits on `dev`, keeping structural moves and
  behaviour changes separate where still possible.
- [ ] New files under `web/assets/` must be added with `git add -f` (the folder is ignored
  except for a few subfolders) or `build.mjs` fails on a fresh clone with "Required assets
  missing". The VfxSmith sheets, rocks, Act 2 boss sheets and two UI icons were staged this way
  on 2026-12-11 but are not committed yet.
- [ ] Endless upgrade bay (S9): the bay now waits for the boss death to finish, but the engine
  still starts the next wave 1.2 s after the kill, so a few rocks can enter during a long death
  before the bay opens. Hold the wave in the engine only together with headless/demo handling
  for the open bay (an earlier attempt stalled the Home demo and the flawless-pay test).
- [ ] Verify `.github/workflows/check.yml` on GitHub: Linux LLVM/`wasm-ld`, web checks,
  engine host tests and conditional PlatformIO build. Workflow authoring is complete;
  a verified hosted run is not recorded. Fix failures found there.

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
| 11 | Portable power and enclosure | S8.7 | Optional; do after the firmware is accepted |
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
