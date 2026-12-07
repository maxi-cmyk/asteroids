# Next steps

Updated 2026-12-05. This file contains remaining work in priority order. Completed work and the
previous full plan are in [the 2026-11-23 archive](docs/nextSteps-2026-11-23.archive.md);
earlier snapshots remain in `docs/nextSteps-*.archive.md`.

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
| 0 | C3.2 | Arbiter rework: built 2026-12-07 (stages 1–6); open: fight length against the Zodiarch's |
| 1 | S7 | ~~Endless special power-ups (wingmen, overclock, anchor)~~ — implemented 2026-12-07 |
| 1a | S10 | Ninefold Ember Wastes main-boss revamp + 2 new Act 1 mini-bosses (Wave 13 Ember & Wave 28 Rift) |
| 1b | S9 | Endless upgrade bay: points from minis and bosses, spent on permanent upgrades |
| 2 | C4 | Achievements across the completed gameplay features |
| 3 | S8 | Barebones handheld features; decide on optional portability |
| 4 | Maintenance / B1 | Remaining refactors and reliable local/CI checks |
| 5 | R1 | **Still pending:** final feature-complete playtest and tuning, before LAN |
| 6 | S3 → S4 | Network foundation, LAN co-op, diagnostics and two-machine acceptance |
| 7 | W1 → W2/S5 → optional W3 | Website, online rooms, optional accounts/saves/leaderboards |
| 8 | R6 → R8 | Final browser/hardware checks, release tag and production deployment |

Stage IDs are retained for existing references. Within each stage, implement its remaining
checklist in order. Routine automated verification continues throughout; R1 is the deferred
human playtest, not a reason to skip checks while building features.

## C3.2 Arbiter rework: a final boss at least as rich as the Zodiarch (planned 2026-12-07)

The Arbiter (Act 2 level 12, `web/native/boss/fights/arbiter.h`, `src/boss/act2/painters.mjs`)
plays as a much smaller fight than the Act 1 finale. The Zodiarch is the minimum bar for
**projectiles, abilities and effects**. New look (2026-12-07, replaces the robed draft): a
big gold titan with no robe (muscled but not bulky), and a **floating three-faced head
with no neck** (Wrath / Law / Mercy masks on a turning carousel under a crown, inside the
brass halo; the front mask is outlined in its colour along its own shape, no box),
scales and gavel, chest singularity.

**Where it falls short today (audit 2026-12-07)**

| Dimension | Zodiarch | Arbiter now |
| --- | --- | --- |
| Engine code | ~2,170 lines in 10 files (`warden.h`, `zodiarch/`) | ~470 lines in `arbiter.h` (shared with the Bailiff) |
| Movement | Steers itself: capped-rate turns, 26-segment body on its trail, five movement patterns picked from the pilot's position | Stands still; only the P3 heads move |
| Summons | 12 signs, each a creature with its own attack, a breakable key star, a 900 ms arrival warning and a compatibility cap | 3 generic "constructs" (orbs) |
| Own attacks | 7, phase-gated (coil-spit, eye laser, nova stars, lunge, black hole, meteor fall, starfire breath) | 7, but almost every shot leaves from one point (`boss.x - 24, boss.y`) |
| Emitters | Every shot and wall comes from a visible point on a body that gathers light while warned (`SIGN_EMIT`) | None; shots appear from the body centre |
| Weak point | Pearl that moves to the body part the current attack comes from, with twitch, timed open, countdown ring and slow-down | Turned face plus a 2× window after a seal break; no visible open/close |
| Projectiles | Bespoke: fire globs that split into embers, meteors on pre-drawn curves, black hole that swallows shots, breath lanes | Shared families only (bolt, curve, needle, pellet, fireball) |
| Effects | Per-sign constellation arcs, engraving reveal, rim colour, body flinch, bespoke rift death script, its own sound book | Static sprites, plain vector circles for seals, a dashed circle for windows, the shared Act 2 `spriteFinale`, no sound book |

