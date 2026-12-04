# Next steps

Updated 2026-12-02. This file contains remaining work in priority order. Completed work and the
previous full plan are in [the 2026-11-23 archive](docs/nextSteps-2026-11-23.archive.md);
earlier snapshots remain in `docs/nextSteps-*.archive.md`.

**Priority: finish the game features first, then playtest and tune, then LAN, then website
features and deployment.** No early public-site launch or v0.3 release blocks feature work.
Version numbers and release tags will be chosen at release time rather than determining this order.
Existing local co-op is the base for new multiplayer gameplay; build local versus before adding LAN.
Optional items remain optional and need an explicit build-or-defer decision before the feature phase ends.

The implemented rules live in `web/COMBAT.md`; art in `web/assets/ART.md`; architecture in
`web/ARCHITECTURE.md`; design rationale in `DESIGN-DECISIONS.md`; networking in
`docs/NETWORK-AND-SECURITY.md`; verification evidence in `docs/ACCEPTANCE.md`.

## Priority order

| Order | Stage | Remaining outcome |
| --- | --- | --- |
| 1 | HG1 | Complete controller/input acceptance of the showroom, ship drafts and colour controls; before S2 |
| 2 | S2 | Maximum-combo bonuses and co-op assists |
| 3 | C2 | Endless prestige, new rock types, starting prestige and presentation |
| 4 | C3 | Act 2, new bosses and minis using the new rock types |
| 5 | S6 local | Versus and sabotage on one machine |
| 6 | S7 | Run modifiers using the shared effect system |
| 7 | C4 | Achievements across the completed gameplay features |
| 8 | S8 | Barebones handheld features; decide on optional portability |
| 9 | Maintenance / B1 | Remaining refactors and reliable local/CI checks |
| 10 | R1 | **Still pending:** final feature-complete playtest and tuning, before LAN |
| 11 | S3 → S4 | Network foundation, LAN co-op/versus, diagnostics and two-machine acceptance |
| 12 | W1 → W2/S5 → optional W3 | Website, online rooms, optional accounts/saves/leaderboards |
| 13 | R6 → R8 | Final browser/hardware checks, release tag and production deployment |

Stage IDs are retained for existing references. Within each stage, implement its remaining
checklist in order. Routine automated verification continues throughout; R1 is the deferred
human playtest, not a reason to skip checks while building features.

## HG1. Hangar redesign (before S2)

The showroom reference layout was selected and implemented with six showroom ship drafts in
`web/assets/ships/drafts/`, separate browsing/equipping, a draggable six-stop rail, three
independent loadout slots, a test range, profile paint controls and retained legacy appearances.
Completed implementation is archived; final acceptance remains before S2.

- [x] Complete desktop acceptance of profile switching, save failures and short-window fit;
  the reference composition and draft-art scale have been visually checked. Recheck
  contrast, readable comparisons, locked/equipped states and save-failure feedback.
  *(Verified in built-in Chromium at 1280×800, 1024×620 and 960×540; fixed short-window
  sidebar/card overlap in `hangar-carousel.css`, rebuilt stale `game.wasm` so stage art and
  Test loadout update cleanly; save-failure recovery covered by automated tests.)*
- [x] Exercise dragging, horizontal scrolling, touch swipes, keyboard and controller focus;
  verify profile switching, all three slots and six colour choices. Check reduced motion.
  *(Dragging, wheel scrolling, swipe, 3 slots, 6 paints, profile isolation and keyboard
  Tab/Enter/Arrow navigation verified in browser after wiring `ArrowLeft`/`ArrowRight`
  spatial focus in `keyboard-router.mjs`; physical controller/touch hardware deferred to R1.)*
- [xw] Review the individual aiming-state drafts in `web/assets/ships/<id>/states.png` for
  final art approval. The six ship designs are approved; the old shared atlas is removed.
  *(Review sheet presented for user sign-off.)*

Ship customisation implementation details and tuning are in
[the loadout specification](docs/SHIP-CUSTOMISATION-PLAN.md); completed implementation work is
in [the archive](docs/nextSteps-2026-11-23.archive.md).

---

   ## S2. Maximum-combo bonuses (task 7)

Combo progression is per player; the configured maximum is currently ×5. The bonus rewards
*staying* at the cap, not reaching it.

**S2.1 Decide the numbers (blocks the rest).**
- [x] Ordinary assist split: **70% killer / 30% assister** of `base_points` (`assister_base = base_points * 30 / 100`, `killer_base = base_points - assister_base`), each multiplied by that player's own combo multiplier with both chains advancing/refreshing.
- [x] Confirm starting tuning: two-second assist window (`2000 ms` in `game_ms`); extra 25%
  (integer floor `awarded / 4`) of each eligible player's own share; bonus only when the
  scorer was already at `max_multiplier` *before* the event; each rock pays out once.
- [x] Decide whether boss defeat and mini-boss defeat can earn it: **no**, they already have
  the flawless bonus.

**S2.2 Engine (`web/native/combat.h`, `coop.h`, `engine/core/scoring.c`).** Keep ESP32 and host
builds compiling. Put the single-player combo rule in the platform-free C17 core
(`engine/core/scoring.c`), not in `web/native/`, so the handheld gets it in S8 for free. Only
the co-op assist logic belongs in `web/native/coop.h`.
- [x] Solo: add the capped-bonus award keyed to `max_multiplier`, not a literal 5.
- [x] Co-op: per-rock assist record (player, tick of last hit); a split fragment starts a
  fresh record; expiry and the owner's death clear eligibility immediately; friendly-fire
  hits never qualify.
- [x] Single award per rock, credited to the right player and counted once in the team
  total.
- [x] Expose a `bonus` event to the scene (`BONUS_MS`, `BONUS_POINTS`, `BONUS_KIND`,
  `BONUS_X`, `BONUS_Y`, `BONUS_SEQ` in `scene-layout.mjs`, written in `scene.h`, read by
  name; updated scene golden; brief visual pop respecting reduced motion + subtle audio chime).

**S2.3 Tests.**
- [x] Cap boundary (reaching vs. holding), one / both players capped, window expiry,
  simultaneous hits, death mid-window, pause mid-window, exactly-once, friendly fire,
  split fragments. Host tests for the C module; `coop.test.mjs` for the integration.
- [x] Record the stored-format impact (**none**: saves, leaderboards and replays are unchanged)
  and run `npm run test` (377 tests), `sh engine/tests/run_host.sh`, and the ESP32 build (`pio run`).

---

## C2. Endless mode with prestige (completed 2026-12-02, was H5)

**Endless opens once Act 1 is finished.** It is the 30-wave run that never ends, with the
prestige rules below. The 8 new rock types are built here first (6 Campaign 2 rocks + 2
Endless-only rocks); Act 2 (C3) reuses the 6 Campaign 2 rocks.

**Implemented layout (settled 2026-12-02):**
- **Prestige 0 (waves 1–30):** Act 1 rocks and Act 1 bosses.
- **Prestige 1 (waves 31–60):** Introduces all 6 Campaign 2 rocks across the six 5-wave regions
  (Region 1 Comet, Region 2 Missile, Region 3 Cluster rock, Region 4 Iron rock, Region 5 Mine,
  Region 6 Magnet rock), with a C3 boss-roster hook in `native/boss/lifecycle.h` (falling back
  to Act 1 bosses until C3 adds the 6 Act 2 bosses).
- **Prestige 2 (waves 61–90):** Adds the 2 Endless-only rocks (Swarm & Phase rock) alongside all
  6 Campaign 2 rocks, and wires the C3 Act 1 + Act 2 mixed boss-roster hook (Act 1 fallback
  until C3).
- **Prestige 3+ (waves 91+):** Remix laps mixing all 8 rock types + formations and +8% speed per
  prestige up to cap; boss tier clamps at Tier IV.
- At prestige *n*, the **base multiplier is `n + 1`** (clamped at ×99) and the **cap is `×(5 + n)`**,
  with 32-bit saturating score arithmetic.
- Also fixed the `"LASER READY"` flash bug (`src/render/layers/players.mjs` now displays the
  equipped secondary's name) and added `npm start dev` (port `4174`, isolated storage, subtle
  `DEV` badge, test WASM enabled, and all Act 1 levels, Endless, ships/weapons/hulls, and
  Prestige starts P0–P9 unlocked).

**C2.1 Engine: the lap and the multiplier**
- [x] One absolute wave count inside the engine (`prestige = (wave - 1) / 30`, `lap_wave = (wave - 1) % 30 + 1`); regions, boss kinds and mini-bosses read `lap_wave`; boss tiers clamp at IV (`tier = 3`); C3 boss-roster hook wired in `web/native/boss/lifecycle.h`.
- [x] Scoring (`engine/core/scoring.c`, shared with ESP32): `score_set_base(state, base)`, `score_reset` returns to base, cap is `base + 4`, base clamped at ×99, 32-bit saturating `score_add_clamped` and `score_award_ex`. Host tests in `engine/tests/host/core_test.c`.
- [x] Scene: `PRESTIGE`, `LAP_WAVE`, `START_PRESTIGE`, `PRESTIGE_CARD_*`, `CALM_FORCES`, `ROCK_EVENT_*`, plus `ROCK_EXTRA` and `ROCK_WARNS` blocks in `scene-layout.mjs` and `web/native/scene.h`. Scene golden updated.

