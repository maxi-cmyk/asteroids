# Next steps

Updated 2026-12-18. This file contains remaining work in priority order. Completed work is
archived in `docs/nextSteps-2026-12-18.archive.md`, `docs/nextSteps-2026-12-10.archive.md`,
`docs/nextSteps-2026-12-09.archive.md`, and git history
(`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

**Priority: LAN (S3–S4), then narrowed R1 human audit (UI/UX flow, Act 2 bosses, Endless),
then website features and deployment (W1–W3, R6–R8).**
Local co-op is the only multiplayer mode; LAN and online play reuse its rules.
Optional items remain optional and need an explicit build-or-defer decision before shipping.

The implemented rules live in `web/COMBAT.md`; art in `web/assets/ART.md`; architecture in
`web/ARCHITECTURE.md`; design rationale in `DESIGN-DECISIONS.md`; networking in
`docs/NETWORK-AND-SECURITY.md`; verification evidence in `docs/ACCEPTANCE.md`.

## Priority order

| Order | Stage | Remaining outcome |
| --- | --- | --- |
| 1 | S3 → S4 | Thin M1 seam (`NetRuntime` + `UpgradeBay` actions), headless Node network foundation, LAN co-op, diagnostics and two-machine acceptance |
| 2 | R1 | **Narrowed human audit (after/parallel with LAN):** UI/UX flow, Campaign Act 2 bosses, and Endless as a whole (S9 Upgrade Bay & Prestige balance) |
| 3 | W1 → W2/S5 → optional W3 | Website, online rooms, optional accounts/saves/leaderboards |
| 4 | R6 → R8 | Final browser/hardware checks, release tag and production deployment |

Stage IDs are retained for existing references. Within each stage, implement its remaining
checklist in order. Routine automated verification continues throughout; R1 is the remaining
human audit (no longer blocking S3/S4 LAN development).

---

## R1. Final feature playtest and tuning — narrowed, after LAN

**Scope narrowed 2026-12-18:** LAN (S3–S4) now runs first; R1 focuses on the remaining
human audit areas — **UI/UX flow**, **Campaign Act 2 bosses**, and **Endless as a whole**
(including S9 Upgrade Bay & Prestige). Re-run targeted R1 checks on any gameplay touched by LAN.

- [ ] **UI/UX flow audit** (Variant A+C across all screens, lobby → launch → results/retry/next,
  practice drawer, keyboard + controller navigation, clear/failure/final-level states, save
  migration, all weapon families, and C4 achievements).
- [ ] **Campaign Act 2 bosses audit** (2–4 people; `docs/PLAYTEST-PROTOCOL.md`; fight log JSON):
  verify the 2026-12-10 projectile reductions make Act 2 ramp cleanly from Level 7 (Syzygy)
  through Level 12 (Arbiter), plus open boss balance questions (Tidecaller bell window, Bastion
  outriggers, Ninefold phase clarity, Kindle basalt opening, Solstice key-star readability,
  Ringwarden repel/prism clarity).
- [ ] **Endless as a whole (S9 Upgrade Bay & Prestige P0–P3):** tune track costs/caps against
  P0–P3 boss times; decide whether an optional auto-open/bank-all bay setting, in-visit refund,
  or event pull toggle is needed; verify Nova charge hum stays silent while overlays/bay are open.
- [ ] **VfxSmith & Reduce flashing:** verify hit, shield, warp and explosion effects read at
  speed, and zero full-screen flashes remain with Reduce flashing enabled.
- [ ] **Tune & re-verify from logs:** tune `BOSS_K`/windows/phases if needed (one change per
  commit with log evidence); confirm every boss remains beatable without pickups/laser at 1×
  multiplier; re-run `node tests/boss-baseline.mjs 5 0,1,2` and update `COMBAT.md`.
- [ ] **Co-op physical two-device acceptance:** verify a co-op run on two physical input devices.
- [ ] **Only if playtesting asks for them:** Ninefold fox run or a boss backstop barrier.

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

### LAN vetting notes (updated 2026-12-18)

- **Scene size & co-op duplication.** `SCENE_FLOATS = 2232` (`8,928 B` raw) per pilot, and co-op
  exposes two scenes (`web_coop_player(0/1)` = `17.8 kB` raw/tick) that duplicate the shared world.
  LAN sends **one shared world + two player slices** (live pool slots only) at **50 Hz**,
  stateless and self-contained — no ack-delta baseline state and no 25 Hz interpolation buffer.
  Defer 25 Hz + delta coding (with frame-gap event extraction) to S5/WAN only if bandwidth needs it.
- **Missing non-scene facts.** Every snapshot must carry `toneHz` (`uint16` from `browser_tone`)
  so guests get classic square-wave SFX; room start carries `{ level, startPrestige, friendlyFire,
  loadouts[2], paints[2] }`; Endless runs carry `web_upgrade_state(0..1)` when pending/changed plus
  `upgrade_buy` / `upgrade_reroll` / `upgrade_ready` controls.
- **`NetRuntime` seam instead of full M1–M5/M8.** `WasmHost` already runs headless in Node with
  zero DOM. Do not block S3 on M2–M5, Python art splits, or C++ header splits (`M8`); S4.2 only
  needs a thin `NetRuntime` facade (pinned to `localSeat`) alongside `NetSession` and decoupling
  `upgrade-bay.mjs`'s 4 direct `runtime.api.web_upgrade_*` calls.
- **`ws` is still needed.** Node has a built-in WebSocket *client* but no server; `ws` stays
  the one runtime dependency (decision 2). Ask before installing it.
- **Browsers' local-network rules.** The same-origin design (guest opens `http://<host-ip>:<port>/`
  served by the host) avoids Chrome's private-network prompt; never offer LAN from the public site.