Also fix (done 2026-12-07: the titan is drawn in code from shaded parts, `src/boss/arbiter/art.mjs`, so the sheet's sprite is unused): the shipped sprite `arb-body` in `assets/bosses/act2-rift.png` is a bare gold
mannequin with no halo, scales or gavel. Rebuild the sheet from the storyboard's titan
(muscle-shaded, violet rim) with separate parts (body with walking legs, gavel arm, scales
arm, halo, crown, three masks plus a mask back) so they can move on their own.

Also fix (done 2026-12-07, Stage 1): the header comment in `arbiter.h` names a character from another franchise; the
C3.1 rule is "no names, looks or lines borrowed". Rename it in the comment.

**C3.2.1 Movement: the colossus walks the bench.**
- [x] The body glides on a vertical rail at the right (x 330–430) in slow, weighted steps (ease
  in and out, ~1 s per step), picking a move from the pilot's position like the Zodiarch:
  hold, step to the pilot's row, step away, lean in (body forward 30 px for 2 s), rise (lifts
  out of the top for a summon). Never the same move twice running.
- [x] It walks: legs stride while it moves and stand while it holds, so it never just
  floats. **Movement particles**: each footfall leaves a glowing plate of light and dust,
  it sheds motes as it moves, jets fire from its soles as it rises, and fast sideways moves
  leave speed lines.
- [x] Separate parts with their own positions: **floating head** (no neck; bobs in the gap
  above the shoulders), **gavel arm** (raises, strikes), **scales arm** (pans tilt and
  swing), **halo** (rotates, spokes light), **chest singularity** (opens, closes). Body
  contact hurts; the armoured gold skin blocks shots (gold spark).
- [x] **Head turning**: the head turns and spins on its own, smooth (a damped spring) but
  unpredictable: every 0.7–3 s it picks a new target, a glance, turning a face forward,
  or 1–2 full spins. The mask facing you is the live one; masks facing away show the back.