**C2.2 New rock types (approved pixel-art drafts in `web/assets/rocks/drafts/`, shipped atlas `web/assets/rocks.png` + `rocks.json`).**

| Group | Debut | Type | What it does | Counterplay |
| --- | --- | --- | --- | --- |
| Campaign 2 | P1 R1 (W1–5) | **Comet** | small, fast, straight; 0.8 s glowing streak line warning | step off the line; one hit (2×) |
| Campaign 2 | P1 R2 (W6–10) | **Missile** | 0.7 s lock warning, homes at limited turn rate, sputters & burns out at 4 s | outturn or shoot it (one hit, 3×) |
| Campaign 2 | P1 R3 (W11–15) | **Cluster rock** | 6 clumped mini-rocks bursting into a ring of 6 fast shards | break far away or dodge ring (2× + 1×/shard) |
| Campaign 2 | P1 R4 (W16–20) | **Iron rock** | riveted steel boulder taking 3 hits (dents/cracks per hit); Beam breaks it at once | focus fire or spend Beam (4×) |
| Campaign 2 | P1 R5 (W21–25) | **Mine** | drifts slowly, pulses warning stages, bursts into 8 short-range shots | shoot early or stay clear (2×) |
| Campaign 2 | P1 R6 (W26–30) | **Magnet rock** | horseshoe magnet gently pulling ship (off under calm forces) | fly against pull; shoot first (2×) |
| Endless-only | P2 (W1) | **Swarm** | 5–6 tiny drones flying in Line, V or Wave formation | sweep them; multishot shines (1×/drone) |
| Endless-only | P2 (W1) | **Phase rock** | blinks solid / phase-out / intangible ghost / 0.8 s phase-in telegraph | time shots while solid (2×) |

- [x] **Patterns never repeat a lap:** deterministic wave & formation generator in `web/native/rocks.h` keyed on `(run_seed, prestige, lap_wave, spawn_idx)` (+8% speed per prestige capped at +64%); lazy seed draw preserves bit-exact Act 1 / P0 PRNG streams.
- [x] **Engine:** rock kinds live in `web/native/rocks.h` (`engine/src/asteroid.cpp` untouched for ESP32); scene carries parallel `ROCK_EXTRA` (kind, hp, state, timer) and `ROCK_WARNS` blocks.
- [x] **Scoring per kind:** Comet 2×, Missile 3×, Cluster 2× (+ 1×/shard), Iron 4×, Mine 2×, Magnet 2×, Swarm drone 1×, Phase 2× of `SCORE_SMALL`, times multiplier.
- [x] **Art and sound:** `tools/make-rock-drafts.py` → `tools/make-rocks.py` → `assets/rocks.png` + `rocks.json`; `RockLayer` & `SpawnWarningLayer` in `src/render/layers/world.mjs`; per-kind synth cues in `src/audio/audio.mjs`; demo pilot (`src/demo/pilot.mjs`) skips ghost Phase rocks and prioritizes missiles/mines.
- [x] **First meeting:** prestige & P1 region cards (`PrestigeCardLayer`) introduce each rock; Help explains all 8 rock types.

**C2.3 Starting at a prestige level**
- [x] Reaching Prestige *N* (clearing wave `30*N` in a real run, never practice or demo) unlocks starting at Prestige *N*. Stored per profile (`maxPrestige`, `clearedPrestige`, `lastStartPrestige` in campaign save; merge keeps larger).
- [x] Play → Endless shows **Start at** (`Prestige 0`..`Prestige N`) once unlocked, remembers last choice, and uses the lower of the two profiles' levels in local co-op.
- [x] Starting at Prestige *N* begins at absolute wave `30N + 1` with normal lives, no pickups, and base multiplier `×(N + 1)` via `web_start_prestige` / `web_coop_start_prestige` (recorded & replayed bit-for-bit).
- [x] Records: **separate top-five leaderboards per starting prestige level** (`P0` uses legacy tables unchanged; `P1+` stored in `src/state/prestige-boards.mjs`, exported/imported/merged in `src/state/save.mjs`).

**C2.4 Presentation**
- [x] **Prestige & P1 region cards** (`PrestigeCardLayer` in `src/render/layers/screens.mjs`):
  - **0–5 s:** `PRESTIGE N` title alone (unskippable by fire).
  - **Then ~2.5 s (skippable by fire):** P1 shows Comet (then brief skippable cards at P1 regions 2–6 for Missile, Cluster, Iron, Mine, Magnet); P2 shows Swarm & Phase rock together; P3+ ends at 5 s. Reduced motion holds sprites still. Every line is one sentence of six words or fewer (checked by test).
  - Region wrap Outer rift → Celestial frontier in `src/render/regions.mjs` (`regionIndexForWave` wraps via `lap_wave`; `RegionTimeline` wraps forward on wave 30 → 31 without firing on backward retries).
- [x] HUD: `P1 · WAVE 07` at prestige ≥ 1 (`WAVE 07` at prestige 0), in both solo and co-op.
- [x] `regionForWave`, music (`soundtrack.mjs`), and `MenuLook` (`regionsReached`) handle wrapped lap waves cleanly.
- [x] Results and Records format waves as `P2 · W14`, note `from P#`, show separate prestige leaderboards, and display `Highest prestige` & `Cleared prestige`.
- [x] Practice (H3): Waves drill accepts Prestige + Wave (`P0`–`P4`, wave 1–30), and the new **Rocks** drill spawns any of the 8 new rock types solo (`web_practice_rock`).
- [x] Help: updated Endless & Prestige card plus full Prestige rocks guide.

**Tests:** `tests/prestige-c2.test.mjs`, `tests/dev-and-secondary.test.mjs`, `engine/tests/host/core_test.c`, plus updated `regions.test.mjs`, `audio.test.mjs`, `practice-range.test.mjs`, `practice-ui.test.mjs`, `campaign/saves.mjs`, and `scene-golden.test.mjs`.

---

## C3. Act 2 (after Endless)

- [ ] 6 levels with the Act 1 layout (5 waves, mini on wave 3, boss on wave 5), in remixed
  versions of the six regions.
- [ ] **Rock types from Endless (C2.2):** one new type taught per level, in prestige order
  (comet, missile, cluster rock, iron rock, mine, magnet rock); swarms and phase rocks stay
  Endless-only until a later act. Each level opens with its six-word line (C2.4).
- [ ] **New bosses and minis** (6 and 6), designed by you once the rock types exist, through
  the usual storyboard → your approval → build steps. Not before.
- [ ] Endless adds the Act 2 bosses to its rotation once they exist.
- [ ] Stars, progress, saves and screens as in Act 1.

### C3.1 Act 2 boss storyboard (draft 2026-12-04, awaiting approval)

Names are working names. Every design is original: no names, looks or lines borrowed from
existing characters or franchises. The level's rock appears in the fight as support (ammo,
debris, scenery); it does not set the boss's mechanic. All Act 1 rules in `web/COMBAT.md`
(*Bosses and mini-bosses*) hold unless an entry below lists an **exception** for approval.

| # | Region remix | Rock | Boss | Signature rule | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Celestial frontier | Comet | **Syzygy** | three bodies; kill order picks the final phase | draft |
| 2 | Violet orbit | Missile | **Puppeteer** | cut the strings, then fight the hands | draft |
| 3 | Ember orbit | Cluster | **Hourglass** | damage rewinds unless locked in at the neck | draft (chosen 2026-12-04) |
| 4 | Ruined moon | Iron | **Ironclad** (mech) | armour plates take 3 hits each; Beam strips one | draft |
| 5 | Lunar passage | Mine | **Umbra** (evil twin) | copies your loadout; mirrors, then echoes, then hunts | draft |
| 6 | Outer rift | Magnet | **Arbiter** (three-faced judge) | only the face turned to you can be hurt; scales pull | draft |

Arc: three bodies open the act and three faces close it. Puppeteer, Hourglass and Umbra all ask
who is in control (strings, time, your own ship) on the way to the verdict.

#### 1. Syzygy: three bodies (Celestial frontier remix, comet)

**Look:** three small stars of different kinds looping round each other in a chaotic,
figure-eight-ish dance, faint orbit trails behind them. Red giant (big, slow, glowing), blue
dwarf (small, fast, crystalline), white remnant (tiny, dense, ringed, light bends round it).

**Health:** the design-hit pool is split across the bodies (red 40%, blue 30%, white 30%). Any
body can be shot at any time. The orbit is scripted but looks chaotic (deterministic per seed),
kept inside the right 55%.

**States:**
- **Entrance (1.4 s):** the three fall in from the right and lock into orbit; harmless.
- **Three bodies:** each body fires its own attack on its own timer (staggered so two never start
  together), and the dance brings them into line about every 10–14 s.
- **Alignment (syzygy):** a faint line joins the bodies as they converge, brightening over
  900 ms (dashed amber lane warning along that line); then a **solar flare** lane fires along
  the line across the whole field, ~1 s. During the flare all three bodies are exposed and take
  double.
- **Body destroyed:** it bursts into a **shockwave** ring (700 ms ring warning, gap facing the
  open field) and throws out 3–5 **comets** (normal comet streak warnings, 0.8 s). Comets score
  as comets.
