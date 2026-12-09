# Next steps

Updated 2026-12-09. This file contains remaining work in priority order. Completed work and
earlier plans are archived in `docs/nextSteps-2026-12-09.archive.md` and git history
(`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

**Priority: finish the game features first, then playtest and tune, then LAN, then website
features and deployment.** No early public-site launch or v0.3 release blocks feature work.
Version numbers and release tags will be chosen at release time rather than determining this order.
Local co-op is the only multiplayer mode; LAN and online play reuse its rules.
Optional items remain optional and need an explicit build-or-defer decision before the feature phase ends.

The implemented rules live in `web/COMBAT.md`; art in `web/assets/ART.md`; architecture in
`web/ARCHITECTURE.md`; design rationale in `DESIGN-DECISIONS.md`; networking in
`docs/NETWORK-AND-SECURITY.md`; verification evidence in `docs/ACCEPTANCE.md`.

## Priority order

| Order | Stage | Remaining outcome |
| --- | --- | --- |
| 0 | C3.2 (balance) | Tune Arbiter fight length against the Zodiarch's (`tests/level-baseline.mjs`) |
| 1 | S9 | Endless upgrade bay: points from minis and bosses spent on permanent upgrades (decide whether to fold S7 into S9) |
| 2 | C4 | Achievements across the completed gameplay features |
| 3 | S8 | Barebones ESP32 handheld release; decide on optional portability |
| 4 | Maintenance / B1 | Remaining M5/M8 refactors and hosted GitHub Actions CI verification |
| 5 | R1 | **Still pending:** final feature-complete human playtest and tuning, before LAN |
| 6 | S3 → S4 | Network foundation, LAN co-op, diagnostics and two-machine acceptance |
| 7 | W1 → W2/S5 → optional W3 | Website, online rooms, optional accounts/saves/leaderboards |
| 8 | R6 → R8 | Final browser/hardware checks, release tag and production deployment |

Stage IDs are retained for existing references. Within each stage, implement its remaining
checklist in order. Routine automated verification continues throughout; R1 is the deferred
human playtest, not a reason to skip checks while building features.

---

## C3.2 Arbiter balance follow-up (remaining from 2026-12-07 rework)

Stages 1–6 (engine core, own attacks, ten jurors, phase 3 & verdict, renderer, death & sound,
scene golden, guide/help, 23 tests, replay determinism) are complete and archived in
`docs/nextSteps-2026-12-09.archive.md`.

- [ ] **Balance:** scripted-pilot times per tier within ±15% of the Zodiarch's
  (`tests/level-baseline.mjs`, fight log). Counterplay is documented in `COMBAT.md`.
  Current baseline (2026-12-07): practice 80 / 84 / 90 s at tier I and 103 s at tiers II and III,
  against the Zodiarch's 40 / 54 / 53 s; the gap is the shared health curve (84 design hits at
  Act 2's last region vs 48 for the Zodiarch), and every Act 2 boss runs 48–113 s. Level 12:
  6/6 cleared, 92 / 108 / 119 s, 0.3 lives lost (par 160 s).

---

## S9. Endless upgrade bay: points spent on permanent ship upgrades (planned 2026-12-05)

Endless only (Campaign, Practice and the demo never show it). Every mini-boss and boss wave
pays **upgrade points**; after that wave a short **upgrade bay** opens and the pilot spends
them on permanent upgrades for the rest of the run (damage, fire rate and the rest below).
A long run gets stronger by the player's own choices, which offsets the prestige speed-ups.
Web engine only (`web/native/`); the ESP32 build is out of scope.

**Relationship to S7 (decide first, blocks S9).** S7 (implemented 2026-12-07) currently hands
out fixed rewards on the same two triggers (Wingman on a boss, Overclock on a mini, Anchor on
a flawless region). Running both unchanged would pay twice for the same kill. **Proposed: fold
S7 into this bay.** Overclock becomes the *Secondary cooldown* track, Wingman and Anchor become
bay items (rows below), and S7's direct pickup-drop triggers are replaced by upgrade points.
S7.1's wingman behaviour and S7.3's Anchor rule stay unchanged as the items' specifications.

**S9.1 Points (settle the numbers; blocks the rest).**
- [ ] Proposed: a **mini-boss** defeat pays **1 point**, a **boss** defeat **2 points**, plus
  **+1** if the fight was flawless (reuses the existing flawless-bonus test). One 30-wave
  lap: 6 minis + 6 bosses = **18 points**, up to 30 with every fight flawless.
- [ ] Points can be **banked** (spent at a later bay). Unspent points are shown on Results
  and are worth nothing at the end.
- [ ] A mini or boss that is not defeated (wave timer or death) pays nothing. Confirm whether a
  boss fight can end any other way in Endless; if not, nothing more to settle.
- [ ] **Prestige starts:** a run started at Prestige *N* starts with no points (matches
  open decision 7: the start-at choice stays a pure challenge). Alternative to consider:
  `6 × N` points so a P5 start is survivable.

**S9.2 Upgrade tracks (first list; tuned in R1).** Each track has ranks with increasing cost
(proposed **1 / 2 / 3 / 4 / 5** points), so spreading points is cheaper than maxing one track.
All values are multipliers on the equipped loadout (`src/ship/catalogue.mjs` and the native
registry), so every hull and weapon stays itself.

| Track | Per rank | Max ranks | Notes |
| --- | --- | --- | --- |
| **Damage** | +25% primary damage | 4 (×2) | Fractions accumulate per target (sub-hits). Lance stays 3 → up to 6. |
| **Fire rate** | −8% primary interval | 5 | Repeater 160 → ~106 ms at max; keep the 48-shot bullet cap. |
| **Shot speed** | +10% bolt speed | 3 | Helps Seeker and long lanes; cheap utility rank. |
| **Secondary cooldown** (was Overclock) | −10% cooldown, +10% charge speed | 5 | Beam at 5 ranks must not trivialise Ironclad's plates (C3.1). |
| **Engines** | +5% top speed and acceleration | 3 | Applied to the hull's own values (Dart stays fastest). |
| **Combo window** | +0.4 s chain time | 3 | Chain is 3.0 s today; the max-combo bonus (S2) rewards it. |
| **Power-up time** | +20% multishot, 2× fire and shield duration | 3 | Timed pickups only. |
| **Magnet** | +40% pickup collection radius | 2 | Quality of life; cheap. |

**S9.3 One-off items (not ranked).**

| Item | Cost | Cap | Effect |
| --- | --- | --- | --- |
| **Extra life** | 3, then 5, then 7 | lives ≤ 5 | +1 life now. Rising cost stops points turning straight into lives. |
| **Wingman** (S7.1 spec) | 4 | 2 | Escort that fires your primary at half rate; dies instead of you. |
| **Anchor** (S7.3 spec) | 3 | 1 | On death the multiplier halves (never below the prestige base) instead of resetting. |
| **Shield reserve** | 2 | 1 | Every region starts with a stored shield (L1). |
| **Piercing** | 4 | 1 | Every primary bolt passes through one extra rock (Lance: 3 → 4). |

**S9.4 The bay (UI).**
- [ ] Opens after the wave that contained the mini or boss is cleared, before the next wave's
  countdown; the game clock and the run timer are **stopped** while it is open (it is a menu,
  like Pause). Esc / B closes it with points banked.
- [ ] Layout: a single panel over the dimmed playfield, tracks as rows with rank pips and the
  next rank's cost, items below; current points top right. Buy = Enter / A, refund the purchase
  made in this visit = Backspace / X (no refunds after the bay closes). Works with keyboard,
  controller and pointer, using the existing menu focus (`menu-navigator.mjs`).
- [ ] Fast path: if the pilot has 0 points nothing opens; a "Skip" option and a setting
  *Upgrade bay: open / only when I can buy something / never (bank all)*.
- [ ] HUD: points counter next to the multiplier when non-zero; Pause lists every rank held;
  Results shows the build (tracks and items) and unspent points.
- [ ] Help gets one paragraph; the first bay shows a six-word card (C2.4 style).

**S9.5 Co-op.**
- [ ] Each pilot earns and spends their **own** points. A boss's points go to **every pilot
  alive at its defeat** (not just the killer), so co-op does not race for last hits.
- [ ] The bay opens for both pilots side by side, each on their own controller; the next wave
  starts when both have pressed Done (or after 20 s with whatever is bought).

**S9.6 Engine, replays and records.**
- [ ] Upgrade state per pilot is engine data (one table: id, cost per rank, cap, apply), read
  by the weapon, cooldown, movement, chain and pickup code. No JS-side stat changes.
- [ ] Bay purchases are **inputs**: recorded in the replay with the tick they happen on, so
  replays reproduce bit for bit (`replay-check`).
- [ ] Scene fields: points, rank per track, items held (`scene-layout.mjs`, scene golden).
- [ ] Records: Endless boards stay as they are (every Endless run has the same bay). The
  rules key does not change. Fight logs record the build at each boss for tuning.

**S9.7 Before building: checks and additions.**
- [ ] **Damage model:** confirm every damage path (primaries, secondaries, wingman, boss
  sub-hits, iron rock 3-hit, armour plates) can take a fractional multiplier without changing
  Campaign numbers. If not, Damage becomes integer: +1 damage at ranks 2 and 4 only.
- [ ] **Balance against prestige:** with the scripted pilot (`tests/level-baseline.mjs`), run
  P0–P3 with a "max damage + fire rate" build and with no upgrades; the upgraded P3 boss times
  should stay above the Act 1 tier I times. Set caps from that, not by feel.
- [ ] **Boss health scaling:** decide whether boss health keeps scaling only with wave
  (`COMBAT.md`, design hits) or also with total ranks held; proposed: wave only, caps do the work.
- [ ] **Achievements (C4):** add candidates (max one track; finish a lap without buying;
  10 ranks in one run) once the bay exists.
- [ ] **Tests:** points per trigger and flawless bonus, Endless-only, costs and caps, extra-life
  cost escalation, refund only inside a visit, co-op split, replay determinism with purchases,
  bay skipped at 0 points, scene golden.

---

## C4. Achievements (planned 2026-11-22, was H6)

**Toast:** when an achievement is earned, a trophy icon with its name appears **top
centre** of the playfield and is gone **0.5 s** after its first pixel (in about 80 ms, hold,
out about 120 ms), so it never covers the field for longer than that. Several at once share one toast
("3 achievements"). With reduced motion it appears and disappears without sliding. A short chime
plays at the effects volume. Earning one never pauses the run. Results then lists what was earned
this run, and Records → **Achievements** shows them all.

**Data and rules:**
- [ ] One table, `src/achievements/list.mjs`: id, name, how to earn it, icon, category,
  hidden or not, and for counters the target (for example 100 bosses).
- [ ] A pure `AchievementWatcher` that reads the scene and the run stats each tick and at the
  end of a run, and returns what was earned. It never touches the engine, so a replay earns
  exactly the same achievements (and W3 can check them on the server later). Facts the scene
  lacks (for example "flawless" on a defeat) become scene fields or events, named in
  `scene-layout.mjs`.
- [ ] Practice and the demo never earn achievements, as with hull unlocks.
- [ ] Storage: `asteroids.web.achievements-v1` (id → date first earned, plus counters), a
  new part of the R4 save; merging keeps the union and the earliest date.

**The list** (accepted 2026-11-22: basics marked ★ plus all suggestions). Numbers
are provisional until the final R1 playtest; names are placeholders. Tiered ones (bronze,
silver, gold) are one achievement with steps, each step with its own toast.

| Category | Achievement | How to earn it | Tiers |
| --- | --- | --- | --- |
| Bosses ★ | First of its kind | defeat each of the 6 bosses (one per boss) | 6 |
| Bosses ★ | Small fry | defeat each of the 6 mini-bosses (one per mini) | 6 |
| Bosses ★ | Clean sweep | defeat 3 bosses or minis in a row without taking a hit · all 12 in a row | 3 → 12 |
| Bosses ★ | Against the clock | defeat a boss in under its bot time (`COMBAT.md`; e.g. Sentinel 27 s, Zodiarch 48 s) | per boss |
| Bosses | Untouched | defeat any boss without taking a hit (the flawless bonus) | |
| Bosses | Tiered up | defeat a tier II, III and IV boss | 3 |
| Bosses | Boss hunter | 25 / 100 / 500 boss and mini defeats in total | 3 |
| Rocks ★ | Rockslide | destroy 8 / 12 / 16 rocks within 3 s | 3 |
| Rocks | Quarryman | 1,000 / 10,000 / 100,000 rocks in total | 3 |
| Rocks | One beam, many rocks | destroy 4 / 6 rocks with one laser | 2 |
| Score ★ | High roller | score 100 k / 1 M / 10 M in one run | 3 |
| Score | Max chain | reach the multiplier cap · hold it for 10 s | 2 |
| Score | Big base | reach a ×5 / ×10 base multiplier (prestige 4 / 9) | 2 |
| Campaign | Chapter and verse | clear each Act 1 level | 6 |
| Campaign | Act 1 | finish Act 1 (opens Endless) | |
| Campaign | Star pilot | 6 / 12 / all 18 Act 1 stars | 3 |
| Progress | Full circuit | clear wave 30 in Endless | |
| Progress | Prestige | reach prestige 1 / 3 / 5 / 10 | 4 |
| Progress | Iron hull | clear a level without losing a life (separate from the net-lives star) | |
| Skill | Sharpshooter | a run with 90 % accuracy and at least 200 shots | |
| Skill | No wasted shots | 50 kills in a row without a miss | |
| Skill | Saved by the shield | a stored shield blocks a hit that would have killed you | |
| Skill | Close shave | finish a wave on your last life with the multiplier at its cap | |
| Skill | Laser only | clear a wave without firing your main gun | |
| Skill | Steady hands | defeat a mini-boss using only precision mode | |
| Signature | one per boss, around its mechanic (examples): Sentinel, hit the eye on the first plate opening; Ringwarden, break every blade before the halo lock; Ninefold, never shoot a decoy; Bastion, never touched by the ramming run; Tidecaller, pop every bubble within 5 s; Zodiarch, defeat today's Ascendant sign first; Arbiter, break a seal key before its juror fires | | 7 |
| Pickups | Fully loaded | multishot and 2× fire active at once | |
| Pickups | Collector | collect every pickup kind in one run | |
| Hangar | Fleet | unlock every hull · defeat a boss with each hull | 2 |
| Co-op | Wingmates | finish a co-op run · both players alive when a boss falls | 2 |
| Rock types | one per prestige rock type (C2.2): destroy 50 comets, 50 missiles, 25 cluster rocks, 25 iron rocks, 25 mines before they burst, 25 magnet rocks, 10 whole swarms, 50 phase rocks | | 8 |
| Prestige start | start a run at a cleared prestige level (C2.3) | | |
| Hidden | a few surprises, e.g. let the demo play for 5 minutes, open How to Play mid-boss, die to the very first rock | | |

Some rules need facts the scene lacks today and become scene events: a hit taken this
fight (have `HITS_TAKEN`), kills by the laser in one beam, "killing blow prevented" by the
shield, the boss mechanic events for the signature ones, and the fight timer (from the
boss state). The watcher's tests list each one.

**UI:**
- [ ] The toast element and its CSS (top centre, above the HUD, `aria-live` polite so screen
  readers hear it without it taking focus). Share one queue with the hull-unlock toast, which
  moves to Results so nothing big covers play.
- [ ] Records → Achievements: a grid of icons. Earned ones show the date. Locked ones are
  dimmed, with how to earn them, or "???" if hidden. Counters show progress ("37 / 100").
  Reachable by keyboard and controller.
- [ ] Icons: a 16 px pixel trophy plus an emblem per category, made by a `tools/` script like
  the other art (no third-party art).

**Tests:** each rule on scripted scenes; a replay earns the same set; the toast is gone by
0.5 s; practice and the demo earn nothing; save import and merge; old saves without the part
load empty.

**Settled 2026-11-22:** the multiplier cap rises to ×(5 + n); laps do not repeat (C2.2).
All suggested achievements are in (2026-11-22). **Open:** the exact numbers, after the
playtest.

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

**S8.0 Scope (settled 2026-10-26).** The "barebones" set:
- **In:** everything the firmware already does, the single-player combo rule from S2,
  region pacing as a simple wave counter shown on the HUD, one boss (see S8.3), the
  highscore table with initials, pause, demo.
- **Out:** co-op, any network, hulls and unlocks, settings screens beyond a
  volume/mute toggle, music, tiers, Endless power-ups.

**S8.1 Baseline and budget.** Tools: PlatformIO, serial monitor.
- [ ] Build the current firmware and record flash and RAM use (`pio run -t size`), frame
  time per loop, I²C refresh time, and worst-case entity counts. Add the numbers to
  `docs/SETUP.md` so every later change is compared against them.
- [ ] Set budgets: for example under 60% of flash, under 50% of free heap at the worst
  moment, 30 fps minimum with a full bullet pool and particles.

**S8.2 Pull shared logic into the platform-free core.** Tools: strict C17 flags, host tests.
- [ ] Move rules that both builds need out of `web/native/` and `engine/src/*.cpp` into
  `engine/core/` (the C17 scoring, difficulty and score-table modules already show the style):
  chain/combo rule from S2, any boss state machine from S8.3, wave and region pacing.
- [ ] Each new core module gets C-compatible headers, the existing `.clang-format`
  (`tools/format-core.sh`), and host tests in `engine/tests/host/`. The web build must keep passing
  its goldens after each move; moves are separate commits from behaviour changes.

**S8.3 One boss, simplified for a right-shooting ship.**
- [ ] Proposed: a **Sentinel-lite** every fifth wave. A plate-rhythm fight with shots only
  while the plate is open, a lance lane with a 900 ms dashed warning, and a three-needle
  fan; no phases beyond "Alert" below 50% health. About 12–18 hits to kill.
- [ ] Keep the fairness rules that survive the port: harmless entrance, every lethal
  hazard warned, a safe corridor at least three ship widths (roughly 24 px), projectile cap,
  dying never resets the boss.
- [ ] Draw it in 1-bit with a pre-made bitmap in flash (`PROGMEM`-style constants), not
  generated at runtime. Tool: a small script in `web/tools/` that converts a PNG to a C array.
- [ ] Warning cues on a monochrome screen: a dashed line, a blinking line, and a
  buzzer rising tone, since colour is unavailable.
- [ ] Host-test the boss logic through the same C17 core; fight-length target 30–45 s.

**S8.4 Input and feel.**
- [ ] Re-check joystick calibration at boot, deadzone, diagonal speed cap, double-click
  pause and debounce with the final game; adjust constants in `config.h` only.
- [ ] Decide what the single fire button does for pickups: shots only, no laser (the
  web's 1.5 s charge needs a second input). Optional: hold-to-charge laser if you want it.

**S8.5 Display and sound.**
- [ ] HUD fits 128×64: lives, score, chain multiplier and timer underline, wave, boss
  health bar. Check legibility at arm's length; keep the 3-letter initials flow.
- [ ] Buzzer: effects only, plus a short boss sting and the tell tone before a lance. Keep
  notes within the passive buzzer's clear range; make sure sounds never block the loop.

**S8.6 Verification.** Tools: ESP32, PlatformIO, serial monitor, host harness.
- [ ] `sh engine/tests/run_host.sh` (strict C17 + UBSan) and the PlatformIO build are green.
- [ ] Flash and play: a full run past wave 5 and the boss, pause, game over, initials,
  power cycle and confirm the table persists, a corrupted table loads empty, 10-minute
  soak with no heap growth or watchdog reset.
- [ ] Update `README.md` (controls, rules) and `docs/SETUP.md` (wiring, flashing, budget).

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
  - **Tidecaller:** does the new bubble shield make it clear the bubbles go first? Should the
    bell take damage only while it contracts (now: any time)?
  - **Bastion:** the ramming run was reworked on 2026-11-22 (lanes near your row, some
    sloping, a second pass from phase 2; it banks both ways). Does it feel threatening and
    fair? Its outriggers (±98 px) reach past the lane (±70 px) without hurting: widen the lane
    or let the engines hurt.
  - **Ninefold & Kindle (Ember Wastes):** do Ninefold's Phase 2 Cinder Pounce and Phase 3 Solar
    Flare Ring read clearly? Does Kindle's basalt plate opening feel long enough?
  - **Solstice (The Rift):** are the two Key-Star siphon nodes readable as the way to crack the
    petals open?
  - **Ringwarden:** most bot hits come from the repel ring and the prism beam. Are they readable?
  - **Zodiarch & Arbiter:** does Zodiarch's body curling into a loose ring read as natural?
    Does Arbiter's fight length feel right once C3.2 balance is tuned?
- [ ] **Tune from the logs:** `BOSS_K`, rest lengths, window lengths, per-attack frequency,
  pickup drops at phases 2 and 3. One change per commit, with the evidence in the message.
- [ ] **Re-verify after tuning:** every boss beatable without pickups or laser at 1×
  multiplier, each with a faster mechanic route. Re-run `node tests/boss-baseline.mjs 5 0,1,2`
  and update `COMBAT.md`.
- [ ] **Full feature acceptance:** play all campaign levels with keyboard and controller;
  verify a co-op level on two physical input devices. Check the final results layout and new
  Attract Open UI across all screens, clear/failure/final-level states, new unlocks, save
  migration, all weapon families, prestige, Act 2, achievements and Endless power-ups/bay.
  Tune the level time targets and loadout tradeoffs from real play, including the 3+ lives star.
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
| 26 | A domain name | W1 (and Clerk production) | Buy one before W1 |
| 23 | Do we want accounts at all, and for what (cloud saves, global boards, friends)? | W3 | Optional accounts, guests keep the full game; build after W2 |
| 24 | Auth and database provider | W3 | Clerk, with Postgres in the Railway project; only servers touch the database |
| 2 | Allow `ws` as the one runtime dependency, and put the server in `web/server/` | S4 | Yes |
| 3 | Client-side prediction for the local ship | S4.6 | Decide after measuring LAN latency |
| 7 | Endless upgrades: do Prestige starts begin with any? | S9.1 | No; starting prestige stays a pure challenge |
| 27 | Fold S7's fixed rewards into the S9 upgrade bay? | S9 | Yes: Overclock becomes a track, Wingman and Anchor become bay items |
| 28 | Upgrade points per fight | S9.1 | Mini 1, boss 2, +1 if flawless |
| 11 | Portable power and enclosure | S8.7 | Optional; do after the firmware is accepted |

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