- [x] **Scary masks** (30 x 38, detailed; the head is about a third of the torso's height and floats just above the shoulders): **Wrath** a horned red demon with furious brows,
  hollow sockets with burning pupils, a cracked cheek and a fanged roar; **Law** cold split
  porcelain with deep sockets and pinpoint cyan eyes, black tears and a stitched-shut mouth;
  **Mercy** gold with squeezed crescent eyes, tears, and a smile stretched far too wide,
  full of small teeth.

**C3.2.2 Weak point: the singularity and the turned face.**
- [x] Keep "only the face turned to you can be hurt" for the head, and add the **chest
  singularity** as the Zodiarch-style moving weak point: shut under the armoured skin, it
  surfaces where the current attack comes from (gavel wrist for gavel attacks, the heavy
  pan for scales attacks, the halo hub for halo attacks, the chest for its own). It twitches
  for 600 ms, opens 2.2–3 s with a countdown ring, the rim turns pink and the colossus slows
  to 0.6×. The laser reaches it any time.
- [x] The existing Mercy seals and 2× **Conviction window** stay, drawn as wax seals with
  a stamp crack, not circles.

**C3.2.3 Summons: the ten jurors of the halo (Zodiarch's ring, Arbiter's own).** The
brass halo carries **ten juror seats**. A beam from the Law mask wakes a seat; the juror
arcs down to a marked spot (900 ms total, the warning), attacks, and returns. One juror out in
phase 1, two from phase 2. Each has a pulsing **seal key**: three hits or the laser break it
(takes its walls, pull or chain with it, costs the Arbiter 3 sub-hits). Caps as the Zodiarch:
at most one wall-maker, one charger, one field effect and two ranged at once. All original
designs; first list for storyboard:

| Juror | Type | Attack (from) |
| --- | --- | --- |
| Bailiff's chain | wall | a chain stretches across the field above and below your row, then snaps toward you |
| Ledger | ranged | pages fly out in two columns; each page folds into a dart aimed at you |
| Quill | ranged | writes a line of ink on the field (warned), which then fires ink drops along it. Art: a white-to-violet feather, cream shaft, gold split nib dripping ink |
| Bell | field | each toll sends a ring with one gap; three tolls, the gap moves |
| Blindfold | field | darkens all but a circle round you for 3 s while needles cross the dark (reduced motion: dims) |
| Coin purse | ranged | throws coins that bounce off the top and bottom edges twice |
| Sword of judgement | charger | a great sword (about 150 px, twice the other jurors) rises point-up while the band it will cut is warned along your row (650 ms); it slashes down in a vertical arc and throws a **tall crescent of light** (88 px high) that slides across the field. Dodge by leaving the crescent's height; it slashes again at your new row. Art: long blade with a rune-marked fuller, winged gold quillons with a ruby, wrapped grip, ruby pommel |
| Key | wall | locks two lanes shut (bars), leaving a gap that closes slowly. Art: gold key with a trefoil bow, collar and toothed bit |
| Lantern | ranged | sweeps a light cone; anything in the cone for 0.5 s is shot at from the lantern |
| Oath book | ranged | opens and releases a spiral of letters (shootable, burst into two sparks) |

**C3.2.4 The Arbiter's own attacks (each from a visible emitter that gathers light first).**
- [x] Phase 1: **Gavel strike** (the gavel rises, a strike line on the floor of the field,
  a shock ring from the impact point that splits into embers), **three-mask volley** (each
  mask fires its own pattern in turn: Wrath fireballs, Law needles, Mercy slow pellets),
  **scales weigh-in** (pull toward the low pan; the weights are **magnet rocks** dropped from
  the pans, the level's rock as support).
- [x] Phase 2: **halo spokes** (the halo turns; three spokes light as beams sweeping 20°),
  **sentence lanes** (lines of light written across the field one word at a time, gaps
  where words break), **contempt** (shooting Mercy in P1–P2 still adds contempt; at full
  contempt the next volley doubles).
- [x] Phase 3 (the split, ≤35%): each floating head has **its own halo and its own set**
  (Wrath: charges and flame lanes; Law: beams and cells; Mercy: curtains and heals the
  others unless its seal is broken). They coordinate two-head combos, as now.
- [x] Finale (last head or ≤15%): **final verdict**, the Zodiarch's black hole and meteor
  fall analogue: the chest singularity becomes a gavel-shaped void that pulls (off under calm
  forces) and swallows shots, while seals stamp down at marked spots.

**C3.2.5 Bespoke projectiles and effects.**
- [x] Projectile sprites: gavel shock ring, ink darts, coins, chain links, wax seals,
  letters, page darts, light-word lanes (in `bosses/act2-rift.png`, warned shapes in the
  house style).
- [x] Effects: emitter gather and flash, juror arc from the halo, seal-key pulse and crack,
  rim colour per mask, body flinch on a weak hit, halo spin, scales tilt shown on the field
  (a faint tilted floor line), Conviction aura replacing the dashed circle.
- [x] Its own death script (`src/boss/death/`): masks crack in order Mercy, Law, Wrath; the
  halo falls and rolls; the singularity collapses, then rays (current `rays` finale as the
  last beat). About as long as the Zodiarch's.
- [x] Its own sound book (`src/boss/sound/book/arbiter.mjs`): gavel, toll, page, chain,
  verdict cues. Note: no Act 2 boss has a sound book yet (the six reuse Act 1 groups via
  `groupOf`); decide whether to do all six in this stage.

**C3.2.6 Process (as C3.1).**
- [x] Storyboard page `web/dev/arbiter-storyboard.html` (built 2026-12-07; open it on the dev
  server at `/arbiter-storyboard.html`): 22 animated tiles (movement, weak point, faces,
  3 phase 1 + 3 phase 2 attacks, the split, final verdict, death, and the ten jurors).
  Redrawn the same day: titan body, floating spinning head, movement particles,
  new sword, key and quill, Witness stand and Stamp removed. Second pass: bigger scary
  masks with no box behind them, a slimmer build, and the Sword of judgement's arc slash. Third pass: head enlarged and lowered; lone phase 3 heads face you between spins. Code: `web/dev/arbiter-storyboard.mjs` and
  `web/dev/arbiter-storyboard/` (kit, own attacks, jurors).
- [x] **Approval** of the storyboard (approved 2026-12-07).
- [x] **Build, in stages** (each leaves the game playable and `npm run check` green):
  - [x] **Stage 1, engine core** (2026-12-07): the engine is split into
    `web/native/boss/fights/arbiter/` (`data.h`, `walk.h`, `summons.h`, `attacks.h`, `fight.h`)
    and the Bailiff has its own `bailiff.h`. `x, y` is now the **pelvis**; body points are in
    `data.h` (`ARB_HEAD`, `ARB_CHEST`, wrist, pan). Done: the walk on the rail (hold, step to
    your row, step away, lean in; never the same twice; only between attacks; slower while
    the weak point is open), the head's spring turning (front mask in `aux[0]`, angle in
    `aux[5]`), only the front mask hurt (Wrath 1.2x, Law 1x, Mercy 0 + contempt), the moving
    singularity (`ARB_WEAK`: tell, open, countdown in `aux[8..11]`; shut, laser only), the
    armoured skin blocking shots, contact over head, torso and limbs. The old attacks and
    constructs stay for now but fire from points on the body. Decision taken: the wax seals
    now come with **full contempt** (three pips) instead of the old Mercy stance; breaking
    one clears contempt and opens the 3 s 2x Conviction window. Tests:
    `tests/boss/arbiter.test.mjs`; the demo and test pilots learnt where to shoot. The old
    sprites are only re-anchored to the pelvis (stage 5 replaces them).
  - [x] **Stage 2, own attacks** (2026-12-07, `arbiter/own.h`): gavel strike (strike line at
    your column, a warned shock ring, embers from its edge), three-mask volley (Wrath fireballs,
    Law needles down aim lines, Mercy curtain with a gap; doubled at full contempt, which spends
    it), scales weigh-in (pull toward the low pan, three magnet rocks; off under calm forces),
    halo spokes (three beams from the halo rim, each sweeping its own 20 degree wedge; spaced
    0.72 rad so a gap stays between wedges), sentence lanes (columns of words with one break that
    march left). Each from an emitter that gathers light (`aux[15]`); the weak point table
    `ARB_WEAK` now names these.
  - [x] **Stage 3, the ten jurors** (`arbiter/jurors.h`), replacing the constructs: the rise
    move, the Law beam, the arc from the seat to a marked spot, seal keys (3 hits or the laser,
    3 sub-hits to the Arbiter), the class caps; shots `SF_COIN`, `SF_LETTER` (shootable),
    `SF_INK`. Test hook field 12 holds summons.
  - [x] **Stage 4, phase 3 and the verdict** (`arbiter/split.h`): three heads with their own
    homes and sets (Wrath charge and flame lanes, Law cell and beam, Mercy curtains and heals
    while its seal holds), the gavel-shaped void (pull 0.5 px a tick, off under calm forces,
    swallows shots in 28 px) and four stamped seals.
  - [x] **Stage 5, renderer** (`src/boss/arbiter/`: `art.mjs` shared with the storyboard,
    `painter.mjs`, `hazards.mjs`, `juror-art.mjs`, `geometry.mjs`); shot painters for coins,
    letters and ink; guide text in `src/boss/guide/arbiter.mjs` (21 entries); dev states page
    `boss-states.html?kind=17` (42 tiles). The art is drawn in code from shaded shapes, so the
    old `arb-body` sprite is no longer used by the fight or its death.
  - [x] **Stage 6, death and sound** : `src/boss/death/arbiter.mjs` (masks crack Mercy, Law,
    Wrath; the halo falls and rolls; the singularity collapses, then rays; 3 s like the
    Zodiarch's) and `src/boss/sound/book/arbiter.mjs` (gavel, toll, page, chain, coin and
    verdict cues; the Bailiff borrows it a fifth higher). Decision: the other Act 2 bosses keep
    borrowing the Act 1 groups for now (`groupOf`); their own books are a later task.
- [x] Scene: juror slots and emitter points mirrored in `src/boss/scene.mjs` (scene golden).
- [x] Practice boss guide (`src/boss/act2/guide.mjs`) and Help text updated.
- [ ] Balance: scripted-pilot times per tier within ±15% of the Zodiarch's
  (`tests/level-baseline.mjs`, fight log); every attack has a counterplay in `COMBAT.md`.
  Counterplay done (COMBAT.md, the Arbiter section). **Times open (2026-12-07):** practice
  80 / 84 / 90 s at tier I and 103 s at tiers II and III, against the Zodiarch's 40 / 54 / 53;
  the gap is the shared health curve (84 design hits at Act 2's last region, 48 for the
  Zodiarch), and every Act 2 boss runs 48 to 113 s. Hitting the Zodiarch's times would mean
  about half the health. Level 12: 6/6 cleared, 92 / 108 / 119 s, 0.3 lives lost (par 160 s).
- [x] Tests: juror caps and spacing, seal-key break effects, weak-point locations per attack,
  calm-forces disables pulls (`tests/boss/arbiter.test.mjs`, 23 tests), replay determinism
  (`tests/replay.test.mjs`, phases 1 and 3).

## S7. Endless special power-ups (implemented 2026-12-07)

Endless only. These are **run upgrades**: unlike the timed pickups (multishot, shield, 2× fire),
each one lasts for the rest of the run and is earned at a fixed moment, so a long Endless run
visibly grows stronger to meet prestige speed-ups. Campaign, practice and demo never award them.
The ESP32 build is out of scope (web engine only, `web/native/`). The previous S7 plan (run
modifiers: faster asteroids, one life, power-ups only) is dropped; it is in git history.

| Upgrade | Earned when | Effect | Cap | Lost when |
| --- | --- | --- | --- | --- |
| **Wingman** | every **boss** defeat (waves 5, 10, … of each lap) | an escort ship joins your formation and fires your primary | 2 | it is hit (it dies instead of you) |
| **Overclock** (proposed) | every **mini-boss** defeat (waves 3, 8, … of each lap) | one stack: −10% secondary cooldown and +10% charge speed | 5 stacks | one stack per life lost |
| **Anchor** (proposed) | clearing a **region without losing a life** (all 5 of its waves) | on death the multiplier halves (rounded down, never below the prestige base) instead of resetting | 1 | never (a second one pays a score bonus instead) |

Pacing over one 30-wave lap: up to 6 wingman chances (capped at 2), 6 overclock stacks
(capped at 5) and 6 anchor chances. Each upgrade arrives as a distinct pickup dropped where the
boss or mini died (or at the region card for Anchor), next to the existing health drop, with its
own outline and cue; uncollected it waits 8 s, then flies to the nearest pilot so it is never
lost to bad luck.

- [x] **S7.1 Wingman.**
  - [x] Formation: up to two slots, above and below the ship (~28 px), following with a short
    lag and turning with your aim. A third earned wingman pays a score bonus instead.
  - [x] Fire: your **primary** only, at half your rate, sharing your bullet pool and the
    48-shot cap; it copies multishot and 2× fire. It never charges a secondary.
  - [x] Contact: a wingman has a small hitbox. A rock, boss shot or hazard that touches it
    destroys it and the threat (score as if you shot the rock); it never costs you a life.
    Boss body contact destroys it too.
  - [x] Persistence: wingmen survive your death and respawn protection; they are lost only by
    being hit. They leave the field during boss entrances and return after (no free entrance
    damage), and repels and lanes treat them as normal targets.
  - [x] Art: a smaller version of your hull in your paint with a dimmer trail; a wingman
    lost shows a short break-up and sound.
- [x] **S7.2 Overclock.** Stacks shown as pips beside the secondary meter; cooldowns read the
  stack count. Cap and per-stack value tuned in R1 (the Beam at 5 stacks must not trivialise
  armoured bosses; see Ironclad in C3.1).
- [x] **S7.3 Anchor.** One icon on the HUD multiplier when held. Death halves the current
  multiplier, never below `n + 1` at prestige *n*. Awarded on the region card after wave 5,
  25, … only when no pilot lost a life in that region.
- [x] **S7.4 Engine and scene.** Upgrades are data (id, trigger, cap, apply, lose) in one table
  in `web/native/`, recorded in replays bit-for-bit. Scene fields per pilot: wingman count and
  positions, overclock stacks, anchor flag (`scene-layout.mjs`, scene golden updated).
- [x] **S7.5 Rules to settle.**
  - [x] **Prestige starts:** starting at Prestige *N* currently gives no pickups. Proposed: start
    with no upgrades (the start-at choice stays a pure challenge).
  - [x] **Co-op:** each pilot keeps their own upgrades; the pilot who lands the killing hit gets
    the boss or mini drop, and Anchor needs both pilots to stay alive through the region.
  - [x] **Records:** Endless boards stay as they are (every Endless run can earn upgrades).
  - [x] **Interaction with the boss health drop:** both drops appear; neither replaces the other.
- [x] **S7.6 UI.** HUD icons, a one-line first-meeting card per upgrade (six words or fewer, as
  C2.4), Pause lists what you hold, Results shows upgrades earned and lost, Help explains all three.
- [x] **S7.7 Tests.** Each trigger fires only in Endless; caps and overflow bonuses; wingman
  absorbs exactly one threat and never costs a life; wingmen and stacks across death; Anchor
  floor at the prestige base; co-op ownership; replay determinism and the scene golden.

---

## S10. Ninefold Main-Boss Revamp & 2 New Act 1 Mini-Bosses (planned 2026-12-07)

Ninefold has been promoted from Wave 28 mini-boss to the **Wave 15 / Level 3 Ember Wastes main boss** (replacing Cinderforge, whose files have been removed). That leaves three design tasks:

- [ ] **S10.1 Ninefold main-boss revamp (Wave 15 · Ember Wastes).**
  - [ ] Expand Ninefold's 4-attack mini-boss kit into a full **3-phase + Tier II Frenzy** volcanic main-boss fight with escalating mechanics (Phase 1: Ember Tails, Volcanic Foxfire, Mirage Split; Phase 2: Magma Trail / Scorch Dash, Blazing Tail Fan + Twin Decoy Crossfire; Phase 3: Solar Corona / Nine-Tail Flare & rapid Ember Blink chains).
  - [ ] Add dedicated Phase 2/3 poses, volcanic telegraph cues, and Ember sound book cues (`web/src/boss/sound/book/cinderforge.mjs` → `ember.mjs`).
  - [ ] Tune Wave 15 HP, phase thresholds (`66% / 33%`), and Level 3 par time.
- [ ] **S10.2 New Mini-Boss #1 — Ember Wastes (Wave 13 · replacing Cinderling).**
  - [ ] Design & approve concept, silhouette, and attack kit matching Ninefold's Ember Wastes volcanic theme (replaces the old Cinderforge-derived Cinderling golem).
  - [ ] Implement C++ fight, pixel art sheet, painter, death sequence, field guide, sound cues, and tests.
- [ ] **S10.3 New Mini-Boss #2 — The Rift (Wave 28 · replacing Rift Wisp placeholder).**
  - [ ] Design & approve concept, silhouette, and attack kit as Zodiarch's true cosmic herald (replaces the temporary Wave 28 placeholder and unlocks the **Comet** hull).
  - [ ] Implement C++ fight, pixel art sheet, painter, death sequence, field guide, sound cues, and tests.

---

## S9. Endless upgrade bay: points spent on permanent ship upgrades (planned 2026-12-05)

Endless only (Campaign, Practice and the demo never show it). Every mini-boss and boss wave
pays **upgrade points**; after that wave a short **upgrade bay** opens and the pilot spends
them on permanent upgrades for the rest of the run (damage, fire rate and the rest below).
A long run gets stronger by the player's own choices, which offsets the prestige speed-ups.
Web engine only (`web/native/`); the ESP32 build is out of scope.

**Relationship to S7 (decide first, blocks both).** S7 hands out fixed rewards on the same
two triggers (Wingman on a boss, Overclock on a mini). Running both would pay twice for the same
kill. **Proposed: fold S7 into this bay.** Overclock becomes the *Secondary cooldown* track,
Wingman and Anchor become bay items (rows below), and S7's pickup-drop design is dropped. S7.1's
wingman behaviour and S7.3's Anchor rule are kept unchanged as the items' specifications.

**S9.1 Points (settle the numbers; blocks the rest).**
- [ ] Proposed: a **mini-boss** defeat pays **1 point**, a **boss** defeat **2 points**, plus
  **+1** if the fight was flawless (reuses the existing flawless-bonus test). One 30-wave
  lap: 6 minis + 6 bosses = **18 points**, up to 30 with every fight flawless.
- [ ] Points can be **banked** (spent at a later bay). Unspent points are shown on Results
  and are worth nothing at the end.
- [ ] A mini or boss that is not defeated (wave timer or death) pays nothing. Decide whether a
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
| **Damage** | +25% primary damage | 4 (×2) | Fractions accumulate per target (sub-hits, as Cinderforge already uses). Lance stays 3 → up to 6. |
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
- **Out:** co-op, any network, hulls and unlocks, settings screens beyond a
  volume/mute toggle, music, tiers, Endless power-ups.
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
  families, prestige, Act 2, achievements and Endless power-ups. Tune the
  level time targets and loadout tradeoffs from real play, including the 3+ lives star.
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

## S4. LAN co-op (after S3)

First network release: the completed co-op rules on two machines, one hosting.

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
- [ ] Play → Co-op → **Local** / **LAN** / **Online** (see "The three ways to play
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
- [ ] Two machines over LAN: co-op, with a gamepad on each; also verify the
  completed loadouts, campaign progression, Endless power-ups, achievements and scoring rules.
- [ ] Inject latency (50, 100, 200 ms), jitter, 2–5% loss, duplicate and late inputs, and a
  reconnect; scores and attribution agree on both machines.
- [ ] Host departure and late join handled cleanly.
- [ ] Document results in `docs/ACCEPTANCE.md`; two tabs on one machine are not acceptance.

---

## Website features — after LAN acceptance

Build W1, then W2/S5, then W3 only if selected. Prepare and test privately; public production
deployment is the final R8 step after R6. A static-only early launch is no longer a priority.
Use the existing planned stack (Vercel page/API, Railway rooms, Redis, optional Postgres/Clerk),
rechecking platform behaviour and pricing when work starts. Online co-op reuses the
completed LAN server and local rules. Deployment must not become a prerequisite for gameplay work.

---

### W1. Static site (the completed local game)

Include the completed campaign, Endless, loadouts, local co-op, Endless power-ups and achievements.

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
| 26 | A domain name | W1 (and Clerk production) | Buy one before W1 |
| 23 | Do we want accounts at all, and for what (cloud saves, global boards, friends)? | W3 | Optional accounts, guests keep the full game; build after W2 |
| 24 | Auth and database provider | W3 | Clerk, with Postgres in the Railway project; only servers touch the database |
| 2 | Allow `ws` as the one runtime dependency, and put the server in `web/server/` | S4 | Yes |
| 3 | Client-side prediction for the local ship | S4.6 | Decide after measuring LAN latency |
| 7 | Endless upgrades: do Prestige starts begin with any? | S7.5, S9.1 | No; starting prestige stays a pure challenge |
| 27 | Merge S7's fixed rewards into the S9 upgrade bay? | S7, S9 | Yes: Overclock becomes a track, Wingman and Anchor become bay items |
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
| Vercel account (and the Vercel CLI if deploying a prebuilt `dist/site/` from CI) | W1 | Recheck plan terms and limits before provisioning |
| Two physical gamepads, ideally an identical pair plus a different brand | S4 | Same model twice is an acceptance case |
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