- **Two bodies (binary):** alignment no longer means anything (two bodies are always in line),
  so it is replaced by the **tether**: a beam strung between the two bodies that sweeps as
  they circle (900 ms dashed warning on the tether segment; it only exists between the bodies,
  never edge to edge). Remaining bodies' timers speed up 15%.
- **One body (final phase, set by which survives):**
  - **Red survives, Nova:** swells to ~1.6× size (bigger target), flares more often, and a nova
    countdown (10 s, shown as a ring of sunspots going out) begins. Kill it before zero, or
    survive the **nova**: three expanding rings, each with one gap in a different place (700 ms
    warnings, 0.8 s apart). After a nova it shrinks to an ember with whatever health it had and
    restarts a longer countdown.
  - **Blue survives, Shatter:** breaks into 5 crystal shards orbiting an empty centre. Each shard
    has a small health pool; shards fire needle shots in turn; the last shard alive is the
    "heart" and takes double. Shards reform into one body (and regain 20% of the pool) if fewer
    than 2 are broken within 15 s.
  - **White survives, Well:** collapses into a gravity well: gently pulls the ship toward it
    (off under calm forces) and bends your shots and nearby rocks around it, so you aim off-centre.
    Emits accretion rings (700 ms) and flings captured comets back out along their marked streaks.

**Projectiles and hazards:**
| Source | Attack | Telegraph | Notes |
| --- | --- | --- | --- |
| Red | **Prominence arc**: 8–10 shots loop out and fall back toward the body | dotted arc | slow, wide; blocks space |
| Red | **Sunspot burst**: 3-way spread from a spot on its surface | dotted arc | |
| Blue | **Needles**: 3 fast aimed shots | thin red line | the precision threat |
| Blue | **Crystal spray**: 6 shards in a fan that split once | dotted arc | |
| White | **Pulsar sweep**: two opposed beams rotate a quarter turn | dashed amber, 900 ms | at most one beam pair live |
| White | **Lensing**: nearby shots (yours and its own) curve round it for 2 s | ring shimmer | not lethal by itself |
| All | **Solar flare** (alignment), **tether** (binary), **shockwave + comets** (body death) | as above | |

**Tiers:** II, shorter alignment gaps; III, flares leave a 2 s afterglow lane (non-lethal, blocks
shots); IV, the dead body's comets home slightly.
**Defeat:** the last body goes out in its own way (red novas harmlessly, blue scatters, white winks
out with a lensing flash). **Achievement idea:** "Kill order": finish with each of the three as
the survivor.

#### 2. Puppeteer (Violet orbit remix, missile)

**Look:** a jointed wooden-and-brass marionette fighter in the arena; above it, two large
gloved hands at the top edge of the field (right side) hold a crossbar with five glowing strings
(head, two arms, two legs).

**Health:** phase 1 health is the **strings**; the puppet's body is unhurt by shots (it
flinches but takes nothing). Phase 2 health is the **two hands** (equal pools; the laser counts
fully on a hand).

**States:**
- **Entrance:** the crossbar lowers from the top; the puppet is jerked upright.
- **Phase 1, the show:** the hands work the puppet. Each string is a thin target with its own
  pool (laser cuts every string it crosses). Cutting a string makes that part go limp and
  **silences the attacks it drives** (arms: missiles/blade; legs: kicks; head: spin).
  Tier II+: once per phase a hand slowly reaches to re-tie a cut string (1.5 s, visible): shoot
  the hand to stop it.
- **Collapse:** when the last string goes, the puppet drops in a heap (harmless, 1.5 s) and the
  hands let go of the bar.
- **Phase 2, the hands:** the hands come down into the arena and fight themselves.
- **One hand left:** the other hand clenches and speeds up 20%. Optional (decide at storyboard):
  it picks up the broken puppet by one string and swings it as a **flail**.

**Projectiles and hazards:**
| Phase | Attack | Telegraph | Notes |
| --- | --- | --- | --- |
| 1 (arms) | **Arm missiles**: 2–4 homing missiles, limited turn, burn out at 4 s (as missile rocks) | 0.7 s lock warning | shootable, one hit |
| 1 (arms) | **Blade swing**: the puppet slashes a short arc in front of it | dotted arc | close range |
| 1 (legs) | **Kick lane**: the puppet is yanked across a lane | dashed amber, 900 ms | body crosses the field (exception, like the Bastion run) |
| 1 (head) | **Spin**: head spins, 12-shot ring | 700 ms ring | |
| 2 | **Grab**: a hand closes over an area near you | pink ring, 900 ms | caught = hit |
| 2 | **Flick**: flicks 3 missiles or a missile rock across the field | thin red line | |
| 2 | **Slam**: palm comes down along a lane | dashed amber, 900 ms | leaves no hazard |
| 2 | **Snap**: finger snap, ring of shots | 700 ms ring | |
| 2 (one hand) | **Flail** (optional): circular sweep with the puppet on a string | dotted arc of the swing | at most one revolution per attack |

**Exceptions to approve:** the hands sit at the top edge in phase 1 and leave the right 55% in
phase 2 (grab and slam reach toward you); the repel rule applies to the hands, not the puppet.
**Defeat:** the hands go limp, the strings drop, a curtain falls across the screen.
**Achievement idea:** cut every string before any arm missile is fired.

#### 3. Hourglass (Ember orbit remix, cluster)

**Look:** a tall brass hourglass with glowing ember sand; a pendulum below it.

**Signature rule:** damage dealt shows as ghost health for 3 s. A hit on the **neck** (narrow,
between the bulbs) within that time locks in everything in ghost; otherwise the ghost health
rewinds. The laser locks in what it deals.

**States:** entrance; **phase 1** (sand falls top→bottom, ~14 s); **flip** (it turns over, harmless
1.5 s, the neck is exposed and takes double); **phase 2** (faster sand, adds echo); **phase 3** (cracked
glass, sand leaks as cluster rocks, rewind window drops to 2 s).

**Projectiles:** **sand rain** (cluster rocks fall from marked columns and burst into shards);
**pendulum** (a lane sweeps in an arc, dashed warning); **time echo** (your shots from 3 s ago are
replayed back at you from its side, shown as faded copies 700 ms before they turn hostile);
**slow field** (a marked circle where your ship and shots slow down for 3 s; not lethal).

**Defeat:** the glass cracks across, the sand freezes mid-fall, then everything pours out at
once. **Achievement idea:** never let any damage rewind.

#### 4. Ironclad: the mech (Ruined moon remix, iron)

**Look:** an original humanoid war mech, blocky riveted plates, a shield on one arm, a rifle and
an energy blade on the other, thrusters on its back. Original design; no borrowed silhouettes.

**Health:** the core sits under **six armour plates** (chest, two shoulders, two thighs,
helmet). Each plate takes 3 hits (dents, cracks, falls; like iron rocks), and the **Beam strips a
plate at once**. Shots on armour deal nothing to the core; a stripped area exposes the core
behind it (half damage, chest full damage). Losing a shoulder plate weakens that arm's attacks.

**States:**
- **Entrance:** drops in on thrusters, lands with a dust ring (harmless).
- **Phase 1, armoured:** slow and heavy; rifle, missiles, shield.
- **Phase 2 (chest exposed or 50% health):** draws the blade; adds the dash.
- **Phase 3, armour purge (25%):** blows off all remaining plates (each flies off as a small
  **iron rock** you can break for score), core fully exposed; moves faster, shorter rests.

**Projectiles and hazards:**
| Attack | Telegraph | Notes |
| --- | --- | --- |
| **Rifle burst**: 3 aimed bursts of 3 shots | thin red line | |
| **Missile salvo**: 6 homing missiles from the shoulders, burn out at 4 s | 0.7 s lock | a missing shoulder plate halves it |
| **Shield wall**: raises the shield; your shots reflect for 2 s | shield glows | the core is safe; aim at plates |
| **Blade dash**: thrusts across a lane edge to edge | dashed amber, 900 ms | body crosses the field (exception, as Bastion) |
| **Blade sweep** (phase 3): a wide arc in front | dotted arc | |
| **Ground pound**: shock ring with one gap | 700 ms ring | |

**Defeat:** the core overloads, the thrusters sputter, and it topples, coming apart in a chain of
explosions. **Achievement idea:** strip all six plates with the Beam only.

#### 5. Umbra: the evil twin (Lunar passage remix, mine)

**Look:** your own hull, primary and secondary, drawn in inverted colours with a dark outline and
a trail; it copies your current loadout at the start of the fight (hull, primary, secondary,
paint inverted). In co-op each pilot gets their own Umbra with half the health pool.

**Health:** ordinary design hits; it can use your **L1 shield** (it raises it when your shots
line up for 0.5 s; the shield glows 300 ms first). Your laser counts as usual.

**States:**
- **Entrance:** a reflection forms in the moon's surface and peels off; harmless.
- **Phase 1, mirror:** it moves as your mirror image across the field's vertical centre line
  (you set its position; it stays at your height). It fires your primary at you on a beat, with
  a red aim line.
- **Phase 2, echo:** it flies the path you flew 2 s ago, firing where you fired; you dodge your
  own past.
- **Phase 3, hunt:** it moves on its own, keeps to range, uses your secondary and lays **mines**.