- **Gamepads on the guest (physical second-device check remaining).** The Gamepad API requires a
  secure context or `localhost` in Chromium/Safari; LAN lobby now displays an explicit plain-HTTP
  keyboard fallback notice when `!window.isSecureContext`. Physical second-machine controller
  verification remains open in S4.
- **Joining.** Show the join address as a QR code and a short link in the host lobby as well as text.

---

## S3. Network foundation (for LAN and hosted play)

Single authoritative server whose snapshots clients only render; clients never advance the
simulation themselves. Replays are for desync checks and tests.

- [x] **Minimal M1 seam only** (`NetRuntime` facade + `UpgradeBay` action seam — `M2–M5` from
  `docs/MODULARISATION-PLAN.md`, M5 art-tool splits, and M8 C++ splits deferred out of S3).
- [ ] Record the first hosted `.github/workflows/check.yml` CI pass on GitHub after pushing
  `dev` / `main` (and verify Linux LLVM/`wasm-ld`, web checks, host tests, and PlatformIO build).

**S3.1 Spike: headless engine under Node.** Tools: Node, `wasm-host.mjs`, `web/tools/net-spike.mjs`.
- [x] Run `WasmHost` in Node on `dist/game.wasm` with zero DOM and a drift-corrected 20 ms timer;
  confirm CPU cost per room per tick so S5 can size hosting (`0.0053–0.0220 ms/tick` typical,
  `0.0455 ms/tick` max-cap stress — ~219–455 active boss rooms/core at 50% CPU).
- [x] Verify headless `browser_tone` capture, `web_coop_player(0/1)`, `web_upgrade_state(0/1)`,
  `web_loadout`, determinism across two instances (`web/tests/headless-server.test.mjs`), and
  measure deduplicated live-entity sizes (`17,856 B/tick` raw / `892.8 kB/s` @ 50 Hz shrinks to
  `801–1,148 B/tick` / `40.0–57.4 kB/s` Float32, or `699–933 B/tick` / `34.9–46.7 kB/s` Int16,
  and `2,849 B/tick` Float32 / `1,806 B/tick` Int16 at max boss caps; empirical P0 vs P1 diff is
  only `41–67 / 2232` floats (`1.8%–3.0%`) with zero shared-world drift).
