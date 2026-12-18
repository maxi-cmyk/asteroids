# Next Steps Archive — 2026-12-18

Completed milestones moved out of `nextSteps.md` on 2026-12-18. Earlier history lives in
`docs/nextSteps-2026-12-10.archive.md`, `docs/nextSteps-2026-12-09.archive.md`, and git history
(`git show 213149f:docs/nextSteps-2026-11-23.archive.md`).

---

## S8. ESP32 handheld release — completed 2026-12-18

- **Scope:** barebones single-player handheld release on 128×64 SSD1306 OLED with one joystick
  and one fire button. Cut mute/volume toggle and laser (shots only); added Settings screen
  (`STATE_SETTINGS`, joystick click on title) to toggle **Press to fire** (default) vs **Hold to
  fire** (`HOLD_FIRE_INTERVAL_MS = 160 ms`), persisted in NVS (`asteroids/hold-fire`).
- **Sentinel-lite C17 core (`engine/include/core/sentinel_lite.h`, `engine/core/sentinel_lite.c`):**
  every 5th wave (`18` HP, cap `3` hits per open window, Alert at `≤ 9` HP), harmless `1400 ms`
  entrance, rail tracking clamped to `[22, 52]` with `≥ 23.5 px` safe corridor, `900 ms` dashed
  lance warning + solid beam, 3-needle fan (`SENTINEL_SHOT_MAX = 6`), player death clearing
  active hazards without resetting HP or Alert, and `500` base points via
  `scoring_award_no_bonus()`.
- **Sprites, HUD, SFX, & emulator:** 18×18 open/closed 1-bit sprites in
  `engine/include/sprite.h`, HUD boss HP bar replacing `W<n>` in `engine/src/display.cpp`,
  `SFX_BOSS_TELL` and `SFX_BOSS_STING` prioritized above `SFX_SHOOT` in `engine/src/sound.cpp`,
  and browser 128×64 hardware emulator at `web/dev/tools/oled.html`.
- **Budgets & acceptance:** `pio run` RAM `14.6%` (`47,836 / 327,680` B), Flash `60.6%`
  (`794,353 / 1,310,720` B, under 70% budget); strict-C17 host tests (`run_host.sh`), web suite
  (`npm run check`), OLED browser screenshots, ESP32 flash, and physical handheld playtest all
  passed (recorded in `docs/ACCEPTANCE.md`).
- **Deferred (optional):** S8.7 portable battery power and enclosure remain optional.

---

## Maintenance and pre-merge audit — completed 2026-12-18

- **Required assets:** verified every asset in `web/tools/required-assets.mjs` is tracked in git.
- **S9 Endless Upgrade Bay wave hold:** added `upgrade_bay_pending()` to `boss_controls_wave()`
  in `web/native/boss/lifecycle.h` so Wave `n + 1` rocks stay held until the Upgrade Bay closes,
  and auto-closed the pending bay in `web/src/demo/engine.mjs` after boss death finishes.
- **S9 Combo Window fix:** added window-aware `score_update_window` / `score_award_window` /
  `score_chain_left_window` in `engine/core/scoring.c` and wired `upgrade_chain_window()`
  across solo, co-op, `SCENE_CHAIN_MS`, and clamped `chainFill` HUD width in `play.mjs`.
- **Achievements (`attract_watcher`):** fixed `web/src/app/flow/presenter.mjs` to check
  `app.demo.scene()?.[S.GAME_MS] >= 120_000` instead of the idle player scene.
- **CI workflow (`.github/workflows/check.yml`):** switched `pip install platformio` to a Python
  venv (`~/.pio-venv`) for Ubuntu 24.04 PEP 668 compatibility.