**Projectiles and hazards:**
| Attack | Telegraph | Notes |
| --- | --- | --- |
| **Mirror fire**: your primary, aimed | thin red line | rate below yours |
| **Echo fire**: replays your shots from 2 s ago | faded copies, 700 ms | |
| **Secondary copy**: whatever you have equipped (laser = full-length beam) | that weapon's own telegraph, never under 900 ms for beams | |
| **Mine field**: drops 3–5 mines (as mine rocks: pulse warnings, 8-shot burst) | mine pulses | at most 6 live hazards still holds |
| **Shield** | 300 ms glow | blocks your shots for 1.5 s, then a cooldown |

**Exceptions to approve:** it leaves the right 55% (phase 1 sits on the mirror side; phases 2–3
roam freely); the repel rule is off for this fight; contact with it is a hit.
**Defeat:** it shatters like a mirror, the pieces showing your ship from different angles.
**Achievement idea:** win without using your secondary.

#### 6. Arbiter: the three-faced judge (Outer rift remix, magnet), final boss

**Look:** a huge robed head with three faces on a slowly turning crown (Wrath red, Law blue,
Mercy gold), hovering over a set of cosmic scales whose two pans hang at the top and bottom of
the right side.

**Health:** only the **face turned toward you** can be hurt; the head turns to a new face every
verdict (about 12 s, a chime and a 900 ms turn). Wrath and Law take damage; **Mercy cannot**:
shooting Mercy adds weight to your pan ("contempt"), which strengthens the next pull.

**The scales:** after each verdict the scales tip (900 ms arrow warning) and **pull** the ship
gently toward the heavier pan for 3 s (off under calm forces, like Libra). The pans drop
**magnet rocks**.

**States:**
- **Entrance:** the scales lower in, the faces open their eyes one by one.
- **Phase 1, hearing:** faces rotate in order; one attack set per face.
- **Phase 2, sentencing (50%):** faces rotate in random order; verdicts shorten to 9 s.
- **Phase 3, final judgement (25%):** the three faces separate into three heads (an echo of
  Syzygy) that fight together, each with its face's attacks at reduced rate. Mercy's head can now
  be hurt. Destroying a head removes its attack set.

**Projectiles and hazards:**
| Face | Attack | Telegraph | Notes |
| --- | --- | --- | --- |
| Wrath | **Gavel slam**: a lane slams down | dashed amber, 900 ms | |
| Wrath | **Fury barrage**: 3 waves of 8-shot spreads | dotted arc | |
| Law | **Cell**: bars (lanes) close round you with one marked exit | dashed amber, 900 ms | the 42 px channel is the exit |
| Law | **Sentence**: marks your row; after 1.5 s a line of shots fills it | thin red line | |
| Mercy | **Pardon orbs**: slow, wide, gentle spread that crowds space | dotted arc | dense but slow |
| Mercy | **Absolution**: heals 5% unless you break its orb within 4 s | glowing orb | the orb is a target |
| Scales | **Pull** toward the heavier pan; **magnet rocks** from the pans | arrow, 900 ms | calm forces turns the pull off |

**Defeat:** the scales level, the faces close one by one, and the head breaks into light. Act 2
end card. **Achievement idea:** never shoot Mercy before phase 3.

#### Still to do before build
- [ ] Approve or reject each **exception** above (Puppeteer hands, Umbra roaming, kick and
  dash lanes).
- [ ] Storyboards with art per boss (look, every state, every projectile), then approval.
- [ ] Six Act 2 minis, designed after the bosses.
- [ ] Bot times and the difficulty table once built (`node tests/boss-baseline.mjs`).

---

## S6. Versus mode (task 10)

Build and verify local versus now using the existing local lobby. Reuse its rules and UI for
LAN and online later; those transports are not prerequisites for local versus.

- [ ] **S6.1 Rules in the engine.** Two players in the same asteroid field, timed round with
  a visible timer, equal starting resources, unlimited protected respawns, highest score
  wins, equal scores draw; co-op team bonuses and boss waves disabled.
- [ ] **S6.2 Interaction rules.** Friendly fire configurable and visible before ready;
  shots that hit the other player award nothing in this version; explicit rules for who
  gets the points for a rock both players hit, and for pickup contention.
- [ ] **S6.3 Sabotage pickups.** A second pickup family, versus only. Collecting one fires
  a harmful effect at the **opponent**, never the collector. They are the comeback and
  chaos layer, so they must be readable, brief and counterable. Subtasks:
  - [ ] **Effect list (first release).**

    | Effect | What the victim gets | Length | Counterplay |
    | --- | --- | --- | --- |
    | **Rock rush** (faster asteroids) | The next 6 rocks spawn faster and aimed at the victim's height | until used up | Move off the lane; entrance warning stays at least 700 ms |
    | **Summon mini-boss** | A small mini-boss (Picket, Shardling or Gunnery family) appears on the victim's side and attacks only the victim | 15–25 s or until killed | Kill it or outlast it; it reuses the mini-boss engine |
    | **Jam** (disable weapon) | Primary fire stops; the laser still works | 4 s | Dodge; the laser pickup is the counter |
    | **Slow** | Ship speed ×0.7 | 5 s | A shield absorbs the next sabotage |

    Later candidates, only after the first four test well: **Fog** (HUD and far rocks dim),
    **Swap lanes**, **Decoy pickup**, **Reverse controls** (opt-in only, see accessibility).
  - [ ] **Shared-field problem.** Both players see one field, so "faster asteroids" cannot
    be a global speed change. Implement effects as **targeted**: rocks and summoned bosses
    carry a `target_player`, and only they are boosted or hostile to that player; other
    pilots still collide with them as normal rocks. Define collision, kill credit and
    scoring for targeted objects (proposed: the first to kill a targeted rock scores it;
    a summoned mini-boss scores nothing for either side).
  - [ ] **Fairness rules.** A telegraph on the victim's screen at least 700 ms before the
    effect starts (icon, border flash and a distinct sound), the sender shown
    ("P1 sabotage"); at most one sabotage active per victim; 8 s immunity afterwards;
    a shield pickup also blocks one sabotage; no effect can be lethal by itself; death
    clears all active effects like every other threat.
  - [ ] **Spawning and balance.** Sabotage pickups share the existing "none visible"
    pickup rule and drop at a lower rate than helpful ones; looks unmistakable by shape
    (skull or spike outline, red-orange, white rim) not colour alone; weighted toward
    the trailing player to keep rounds close. Tune rate and weights from play logs.
  - [ ] **Engine.** Effects are data (id, length, apply, expire) in one table. S6 builds it
    first; S7 run modifiers reuse it, so "faster asteroids" is one implementation.
    The server owns them in network play; clients only see the effect in the scene
    (add a per-player effect field to `scene-layout.mjs`, scene golden updated) and an
    event for the cue.
  - [ ] **Interactions to define.** Boss waves are off in versus, so a summoned mini-boss
    is the only boss; friendly fire on or off must not change who a mini-boss targets;
    pause freezes timers; a disconnect clears effects on the leaver and keeps theirs
    on the opponent until they expire.
  - [ ] **Options.** A lobby toggle, **Sabotage: on / off** (default on), plus
    per-effect switches if tuning needs them, shown before ready and locked for the round.
    Versus records note whether sabotage was on, so the two ranking contexts stay apart.
  - [ ] **Accessibility.** Calm-forces style assist: sabotage can be set to *warn only* for
    a player (shows the cue, applies nothing), and any control-reversing effect stays
    out of the default list. Reduced motion respected for the cue.
- [ ] **S6.4 UI.** Mode choice in the Play flow, round-length option, sabotage option,
  countdown, effect icons and timers beside each player's HUD strip, results and rematch
  screen listing sabotage landed and suffered, versus records separate from solo and co-op.
- [ ] **S6.5 Settings lock.** Options fixed once players ready; identical for both local pilots; verify both machines later in S4.
- [ ] **S6.6 Tests.** Ties, simultaneous kills, time expiry with projectiles in flight, late
  hits, disconnects, both local input combinations, locally. Repeat over LAN in S4 and online in W2. Sabotage: each effect applies
  only to the victim, never the collector; telegraph minimum holds; immunity and shield
  block; one active at a time; clears on death and pause; targeted rocks and summoned
  mini-bosses score as defined; simultaneous pickup of two sabotages; effects expire exactly
  once and the scene golden covers the new fields.

---

## S7. Run modifiers (after local versus)

Build local behaviour first. Network consistency is a later acceptance task in S4/W2.

- [ ] **S7.1 Definitions in data.** One table: id, name, exact effect text, engine flag.
  Start with **faster asteroids**, **one life**, **power-ups only**.
- [ ] **S7.2 Engine.** Faster asteroids scales speeds without breaking entrance warnings
  (700 ms minimum). One life ends the run on the first loss. Power-ups only means the
  player starts with an offensive effect and pickups replenish it; ordinary primary
  fire works only while it is active, and shield or laser pickups must never strand
  play (guarantee at least one offensive pickup is always obtainable).
- [ ] **S7.3 UI.** Choice before starting, with the exact effect shown; locked once players
  are ready; active modifiers shown in Pause and Results.