- [x] Confirm which parts of the engine need the browser (`audio.mjs` + `browser_tone` → forward
  `toneHz` in snapshots; `storage` bridge → `null` on server; local personal-best `records` →
  kept per-client) and give each a no-op or server-side implementation.

**S3.2 Scene completeness audit** (`docs/NETWORK-AND-SECURITY.md` §7).
- [x] Include non-scene state required for remote play: `browser_tone` (`toneHz` `uint16` in each
  snapshot), S9 `web_upgrade_state(0..1)` (while Endless bay is pending/changed) + `upgrade_buy` /
  `upgrade_reroll` / `upgrade_ready` controls, and room start config (`level`, `startPrestige`,
  `friendlyFire`, `loadouts[2]`, `paints[2]`).
- [x] Confirm 50 Hz lossless TCP LAN snapshots deliver every tick so `SceneObserver` and
  `BossSound` see no skipped frames (defer frame-gap event extraction to S5 if WAN uses 25 Hz).
- [x] Identify state not in the scene that a late joiner or reconnecting client needs (record
  tables, unlock state, run statistics, active upgrade bay draft).

**S3.3 Snapshot format.** Tools: Node, codec test (`web/src/net/snapshot.mjs`, `web/tests/net-protocol.test.mjs`).
- [x] Deduplicate co-op's two `2232`-float scenes into **one shared world + two per-player slices**
  (active pool slots only) + `toneHz` + optional `upgradeState`.
- [x] Build a **stateless, self-contained live-entity binary codec at 50 Hz** for LAN (quantised
  or float fields, active slots only — no ack-delta baseline state, no 25 Hz interpolator). Keep
  25 Hz + delta coding + interpolation deferred to S5 WAN only if measured WAN bandwidth requires it.
- [x] Write the codec as a pure shared module with round-trip and fuzz tests.

**S3.4 Input protocol** (`web/src/net/protocol.mjs`).
- [x] Sequenced input frames `{seq, tick, stick, aim, buttons}` sent at tick rate; server stores
  latest per player, drops duplicates/stale (`seq <= lastSeq`), caps queue length, and repeats the
  last input if a tick arrives late (never stall the room). No 1-tick input delay buffer or `seq`
  ack machinery on TCP LAN.
- [x] Define validated control messages for `pause`, `upgrade_buy`, `upgrade_reroll`, and
  `upgrade_ready`.

**S3.5 Write `docs/NET-PROTOCOL.md`** — done (`docs/NET-PROTOCOL.md`), capturing stateless LAN
snapshot + 20-byte input frame + control messages, strict `buildId` compatibility check, limits,
and reconnect handshake.

---

## S4. LAN co-op — implemented, simulated & two-tab browser verified (physical 2-machine gamepad test open)

First network release: the completed co-op rules across two browsers, one hosting (`npm run host`).

**Remaining non-localhost hardware check:**
- [ ] Test guest `navigator.getGamepads()` on a second physical computer over plain
  `http://<host-ip>:<port>/` (Chrome, Safari, Firefox); non-secure-context keyboard fallback notice
  is already built into the LAN lobby (`web/src/screens/lan-lobby.mjs`).

**S4.1 Server package** (`web/server/`, zero-dep Node: `ws.mjs`, `room.mjs`, `index.mjs`).
- [x] Room object: owns one headless engine, two player slots, latched roster, tick loop,
  snapshot fan-out, S9 Upgrade Bay state/actions, and shared run options (`{ level, startPrestige,
  friendlyFire, loadouts[2], paints[2] }`).
- [x] Authority rules: server owns collisions, damage, pickups, RNG, scores, combos, upgrades,
  and power-up expiry; clients never submit scores or damage.
- [x] Security for LAN (`docs/NETWORK-AND-SECURITY.md` §5–6): explicit `--lan` opt-in (`0.0.0.0`)
  with printed warning, CSPRNG 4-digit passcode, WebSocket `Origin` check, message size/rate
  limits, lobby note that LAN traffic is unencrypted (zero external deps via `web/server/ws.mjs`).
