# Next Steps Archive — 2026-12-10

Completed milestones moved out of `nextSteps.md` on 2026-12-10. Earlier history lives in
`docs/nextSteps-2026-12-09.archive.md` and git history (`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

---

## C3.2 Arbiter balance follow-up — completed 2026-12-09

- Lowered `OPS_ARBITER.k` from `5` to `3` and added a `1.5×` weak-point bonus on the open chest singularity (`bs_arbiter_soak`, doubled during Conviction). Scripted-pilot times are within ±15% of Zodiarch at every tier (`45 / 52 / 54 s` vs `40 / 54 / 53 s`; 0 faults; Level 12 cleared at `~82 s`, par `125 s`).

---

## UI Graphics Upgrade (Variant A + Variant C) & 16-Bit Feel Pass — completed 2026-12-10

- **Variant A (16-Bit Arcade Cockpit)** across menus/HUD (`--px-cut` stepped corners, upper-left cyan/amber rim bevels, scanline wells, 3 distinct Mode Select showcase worlds, zero emojis — replaced `⚓` with 16×16 pixel Anchor sprite) + **Variant C (Celeste)** open black-hole Hangar.
- **Controls & 16-Bit Feel:**
  - Keyboard Shield activates on press edge (preserving controller `L1+R1` and keyboard `Q+E` precision chords).
  - Direct 1:1 mouse aim snap at `mouseAimSensitivity >= 1`, plus 120 ms discrete action buffers for Shield & Secondary.
  - Dual-axis `trauma²` screen shake, 70/100 ms visual hit-stop on heavy impacts, squared audio volume curve + `DynamicsCompressorNode` limiter + SFX pitch jitter.
  - Visible Precision hitbox core (5×5 magenta / 3×3 white), floating rock-kill score pops, last-life HUD pulse, `R` quick-restart hotkey for Campaign/Practice, Mode Select `"Continue"` last-mode state, and clean post-warp level load (suppressed redundant `WAVE 1`, initial region banner, and `"Get ready"` hint).
- **Act 2 Boss Projectile Tuning:** Reduced simultaneous projectile density across Syzygy, Puppeteer, Reckoner, Ironclad, Umbra, Shade (mini), and Arbiter (22–45% reduction on the densest phases; tightened Level 12 par to `125 s`).

---

## S9. Endless Upgrade Bay — completed 2026-12-10

- **Engine & tracks (`web/native/upgrades.h`, `combat.h`, `coop.h`, `exports/game.h`):** Mini-boss = 1 pt, Boss = 2 pts, +1 flawless (Endless only; Prestige starts at 0 pts; points bank across waves). All 8 ranked tracks (Damage w/ deterministic quarter-damage accumulator, Fire rate, Shot speed, Secondary CD/Overclock, Engines, Combo window, Power-up time, Magnet) and 5 one-offs (Extra life 3/5/7 up to 5, Wingman, Anchor, Shield reserve, Piercing) implemented with co-op per-pilot hooks.
- **UI & co-op (`upgrade-bay.mjs`, `menu-navigator.mjs`, `play-chrome.mjs`, `results.mjs`, `help.html`):** Concept 1 3-card arcade draft with custom 16×16 pixel icons (`assets/ui/upgrades.png`), S7 drop handoff delay, keyboard/controller/pointer support, co-op P1→P2 handoff, HUD points badge, Pause & Results build summaries (with unspent points), and Help Endless slide note.
- **Replays & tests (`replay-schema.mjs`, `tests/upgrade-bay.test.mjs`):** `web_upgrade_buy`, `web_upgrade_reroll`, and `web_upgrade_close` recorded in replays with deterministic hash verification, plus co-op, cap, stat-scaling, and Results snapshot tests.

---

## C4. Achievements — completed 2026-12-10

- **Core (`web/src/achievements/`):** `list.mjs` (26 high-signal achievements across 6 categories covering Act 1 + Act 2 and S9 Upgrade Bay), `store.mjs` (versioned per-profile `asteroids.web.achievements-v1` integrated into `save.mjs` with `Math.min` earliest date + `Math.max` counter merge), and pure `watcher.mjs` (zero C++/WASM/ABI changes; replay-deterministic; Practice/Demo excluded).
- **UI & art:** `tools/make-achievement-icons.py` → `assets/ui/achievements.png` (registered in `tools/required-assets.mjs`), `toast.mjs` reusing `#unlockToast` (1.8 s top-right, batched, `aria-live="polite"`), Records → Achievements grid (`records.html`, `records.mjs`), and Results earned-this-run line (`results.mjs`).
- **Tests (`tests/achievements.test.mjs`):** store persistence/merge/legacy fallback, all watcher categories, Practice/Demo exclusion, and replay determinism.