- [ ] **S7.4 Records.** Separate personal bests per preset; standard records unchanged.
- [ ] **S7.5 Compatibility.** One preset at a time at first. Decide per pairing with boss
  waves (does one-life make bosses unfair?), co-op and versus, and verify identical
  application on every network client.
- [ ] **S7.6 Tests.** Spawn fairness, pickup availability, life rules, boss behaviour and
  network consistency for each supported preset and mode pair.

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

**The list** (accepted 2026-11-22: your basics, marked ★, and all the suggestions). Numbers
are provisional until the final R1 playtest; names are placeholders. Tiered ones (bronze,
silver, gold) are one achievement with steps, each step with its own toast.

| Category | Achievement | How to earn it | Tiers |
| --- | --- | --- | --- |
| Bosses ★ | First of its kind | defeat each of the 6 bosses (one per boss) | 6 |
| Bosses ★ | Small fry | defeat each of the 6 mini-bosses (one per mini) | 6 |
| Bosses ★ | Clean sweep | defeat 3 bosses or minis in a row without taking a hit · all 12 in a row | 3 → 12 |
| Bosses ★ | Against the clock | defeat a boss in under its bot time (COMBAT.md; e.g. Sentinel 27 s, Zodiarch 48 s) | per boss |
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
| Signature | one per boss, around its mechanic (examples): Sentinel, hit the eye on the first plate opening; Ringwarden, break every blade before the halo lock; Cinderforge, kill it in its first vent of the last phase; Bastion, never touched by the ramming run; Tidecaller, pop every bubble within 5 s; Zodiarch, defeat today's Ascendant sign first; Ninefold, never shoot a decoy | | 7 |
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

S8 work happens on a feature branch off `dev`; the handheld-only code is in `firmware/` (B1). The firmware (`engine/` and `firmware/`) is the original game: rocks, waves,
multishot and shield pickups, chain scoring, a persistent top-five table with initials, a
demo, buzzer sound, on a 128×64 monochrome OLED with a joystick and one fire button. It
has **no bosses, no aim, no laser and no hulls**. The web engine already compiles the
shared `engine/src/*.cpp` files (see `web/native/bridge.cpp`) and layers co-op, bosses and
combat on top in `web/native/`, so the two share a base. The goal of this stage is a
polished, small handheld build that is also a good hardware and C++ learning project, not
parity with the browser.

**Hardware limits to design around:** 128×64 one-bit display, one fire button and one
stick that only moves the ship in 2D. There is **no aiming**: shots always go right, so the
player lines up a shot by moving to the target's height. Also: a passive buzzer (one tone at
a time, no music files), about
520 kB RAM and a few MB of flash shared with the radio stack (Wi-Fi stays on for entropy),
I²C refresh time that caps frame rate.

**S8.0 Scope (settled 2026-10-26).** The "barebones" set:
- **In:** everything the firmware already does, the single-player combo rule from S2,
  region pacing as a simple wave counter shown on the HUD, one boss (see S8.3), the
  highscore table with initials, pause, demo.
- **Out:** co-op, versus, any network, hulls and unlocks, settings screens beyond a
  volume/mute toggle, music, tiers, modifiers (one-life could be a boot-time option later).
Scope confirmed: the existing firmware game, the combo rule and the Sentinel-lite boss. Anything you want from the web game that is not here
needs a one-line justification, since each feature costs flash, RAM and frame time.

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

**S8.3 One boss, simplified for a right-shooting ship.** The web bosses assume mouse or
stick aim, a laser and a 480×270 field, so none transfers directly. With no aiming, every
hit the player lands comes from matching the boss's height, so the boss must hold still
or move slowly enough to be lined up, and its weak point must be on that firing line.
- [ ] Proposed: a **Sentinel-lite** every fifth wave. A plate-rhythm fight with shots only
  while the plate is open, a lance lane with a 900 ms dashed warning, and a three-needle
  fan; no phases beyond "Alert" below 50% health. About 12–18 hits to kill.
- [ ] Keep the fairness rules that survive the port: harmless entrance, every lethal
  hazard warned, a safe corridor at least three ship widths (ship is 7 px on a 64 px
  screen, so use roughly 24 px), projectile cap, dying never resets the boss.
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
The current file split improves navigation; narrower runtime dependencies and explicit C++
contexts/translation units still need M1–M5 before the LAN protocol is frozen.

- [ ] M5 art tools and M8 shared C++ clean-up: use the retained plans in
  `docs/nextSteps-2026-11-19.archive.md`. Keep structural moves separate from behaviour changes;
  shared `engine/src/asteroid.cpp` and `engine/src/game.cpp` affect both browser and ESP32.
- [ ] Save the feature work in reviewable commits on `dev`, keeping structural moves and
  behaviour changes separate where still possible. The old pre-move baseline instructions
  are historical; do not reset or undo the current folder layout.
- [ ] Verify `.github/workflows/check.yml` on GitHub: Linux LLVM/`wasm-ld`, web checks,
  engine host tests and conditional PlatformIO build. Workflow authoring is complete;
  a verified hosted run is not recorded. Fix failures found there.

The folder split, `dev` branch, branch/folder docs and formatting clean-up are complete and
archived. Work on `dev`; keep the release workflow in the standing rules below. Branch
protection and deployment wiring are final-release tasks, not gameplay prerequisites.

---

## R1. Final feature playtest and tuning — still open, deferred

**Do this after the gameplay feature phase, immediately before starting S3/S4 LAN work.**
It is not a prerequisite for building the remaining local features. Release tagging waits until R8.
R1 must pass before LAN development and public website publishing; repeat targeted checks
if later networking or website changes affect gameplay.

- [ ] **Final feature-complete playtest** (2–4 people; `docs/PLAYTEST-PROTOCOL.md`; the fight log exports
  JSON). Targets: the Sentinel cleared first try by a new player with 3 lives; the Zodiarch
  takes most players several attempts; fight lengths inside the COMBAT.md table, with people
  taking about 1.5× the bot.
- [ ] **Questions to answer in play:**
  - **Tidecaller:** does the new bubble shield make it clear the bubbles go first? Should the
    bell take damage only while it contracts (now: any time)?
  - **Bastion:** the ramming run was reworked on 2026-11-22 (lanes near your row, some
    sloping, a second pass from phase 2; it banks both ways). Does it feel threatening and
    fair? The bot is touched under once a fight.
    Its outriggers (±98 px) reach past the lane (±70 px) without hurting: widen the lane or
    let the engines hurt.
  - **Cinderforge:** do people land enough shots in a vent (the bot needs two vents; people
    are expected to need three or four)?
  - **Ringwarden:** most bot hits come from the repel ring and the prism beam. Are they
    readable?
  - **Zodiarch:** does its body curling into a loose ring after some attacks read as natural?
  - **Ninefold:** does it need the fox run for variety?
- [ ] **Tune from the logs:** `BOSS_K`, rest lengths, window lengths, per-attack frequency,
  pickup drops at phases 2 and 3. One change per commit, with the evidence in the message.
- [ ] **Re-verify after tuning:** every boss beatable without pickups or laser at 1×
  multiplier, each with a faster mechanic route. Re-run `node tests/boss-baseline.mjs 5 0,1,2`
  (the 2026-11-20 pre-tuning baseline: all 36 fights beaten, no faults) and update `COMBAT.md`.
- [ ] **Full feature acceptance:** play all campaign levels with keyboard and controller;
  verify a co-op level on two physical input devices. Check the final results layout at
  shipped sizes, clear/failure/final-level states, new unlocks, save migration, all weapon
  families, prestige, Act 2, achievements, versus and modifier combinations. Tune the
  level time targets and loadout tradeoffs from real play, including the 3+ lives star.
- [ ] **Design questions:**
  - Event pull: keep or cut (calm forces already removes it).
- [ ] **Only if the playtest asks for them:**
  - **The fox run** for Ninefold, if the fight needs more variety.
  - **A boss backstop barrier**, if someone finds a safe spot behind a boss.

---

## The three ways to play together

All multiplayer (co-op in S4/S5, versus in S6) is offered as three options in one lobby,
using one rules engine and one codebase:

| Option | Where the game runs | Who needs what | Built in |
| --- | --- | --- | --- |
| **Local** | In each browser, one computer, no server | Two input devices on one machine | Done (local co-op); versus in S6 |
| **LAN** | The same Node server, started on one player's computer (`npm run host`) | Both on the same network; the guest opens `http://<host-ip>:<port>/` | S4 |
| **Online** | The same server in a container on a cloud host | Internet; a room code or invite link; `wss://` | S5 |

Rules: the lobby never shows an option that does not work yet (Local first, then LAN,
then Online); the server image for Online is the same program as `npm run host`, so LAN
and Online cannot drift apart. On LAN that server also serves the page (same origin); online
the page comes from Vercel and connects to the room server at `wss://rooms.<domain>/ws`
(decision N3 in `docs/NETWORK-AND-SECURITY.md`).

---

### LAN vetting notes (recheck when S3 starts)

Risks found when the S3 and S4 plan was checked against the code.

- **The scene is bigger than the plan assumed.** S3.3's 1408 floats was measured before P3
  and P4 added boss aux slots and parts. Re-measure `scene-layout.mjs` first; the codec
  target (under 20 kB/s per client) stays.