- [x] `npm run host` starts the server and serves the game from the same port; prints LAN addresses.
- [x] Host setup note in `docs/SETUP.md`: macOS firewall prompt, same-subnet requirement, AP isolation.

**S4.2 Client network layer** (`src/net/`: `client.mjs`, `net-runtime.mjs`, `net-session.mjs`, `qr.mjs`).
- [x] `NetSession` (matching `SoloSession` / `CoopSession`) paired with a thin `NetRuntime` facade
  pinned to `localSeat` (implementing `scene()`, `state`, `result`, `stats()`, `coop`, `level`, and
  upgrade actions) so `Presenter`, `GameLoop`, and `UpgradeBay` get local HUD/audio/rumble/bay
  while `session.players()` renders both ships.
- [x] Keep input send + snapshot receive outside `GameLoop`'s `hitStopUntil`; apply latest 50 Hz
  stateless snapshot directly (no 2-snapshot interpolation buffer for LAN).
- [x] Connection state machine: connecting, lobby, playing, paused, reconnecting, closed.

**S4.3 Lobby UI** (`web/html/lobby.html`, `web/src/screens/lan-lobby.mjs`, `web/styles/theme/lan.css`).
- [x] Play → Co-op → **Local** / **LAN** tabs (`LAN` shown only when `/api/lan-info` succeeds).
  LAN: **Host game** (code + share URL + inline SVG QR), **Join game**. Player slots, paints,
  loadout summary, Campaign level (1–12) / Endless prestige selection, ready states, friendly-fire
  setting, and build-version mismatch error handling.
- [x] Reuses local co-op lobby slot cards and release-before-start guards; keyboard/controller/mouse.

**S4.4 Pause.**
- [x] Pause request goes to the server; server pauses the room and broadcasts who asked; only
  requester or host resumes (verified in automated tests and two-tab Chromium pause UI).

**S4.5 Disconnect and reconnect.**
- [x] 10-second grace period: room pauses, ship stays, other player sees `#lanReconnectBanner`
  ("Waiting for Player N to reconnect…"); returning client resumes same slot via 128-bit token.
- [x] No host migration. Clean host-exit notice; finished `run_result` delivered before closing.

**S4.6 Diagnostics.**
- [x] Measure RTT, jitter, snapshot staleness and loss; show in lobby and Pause (`#lanPauseInfo`);
  small gameplay warning (`#lanWarn`) only when degraded.
- [x] Prediction threshold (>80 ms, accounting for `LOADOUT_VX`/`LOADOUT_VY`) kept off by default for
  LAN (1 ms measured RTT).

**S4.7 Records for network play.**
- [x] Separate `mode: 'lan'` record namespace and `LAN_SCORE_KEYS` team boards (`web/src/state/records.mjs`,
  `web/src/state/coop-records.mjs`, `web/html/records.html`); each machine keeps its own bests.

**S4.8 Automated tests.**
- [x] Unit & integration tests (`web/tests/net-protocol.test.mjs`, `web/tests/net-server.test.mjs`,
  `web/tests/headless-server.test.mjs`): codec round-trip, input norm/fuzzing, QR SVG, LAN records
  isolation, WS security (`Origin`, version mismatch, rate limits, host-only controls, bad token),
  2-player boss + Upgrade Bay WS run, and latency-conditioned reconnect with identical scores.
- [x] Two-tab Chromium browser verification through Lobby (QR + `?join=`) → Gameplay → Pause →
  Disconnect grace banner → Results → Records LAN Co-op (zero console errors).

**S4.9 Real-network acceptance.** Tools: second computer, `web/tools/net-conditioner.mjs`, gamepads.
- [ ] Two physical machines over LAN with a gamepad on each (verify hardware controllers over
  `http://<host-ip>:<port>/` + Endless Upgrade Bay full browser run).
- [x] `web/tools/net-conditioner.mjs` latency/jitter proxy test + reconnect in `net-server.test.mjs`;
  host close/grace expiry tested and recorded in `docs/ACCEPTANCE.md`.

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
