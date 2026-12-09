# Next steps archive — 2026-12-09

Completed milestones archived from `nextSteps.md` on 2026-12-09. Earlier archives live in git history (`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

---

## C3.2 Arbiter rework — engine, art, death, sound & tests (completed 2026-12-07)

*Note: Only fight-length balance against the Zodiarch remains open in `nextSteps.md`.*

The Arbiter (Act 2 level 12) was rebuilt from a static ~470-line fight into a multi-part colossus matching the Zodiarch's depth of movement, summons, emitters, weak points, projectiles, death script, and sound book.

### Completed checklist
- [x] **Visual direction & titan art:** Gold titan drawn in code from shaded parts (`src/boss/arbiter/art.mjs`), floating three-faced head (Wrath / Law / Mercy scary masks, 30×38, no neck, outlined in mask colour), brass halo, gavel arm, scales arm, chest singularity. Replaced legacy franchise-name comment in `arbiter.h`.
- [x] **C3.2.1 Movement:** Vertical rail walk (`x 330–430`) with slow weighted steps (hold, step to pilot, step away, lean in, rise; never same twice), striding legs, movement particles (footfall plates, motes, sole jets, speed lines), damped-spring head turning, armoured skin blocking shots.
- [x] **C3.2.2 Weak points:** Turned-face damage rule (Wrath 1.2×, Law 1×, Mercy 0 + contempt) + moving chest singularity (`ARB_WEAK`: 600 ms twitch, 2.2–3 s open with countdown ring, pink rim, 0.6× slow-down; laser reaches any time) + wax seals on full contempt opening the 3 s 2× Conviction window.
- [x] **C3.2.3 Ten jurors of the halo (`arbiter/jurors.h`):** Bailiff's chain, Ledger, Quill, Bell, Blindfold, Coin purse, Sword of judgement (150 px arc slash + 88 px crescent), Key, Lantern, Oath book — with Law-mask wake beam, 900 ms arc warning, pulsing seal keys (3 hits or laser, 3 sub-hits to Arbiter), and Zodiarch-style class caps.
- [x] **C3.2.4 Own attacks (`arbiter/own.h`, `arbiter/split.h`):** Phase 1 (Gavel strike, three-mask volley, scales weigh-in with magnet rocks), Phase 2 (halo spokes, sentence lanes, contempt doubling), Phase 3 split (three independent heads with own halos & sets), Finale (gavel-shaped void pulling & swallowing shots + stamped seals).
- [x] **C3.2.5 Bespoke projectiles, effects, death & sound:**
  - Renderer (`src/boss/arbiter/`: `art.mjs`, `painter.mjs`, `hazards.mjs`, `juror-art.mjs`, `geometry.mjs`) + shot painters (`SF_COIN`, `SF_LETTER`, `SF_INK`) + 21 guide entries + 42 dev-state tiles (`boss-states.html?kind=17`).
  - Death script (`src/boss/death/arbiter.mjs`): masks crack Mercy → Law → Wrath, halo falls and rolls, singularity collapses, final rays (~3 s).
  - Sound book (`src/boss/sound/book/arbiter.mjs`): gavel, toll, page, chain, coin, verdict cues (Bailiff borrows it a fifth higher).
- [x] **C3.2.6 Storyboard & verification:**
  - Interactive 22-tile storyboard (`web/dev/arbiter-storyboard.html`) approved 2026-12-07.
  - Stages 1–6 implemented cleanly (`arbiter/` split from `bailiff.h`).
  - Scene golden (`src/boss/scene.mjs`), Practice boss guide, Help text, `COMBAT.md` counterplay, 23 unit tests (`tests/boss/arbiter.test.mjs`), and replay determinism (`tests/replay.test.mjs`) all green.

---

## S7. Endless special power-ups (completed 2026-12-07)

Endless-only permanent run upgrades earned at fixed milestones (Campaign, Practice, and Demo never award them; web engine only):

| Upgrade | Earned when | Effect | Cap | Lost when |
| --- | --- | --- | --- | --- |
| **Wingman** | Every boss defeat | Escort ship in formation firing primary at half rate (copies multishot & 2× fire) | 2 | Hit by rock, boss shot, or hazard (absorbs threat instead of pilot) |
| **Overclock** | Every mini-boss defeat | −10% secondary cooldown and +10% charge speed per stack | 5 | 1 stack per life lost |
| **Anchor** | Flawless region clear (all 5 waves, no life lost) | Death halves multiplier (floor = prestige base `n + 1`) instead of resetting | 1 | Never (overflow pays score bonus) |

### Completed checklist
- [x] **S7.1 Wingman:** Two formation slots (~28 px), primary fire at half rate sharing bullet pool, small hitbox absorbing one threat without costing a life, survives pilot death, retreats during boss entrances, mini-hull art + break-up cue.
- [x] **S7.2 Overclock:** Pips beside secondary meter; cooldowns and charge speed scale with stacks.
- [x] **S7.3 Anchor:** HUD multiplier icon; death halves multiplier with prestige floor; awarded on flawless region clear.
- [x] **S7.4 Engine & scene:** Data-driven table in `web/native/`, replay bit-for-bit determinism, scene fields + golden updated.
- [x] **S7.5 Rules settled:** Prestige starts begin with no upgrades; co-op awards boss/mini drops to the killer and Anchor requires both pilots alive; Endless records unchanged; appears alongside boss health drop.
- [x] **S7.6 UI:** HUD icons, one-line first-meeting cards, Pause inventory, Results summary, Help documentation.
- [x] **S7.7 Tests:** Endless-only triggers, caps & overflow bonuses, wingman threat absorption, death persistence, Anchor prestige floor, co-op ownership, replay determinism, scene golden.

---

## S10. Ninefold Main-Boss Revamp & 2 New Act 1 Mini-Bosses (completed 2026-12-07)

Ninefold was promoted from Wave 28 mini-boss to the **Wave 15 / Level 3 Ember Wastes main boss** (replacing Cinderforge, whose files were removed).

- [x] **S10.1 Ninefold main-boss revamp (Wave 15 · Ember Wastes):** Living-fire coat (volcanic fire tongues, molten-gold rim, glowing slanted fox eye across all poses) and full 3-phase kit (`NA_POUNCE` Cinder Pounce + scorch patches in Phase 2, `NA_FLARE` Solar Flare Ring + foxfire pair and landing ember lance in Phase 3).
- [x] **S10.2 Kindle — Ember Wastes mini-boss (Wave 13 · replacing Cinderling):** Volcanic ember-spirit with flickering flame mane, 3 orbiting basalt plates flaring open for 2.2 s, shootable Magma Lob + scorch pool, and Ember Dash + rising sparks.
- [x] **S10.3 Solstice — The Rift mini-boss (Wave 28 · Quasi-Star Dyson Sphere):** Dyson Sphere megastructure around a central black-hole Quasi-Star with 2 orbiting Key-Star siphon nodes (breaking either cracks petals open for 3.0 s), Ecliptic Sweep beam, and Accretion Burst nova; unlocks the **Comet** hull.

---

## UI Overhaul — Attract Open (Borderless Cyan) (completed 2026-12-09)

- [x] **Campaign Levels cleanup:** Removed redundant par-time explainer note and `"Not cleared yet"` clutter.
- [x] **Endless starting-prestige flow:** Dedicated starting-prestige picker when launching Endless.
- [x] **How to Play redesign:** Converted dense scrolling prose into a 5-slide desktop briefing (`web/html/help.html`, `web/src/screens/help.mjs`, `web/styles/theme/guide/help.css`).
- [x] **Attract Open (Borderless Cyan) theme rollout:** Applied the approved 16-bit arcade attract-mode style across `web/styles/tokens.css` and `web/styles/theme/*.css` — deep midnight indigo void (`#05041a`), multi-stop chrome `ASTEROIDS` logo, pixel-art Vanguard ship-sprite menu cursor, translucent indigo panes with top/bottom cyan (`#38e0ff`) and gold (`#ffd36b`) scan-rules, solid cyan equipped weapon tiles, smooth `cubic-bezier(0.22, 1, 0.36, 1)` transitions, and zero leftover mock PNGs/files. Verified green with `npm run format && npm run check` (440/440 tests, Prettier, ESLint).