- **Painter memory.** Several painters remember earlier frames (shatters, exhaust and missile
  trails, tendrils, the blocked-shot sparks). With snapshots at 25 Hz and interpolation they
  will see half as many distinct frames, and a dropped snapshot looks like a part vanishing
  (a Ringwarden blade "shattering" on a hiccup). S3.2 must list every painter that compares
  frames and either move the fact into the event list (blade broken, missile destroyed) or
  make the painter tolerant of gaps.
- **Sound.** The boss sound observer also compares scenes; the same audit applies.
- **`ws` is still needed.** Node has a built-in WebSocket *client* but no server; `ws` stays
  the one runtime dependency (decision 2). Ask before installing it.
- **Browsers' local-network rules.** Chrome now asks permission before a public site talks to
  a private address. The same-origin design (the guest opens `http://<host-ip>:<port>/`
  served by the host itself) avoids it; keep it, and never offer LAN from the public site.
- **Gamepads on the guest.** The Gamepad API only works in a secure context or on
  `localhost` in some browsers; a guest on `http://192.168.x.x` may lose gamepad access.
  Test this first in S4 (Chrome, Safari, Firefox); if it bites, the host serves HTTPS with a
  self-signed certificate (a one-time browser warning) or the guest uses the keyboard.
- **Joining.** Show the join address as a QR code and a short link in the host lobby as well
  as text; typing an IP and port is the most common failure.

---

## S3. Network foundation (after R1; for LAN and hosted play)

The engine is deterministic since v0.3 (own `sinf`/`cosf`, seeded runs, replays), but online
play still uses a **single authoritative server whose snapshots clients only render**: a late
joiner or a reconnect needs no catch-up simulation, and a modified client cannot change a result.
Replays are for desync checks and tests. Clients never advance the simulation themselves.

The renderer, boss painters and boss sound observer already read only the **scene**
(`Float32Array` at `scene-layout.mjs`), so a client can be a thin renderer fed scenes.

**S3.1 Spike: headless engine under Node.** Tools: Node, `wasm-host.mjs`.
- [ ] Run `WasmHost` in a Node process with no DOM (the tests already do this); loop it at
  exactly 20 ms ticks with a drift-corrected timer; confirm CPU cost per room per tick,
  so S5 can size hosting.
- [ ] Confirm which parts of the engine need the browser (audio, storage bridge, records)
  and give each a no-op or server-side implementation.

**S3.2 Scene completeness audit** (starting list of known cases in `docs/NETWORK-AND-SECURITY.md` §7).
- [ ] Verify the scene alone is enough to render everything and to drive every sound cue.
  List what is derived from local state today (hit blips, score pops, pickup sounds,
  boss cues) and move any missing facts into the scene or into an **event list** appended
  to each snapshot.
- [ ] Identify state not in the scene that a late joiner or reconnecting client would need
  (record tables, unlock state, run statistics).

**S3.3 Snapshot format.** Tools: Node, a small codec test.
- [ ] Measure the current scene length and raw bytes per client at 50 ticks/s; the old
  1408-float estimate is obsolete. Design a compact binary snapshot: quantised int16
  positions, only live entities, delta against the last acknowledged snapshot, snapshots
  at 25 Hz with client interpolation. Target under 20 kB/s per client in busy boss fights.
- [ ] Write the codec as a pure module shared by server and client with round-trip and
  fuzz tests against random scenes and the boss scene.

**S3.4 Input protocol.**
- [ ] Sequenced input frames `{seq, tick, stick, aim, buttons}` sent at the tick rate;
  server stores the latest per player, ignores duplicates and stale frames, caps queue
  length, and acknowledges `seq` in every snapshot.
- [ ] Define the server-side input delay buffer (one tick) and what happens when an input
  is late (repeat the last, never stall the room).

**S3.5 Write `docs/NET-PROTOCOL.md`** (decisions N1–N12 and S1–S17 live in `docs/NETWORK-AND-SECURITY.md`; settle the open ones first). Message list with version byte, hello / join / ready
/ start / input / snapshot / event / pause / ping / leave / error, build hash for the
compatibility check, size limits, and the reconnect handshake. Review before building S4.

**S3 done when:** a headless server tick loop runs a full co-op fight from recorded inputs,
the codec round-trips, and the protocol document is agreed.

---

## S4. LAN co-op and versus (after S3)

First network release: the completed co-op and versus rules on two machines, one hosting.

**S4.1 Server package** (`web/server/`, Node, depends on `ws`).
- [ ] Room object: owns one headless engine, two player slots, the latched roster,
  the tick loop, snapshot fan-out and the shared run options (friendly fire).
- [ ] Authority rules: the server owns collisions, damage, pickups, RNG, scores, combos
  and power-up expiry; a client never submits a score or damage result.
- [ ] Security for LAN (see `docs/NETWORK-AND-SECURITY.md` §5–6): explicit opt-in to listen on all
  interfaces with a printed warning, optional passcode, WebSocket `Origin` check, message size and
  rate limits, and a lobby note that LAN traffic is not encrypted.
- [ ] `npm run host` starts the server and serves the built game from the same port so the
  other machine simply opens `http://<host-ip>:<port>/`; print the LAN addresses.
- [ ] Host setup note in `docs/SETUP.md`: firewall prompt on macOS, same-subnet
  requirement, and what to do when AP isolation blocks peers.

**S4.2 Client network layer** (`src/net/`).
- [ ] `NetSession` implementing the same interface as `SoloSession` / `CoopSession`
  (`app/sessions.mjs`), so screens and renderer do not branch on "network".
- [ ] Snapshot buffer with interpolation delay of about two snapshots; input send loop;
  local input feedback for the player's own ship (decide in S4.6 whether prediction is
  needed).
- [ ] Connection state machine: connecting, lobby, playing, paused, reconnecting, closed.

**S4.3 Lobby UI.**
- [ ] Play → Co-op / Versus → **Local** / **LAN** / **Online** (see "The three ways to play
  together"; only built options appear). LAN: **Host game** shows the address and a room
  code, **Join game** accepts either. Online (S5): create or join by room code. Player slots, colours, profile choice, ready states, friendly-fire
  setting visible to both, build-version mismatch message.
- [ ] Reuse the local co-op lobby components and release-before-start guards; navigation
  works with mouse, keyboard and controller. Add nothing to Home that does not work.

**S4.4 Pause.**
- [ ] A pause request goes to the server; the server pauses the room and tells everyone who
  asked; only the requester (or host) resumes. A client never freezes alone.

**S4.5 Disconnect and reconnect.**
- [ ] 10-second grace period: the room pauses, the ship stays, the other player sees
  "waiting for P2"; the returning client resumes with the same slot using a resume token.
- [ ] No host migration. If the host process ends, clients get a clear message and return to
  the lobby. A finished run's result is delivered before the room closes and never lost
  silently.

**S4.6 Diagnostics.**
- [ ] Measure RTT, jitter, snapshot staleness and loss at the client; show them in lobby and
  Pause; show a small gameplay warning only when quality is degraded.
- [ ] Decide on client-side prediction from measurements: if input-to-motion latency on a
  good LAN exceeds about 80 ms, predict the local ship's movement only (never damage).

**S4.7 Records for network play.**
- [ ] Network co-op results use a separate record namespace from local co-op and solo.
  Each player's machine keeps its own personal bests; the host keeps no accounts.

**S4.8 Automated tests.**
- [ ] Unit: codec, input sequencing, room state machine, reconnect token. Integration: a
  Node script spawns the server and two scripted clients that play a boss fight from
  recorded inputs and assert identical final score on both screens and on the server.
- [ ] Optional Playwright test that opens two contexts through host → join → ready → play.

**S4.9 Real-network acceptance.** Tools: second computer, net-conditioner proxy, gamepads.
- [ ] Two machines over LAN: co-op and versus, with a gamepad on each; also verify the
  completed loadouts, campaign progression, modifiers, achievements and scoring rules.
- [ ] Inject latency (50, 100, 200 ms), jitter, 2–5% loss, duplicate and late inputs, and a
  reconnect; scores and attribution agree on both machines.
- [ ] Host departure and late join handled cleanly.
- [ ] Document results in `docs/ACCEPTANCE.md`; two tabs on one machine are not acceptance.

---

## Website features — after LAN acceptance

Build W1, then W2/S5, then W3 only if selected. Prepare and test privately; public production
deployment is the final R8 step after R6. A static-only early launch is no longer a priority.
Use the existing planned stack (Vercel page/API, Railway rooms, Redis, optional Postgres/Clerk),
rechecking platform behaviour and pricing when work starts. Online co-op and versus reuse the
completed LAN server and local rules. Deployment must not become a prerequisite for gameplay work.

---

### W1. Static site (the completed local game)

Include the completed campaign, Endless, loadouts, local co-op/versus, modifiers and achievements.

- [ ] **Host: Vercel** (chosen 2026-11-19). A `vercel.json` at the repo root with
  `buildCommand` (`cd web && npm ci && npm run build`), `outputDirectory` `web/dist/site`, and the
  headers below. Vercel's build machines run Linux, so `web/build.mjs` must find `clang` and
  `wasm-ld` there (it looks for Homebrew paths first): either install LLVM in the build
  command, or (simpler) build `dist/` in GitHub Actions and deploy it with the Vercel CLI
  (`vercel deploy --prebuilt`, from `dist/site/`). Check which works before W1.
- [ ] **Previews:** production deploys from `main` (every merge there is a tagged release);
  `dev` is staging on a fixed preview alias; feature-branch previews are protected or off; a
  `firmware/`-only commit skips the build (B1 has the table).
- [ ] Recheck hosting plan terms, limits and costs before provisioning.
- [ ] **Headers** (in `vercel.json`): `Content-Type: application/wasm` for `.wasm`; a strict
  `Content-Security-Policy` (`default-src 'self'`; no inline scripts, which also keeps the
  page dependency-free); `X-Content-Type-Options`, `Referrer-Policy`. Long cache lifetimes on
  hashed asset names, short on `index.html`, so an update never mixes old and new files.
- [ ] **Asset names with a content hash** in the build, so a cached old `game.wasm` can never
  pair with a new page.
- [ ] **Offline and install (optional):** a service worker and manifest make it installable
  and playable offline. Cheap once hashed names exist.
- [ ] **Privacy note** in Help: nothing leaves the browser in W1.
- [ ] **Error reports (optional):** none by default. If wanted, a self-hosted endpoint on the W2
  server that receives stack traces only, never records or settings.
- [ ] Acceptance: Chrome, Safari, Firefox, a mid laptop, the stress budget; records survive a
  refresh and a new deploy.

---

### W2. Online rooms (was S5; the full checklist follows)

Stack chosen 2026-11-19: **Vercel** for the page and API, **Railway** for the room server, **Redis**
and (with W3) **Postgres**, all three in one Railway project. The S5 plan below stands with
these notes:
- **Railway has no sticky sessions** (its docs: nearest region, then a random replica). Two
  players in one room must reach the same process, so the room service runs **one replica**.
  To grow, add room *services* (`rooms-1`, `rooms-2`, or one per region), each with its own
  domain, and keep a room directory in Redis (`room:<code>` → that service's URL) so a joiner
  is sent to the right one. Never add replicas to a room service.
- **Redis does the shared bookkeeping, not the game:** the room directory, rate-limit counters
  (shared by every room server and every Vercel function, which cannot count on their own),
  reconnect tokens with the 10 s grace as their TTL, and later a leaderboard cache. Room state
  stays in the room server's memory (50 Hz is far too fast for Redis round trips) and saves and
  runs go to Postgres (Redis can lose recent writes on a restart). Details:
  `docs/NETWORK-AND-SECURITY.md` §1.
- **Measure first.** S3.1's per-room tick cost decides the room service's CPU and `MAX_ROOMS`.
  Railway bills CPU and memory by use, so a busy room server costs more than the $5 minimum.
- **Private networking:** the room server reaches Redis and Postgres over Railway's private
  network. Vercel functions are outside it, so they connect through Railway's public TCP proxy
  with TLS and a password; keep those credentials in Vercel environment variables only.
- **LAN needs no Redis:** `npm run host` keeps its directory and counters in memory. The server
  takes a `REDIS_URL` and falls back to in-memory when it is missing, so one program serves both.
- **Not on Vercel.** Vercel Functions now accept WebSockets, but a function cannot hold a room:
  two players' sockets can land on different instances, nothing ticks between messages, and a
  50 Hz loop is the most expensive thing to run under Vercel's active-CPU billing. Rooms stay a
  long-lived Node process on Railway (the reasoning is in
  `docs/NETWORK-AND-SECURITY.md` §1).
- **Where the page comes from.** The page is on Vercel and the room server lives at its own
  address (`wss://rooms.<domain>/ws`). That is the "Server URL" case in
  S5.1, so it becomes the default rather than the option: the server's `ALLOWED_ORIGINS` holds
  the site's origin, and the page's CSP `connect-src` allows the server.
- **Room codes, no accounts** (S1, S2): W2 works without W3. A `ROOM_CREATE_KEY` is not usable
  on a public site (anyone can read it from the page); use per-IP limits and `MAX_ROOMS`, or
  require a signed-in account to *create* rooms once W3 exists.

---

## S5. Online rooms in detail (W2, task 9)

Same rules and protocol as LAN, on the public internet with private rooms. The Online
option runs the same server as `npm run host`, packaged as a container.

**Where to host.** The game server is a long-running process holding rooms in memory and
ticking 50 times a second, so it needs a host that keeps a process and WebSocket
connections alive. Check current prices, regions and free-tier limits before choosing; they
change often.

**Planned host:** Railway, with Redis and optional W3 Postgres; Vercel serves the page/API.
Revalidate capabilities, regions and pricing before provisioning; comparisons are in the archive.

Recommended path: develop with `cloudflared` or `ngrok` tunnelling to your laptop, then
deploy the container to Railway as one service with one replica, plus a Redis service. Add a
second room service (another region, or more capacity) only when needed, through the Redis
room directory.

- [ ] **S5.1 Container and build.** Subtasks:
  - [ ] `Dockerfile`, multi-stage. Stage 1 (Debian or Ubuntu base) installs `clang`, `lld`
    and Node, then runs `npm ci` and `npm run build` to produce `dist/` including
    `game.wasm`. Check that `web/build.mjs` finds the compiler off macOS (it looks for
    Homebrew paths, then `clang++` / `wasm-ld` on `PATH`) and that wasm32 compilation works
    with the distro's LLVM version. Stage 2 (`node:*-slim`) copies only `web/server/`,
    `dist/` and production dependencies, runs as a non-root user, exposes `PORT`, and has a
    `HEALTHCHECK` against the health endpoint.
  - [ ] `.dockerignore`: `node_modules`, `.pio`, `inspo`, `docs`, `tests`, screenshots and
    reference sheets, so the image stays small and secrets or local notes never ship.
  - [ ] Environment variables: `PORT`, `MAX_ROOMS`, `MAX_ROOMS_PER_IP`, `ALLOWED_ORIGINS`,
    `LOG_LEVEL`, `REGION`, `PUBLIC_URL` (this service's own `wss://` address, written to the
    room directory), `REDIS_URL` (optional: in-memory without it, as on LAN), `DATABASE_URL` (W3), and a build id exposed to the version handshake. Defaults make
    `docker run -p 4173:4173 asteroids` work for **LAN** too.
  - [ ] Origins: online, the page on Vercel connects to `wss://rooms.<domain>/ws` (built into
    the release page; `ALLOWED_ORIGINS` on the server holds the site's origins). On LAN the
    server serves the page itself and the client uses `ws://<same host>/ws`. An optional
    **Server URL** field in Online settings lets someone point the page at a self-hosted
    server (`wss://` only).
  - [ ] Config kept in `deploy/`: `railway.json` (build from the Dockerfile, one replica, the
    health check path, restart policy) and the Railway project's service list (rooms, Redis,
    Postgres) written down as dashboard steps; `vercel.json` for the page.
  - [ ] CI (GitHub Actions): on a tag, run `npm run check` and host tests, build the image,
    push to GitHub Container Registry, then trigger the chosen host's deploy.
  - [ ] Keepalive: send a WebSocket ping about every 20 s so platform proxies with idle
    timeouts do not drop quiet connections; handle the platform's graceful redeploy signal.
- [ ] **S5.2 Rooms.** Private room codes, capacity limits per room and per server, ready
  checks, idle and abandoned room cleanup, per-connection message size and rate limits,
  input validation (reject out-of-range stick values, malformed frames, wrong version).
- [ ] **S5.3 Errors users can read.** Room not found, room full, incompatible version, server
  busy, connection lost. A completed result is delivered or stored for retrieval, never
  dropped silently.
- [ ] **S5.4 Operations.** Structured logs (room created, joined, left, ended, errors),
  a graceful shutdown that tells clients, restart behaviour, and a one-page runbook.
  Public matchmaking and accounts are out of scope; local profiles and private rooms only.
- [ ] **S5.5 Capacity.** Use the S3.1 per-room CPU cost to set the room cap; run a load test
  with scripted bot clients (reuse the boss bot) to find the point where tick time slips,
  then size the instance (CPU matters more than memory).
- [ ] **S5.6 Security pass.** Work through the checklist and tests in
  `docs/NETWORK-AND-SECURITY.md` §5 and §8: origin check, message validation and rate limits, room
  code entropy and join limits, per-IP and global caps, usage limits (Railway and Vercel),
  security headers and CSP, log retention, dependency and container audit, no secrets in the image.
- [ ] **S5.7 Acceptance.** Two machines on different networks, TLS in place, high latency
  and loss, reconnect, several simultaneous rooms, server restart mid-run. Repeat once
  with the page on a static host pointing at the server, and once with the same image run
  locally for LAN.

---

### W3. Accounts, cloud saves and leaderboards (optional; decide before building)

**First decide what accounts are for.** The current design deliberately has none (decision N6
in `docs/NETWORK-AND-SECURITY.md`: nothing to leak or breach). Accounts are worth it for:
1. **Progress on every device** (cloud saves of the save file, `src/state/save.mjs`).
2. **Global leaderboards** that mean something.
3. **Friends and invites** instead of room codes (later).

Guests must keep the whole game: an account adds sync and leaderboards and is never required
to play. If none of the three matters yet, skip W3; W1 and W2 work without it.

**Planned stack:** Clerk with Postgres in the Railway project. Reconfirm provider capabilities,
pricing, production-domain requirements and regional legal requirements before implementation.
Historical provider comparisons and prices are in the archive.

**Design (with Clerk + Railway Postgres):**
- [ ] **Only servers touch the database.** The browser signs in with Clerk and sends its
  session token to the **API** (Vercel Functions under `/api`, beside the page: saves,
  boards, replay checks) and, for online play, to the room server on the WebSocket handshake.
  Both verify it and read or write Postgres. The room server's database role may only insert
  finished runs. No database keys in the page.
- [ ] **Tables:** `players` (Clerk user id, initials, created), `saves` (player, save JSON,
  format version, updated), `runs` (player, mode, rules key, score, seed, replay blob,
  verified, created), leaderboard views over `runs`. No email or name stored by the game:
  Clerk holds them.
- [ ] **Cloud save sync:** on sign-in, merge the local save and the cloud save with the save merge
  rule (bests take the larger, unlocks the union, settings the newer) and write the result to
  both. Never overwrite either side blindly.
- [ ] **Leaderboards only from runs the server saw or re-ran.** A score typed into the page
  is worthless, so a board entry must be either an online run (W2, the server simulated it) or
  a solo run whose replay the server re-simulates to the same score. Replays are capped
  in size and length; re-simulation runs in an API function (WASM under Node), so it never
  touches the room server, with a per-player rate limit so it cannot run up the bill.
  Separate boards per rules key (mode, friendly fire, modifiers), as records are today.
- [ ] **Developer role:** once accounts exist, developer tools on the live site (dev pages,
  replay viewer, the fight log) are served only to accounts with a `developer` role (Clerk
  public metadata, checked on the server for every dev request, never by hiding a button
  alone). Until then they exist only on the local dev server.
- [ ] **Names on public boards:** keep the three-letter initials (no free text, nothing to
  moderate; decision S6). If free names are ever wanted, they need a filter and a report
  button.
- [ ] **Account deletion:** a button in Settings, plus Clerk's user-deleted webhook removing the
  player's rows. Export of their data (their save plus their runs) on request.
- [ ] **Legal pages:** privacy policy (what is stored, where, for how long, which vendors), terms,
  and a minimum age (children's data rules such as COPPA in the US, GDPR in the EU and the
  PDPA in Singapore make under-13 sign-ups the riskiest case; say "13 or older to create an
  account" and keep guest play open to everyone). Clerk's cookies are essential, so no cookie
  banner is needed if nothing else sets cookies; confirm for the regions you launch in.

**Security changes W3 brings** (update `docs/NETWORK-AND-SECURITY.md` when building):
- [ ] Decision N6 changes from "no accounts" to "optional accounts held by Clerk".
- [ ] Account takeover is now in scope (Clerk handles passwords, codes and sessions; turn on
  bot protection and email verification).
- [ ] New secrets: the Clerk secret key and the database URL, as platform secrets only.
- [ ] Database backups (check what Railway's Postgres backups cover on your plan; export
  weekly to storage you own once there are real players).
- [ ] Rate limits on `/api` and on replay submission; replay size and length caps.

---

## R6. Final release checks (after LAN and website implementation)

Music rights and code licence checks are complete and archived. Verify licences again only
if new assets or dependencies were added.

- [ ] Stress on a mid-range laptop; the recorded hardware coverage is an M4 MacBook Pro.
  Run `cd web && npm run stress`, then open
  `stress.html?auto=1&boss=5&phase=2&seconds=60` with the window in front. Expect no frame
  over 25 ms after the first; record a valid run in `docs/ACCEPTANCE.md`.
- [ ] Firefox replay: open `replay.html?check=1`; compare its hash with Safari, Chromium
  and Node, and record the result.
- [ ] Run final Chrome/Safari/Firefox checks against the staged build; verify records survive
  refresh and a new deploy, input works on supported devices, and offline behaviour works
  if the optional install feature was selected.
- [ ] Re-run feature, LAN and online acceptance affected by changes made after R1. Record
  actual evidence; R1 itself stays incomplete until its human playtest has happened.

## R8. Release and deploy — last

- [ ] Protect `main`: pull requests and passing checks required, no force-push or deletion.
  Keep `main` the default branch. Protect `dev` from force-push and deletion; direct pushes
  remain allowed. Confirm CI is green on both branches.
- [ ] Wire staging and production only in W1/W2: `main` is production, `dev` has a fixed
  protected staging alias, feature previews are protected or off. Separate staging and
  production Redis/Postgres. Skip site builds for firmware-only changes; room-service
  watch paths cover `web/server/**`, `engine/**` and the native code used by the host.
- [ ] Run `cd web && npm run check`, `sh engine/tests/run_host.sh`, and `pio run` on the
  release candidate. Update README, COMBAT, Help, SETUP, ACCEPTANCE and CHANGELOG.
- [ ] Confirm R1, R6, S4 real-network acceptance and the selected website acceptance are
  complete. Choose the release version, date the CHANGELOG and remove obsolete unreleased notes.
- [ ] Open `dev` → `main`, review the staged result, merge with a merge commit, tag the merge
  on `main` and push the tag. Deploy the tested site and selected room services, then smoke-test
  the production build and record rollback instructions.

---

## Standing rules (every stage)

- Solo and practice keep working at every commit.
- Branches (B1): work on `dev`; `main` only by a release pull request from `dev` or a hotfix;
  every merge to `main` is tagged.
- Before merging: `cd web && npm run check`, `sh engine/tests/run_host.sh` from the repo root,
  and a PlatformIO build whenever shared C/C++ changes (the web build compiles `engine/src/*.cpp`
  directly, so a firmware edit can move web goldens and the reverse). A new scene field means the
  scene golden and layout test change in the same commit.
- Per-player shot ownership, 2× pending events, laser and shield state, CPS, accuracy,
  chains, results and profile records carry through every mode. Friendly hits never count
  as enemy accuracy or score.
- New modes appear in navigation only when they work. Reuse Home → Play, lobby, pause,
  results and Records instead of adding pages.
- Update COMBAT, README, SETUP, Help and `CHANGELOG.md` with each release.
- Keep evidence types separate in `docs/ACCEPTANCE.md`: automated, rendered, physical
  input, two-machine. Anything not performed stays unchecked.

---

## Open decisions

Settled decisions, including music rights, the code licence and the starter-kit availability,
are in the archive. Resolve gameplay decisions during the feature phase; network and hosting
decisions wait for their stages.

| # | Question | Blocks | Proposed |
| --- | --- | --- | --- |
| Loadout | Six ship handling models, weapon identities and old cosmetic migration | SC1 | Review the detailed customisation proposal |
| 26 | A domain name | W1 (and Clerk production) | Buy one before W1 |
| 23 | Do we want accounts at all, and for what (cloud saves, global boards, friends)? | W3 | Optional accounts, guests keep the full game; build after W2 |
| 24 | Auth and database provider | W3 | Clerk, with Postgres in the Railway project; only servers touch the database |
| 1 | Ordinary assist split in co-op | S2 | The killer gets the award; the team bonus is the only assist payout |
| 2 | Allow `ws` as the one runtime dependency, and put the server in `web/server/` | S4 | Yes |
| 3 | Client-side prediction for the local ship | S4.6 | Decide after measuring LAN latency |
| 6 | Versus round length and rematch rules | S6 | 3 minutes, best of one |
| 7 | Modifier combinations | S7.5 | One at a time first |
| 11 | Portable power and enclosure | S8.7 | Optional; do after the firmware is accepted |
| 12 | Sabotage: who scores targeted rocks and summoned mini-bosses | S6.3 | The first to kill a rock scores it; a mini-boss scores nothing |
| 13 | Sabotage in co-op or solo, or versus only | S6.3 | Versus only |
| 14 | Keep or cut "Reverse controls" | S6.3 | Cut from the default list; revisit with accessibility feedback |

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
| Vercel account (and the Vercel CLI if deploying a prebuilt `dist/site/` from CI) | W1 | Recheck plan terms and limits before provisioning |
| Two physical gamepads, ideally an identical pair plus a different brand | S4, S6 | Same model twice is an acceptance case |
| A second computer on the same network, and a phone hotspot for a different network | S4, W2 | Two browser tabs are not acceptance |
| `ws` npm package | S4 | The one new runtime dependency |
| Playwright (dev dependency, optional) | S4.8 | Two-context lobby tests |
| A lossy/latency proxy script (`web/dev/net-conditioner.mjs`) | S4.9 | Written in Node |
| `cloudflared` or `ngrok` | W2 testing | A quick `wss` tunnel before real hosting |
| Docker (Desktop or Colima), GitHub Container Registry, GitHub Actions | W2 | Build and test the image locally first |
| Railway account and CLI; a Redis service in the project | W2 | Set a usage limit before the first deploy |
| A Redis client in the room server (e.g. `ioredis` or `redis`) | W2 | A second runtime dependency after `ws`; ask before installing |
| Clerk account; Postgres in the Railway project; `@clerk/backend` and a Postgres client in the API and room server | W3 | Only if W3 goes ahead |
| ESP32 DevKit, SSD1306 OLED, joystick, button, passive buzzer; PlatformIO monitor | S8 | Wiring is in `firmware/HARDWARE.md` |
| Battery, charger board and an enclosure | S8.7 | Optional |
