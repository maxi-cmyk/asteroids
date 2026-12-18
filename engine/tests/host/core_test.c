#include "core/difficulty.h"
#include "core/score_table.h"
#include "core/scoring.h"
#include "core/sentinel_lite.h"
#include <assert.h>
#include <limits.h>

static void test_sentinel_lite_core(void) {
    SentinelLite boss = {0};
    sentinel_lite_spawn(&boss, 1000);
    assert(boss.active && boss.phase == SENT_PHASE_ENTERING);
    assert(boss.hp == SENTINEL_MAX_HP && !boss.plate_open);

    // Entrance is harmless and invulnerable.
    assert(!sentinel_lite_hits_ship(&boss, boss.x, boss.y, 3.0f));
    bool damaged = false;
    bool killed = false;
    assert(!sentinel_lite_hit_segment(
            &boss, 0.0f, boss.y, 150.0f, boss.y, 1200, &damaged, &killed));
    assert(!damaged && !killed);

    // Opens plate at 1400 ms elapsed.
    for (unsigned long ms = 1020; ms <= 2400; ms += 20) {
        sentinel_lite_update(&boss, 35.0f, ms, 20);
    }
    assert(boss.phase == SENT_PHASE_OPEN && boss.plate_open);
    assert(sentinel_lite_hits_ship(&boss, boss.x, boss.y, 3.0f));

    // Window hit cap closes plate at 3 hits and triggers hit flash.
    for (int i = 0; i < SENTINEL_WINDOW_HIT_CAP; i++) {
        assert(sentinel_lite_hit_segment(
                &boss, 0.0f, boss.y, 120.0f, boss.y, 2420, &damaged, &killed));
        assert(damaged && !killed);
    }
    assert(boss.hit_flash_left_ms == SENTINEL_HIT_FLASH_MS);
    assert(boss.hp == SENTINEL_MAX_HP - SENTINEL_WINDOW_HIT_CAP);
    assert(!boss.plate_open && boss.phase == SENT_PHASE_RECOVER);

    // Closed plate absorbs bullet with no damage.
    assert(sentinel_lite_hit_segment(
            &boss, 0.0f, boss.y, 120.0f, boss.y, 2440, &damaged, &killed));
    assert(!damaged && boss.hp == SENTINEL_MAX_HP - SENTINEL_WINDOW_HIT_CAP);

    // Safe corridor >= 20 px for every rail Y across [22, 52].
    for (int ry = (int)SENTINEL_RAIL_MIN_Y; ry <= (int)SENTINEL_RAIL_MAX_Y;
         ry++) {
        float ly = (float)ry;
        float top_gap = (ly - SENTINEL_LANCE_HALF_H) - (float)SENTINEL_HUD_H;
        float bot_gap = (float)SENTINEL_SCREEN_H - (ly + SENTINEL_LANCE_HALF_H);
        float safe_gap = top_gap > bot_gap ? top_gap : bot_gap;
        assert(safe_gap >= 20.0f);
    }

    // Track toward ship_y=10 during pre-lance recover, freeze during lance.
    unsigned long t = 2440;
    float y_before_recover = boss.y;
    bool saw_lance_warn = false;
    float locked_lance_y = 0.0f;
    while (t < 6000 && boss.phase != SENT_PHASE_LANCE_FIRE) {
        sentinel_lite_update(&boss, 10.0f, t, 20);
        if (boss.event_lance_warn) {
            assert(!saw_lance_warn);
            saw_lance_warn = true;
            locked_lance_y = boss.y;
            assert(boss.y < y_before_recover);
            assert(boss.y >= SENTINEL_RAIL_MIN_Y
                   && boss.y <= SENTINEL_RAIL_MAX_Y);
        }
        if (boss.phase == SENT_PHASE_LANCE_WARN) {
            assert(boss.y == locked_lance_y);
        }
        t += 20;
    }
    assert(saw_lance_warn && boss.phase == SENT_PHASE_LANCE_FIRE);
    assert(boss.hit_flash_left_ms == 0);
    assert(boss.y == locked_lance_y);
    assert(sentinel_lite_hits_ship(&boss, 12.0f, boss.y, 3.0f));
    assert(!sentinel_lite_hits_ship(&boss, 12.0f, 55.0f, 3.0f));
    assert(!sentinel_lite_hits_ship(&boss, 120.0f, boss.y, 3.0f));

    // Advance to fan post and check 3 needles spawn within cap.
    while (t < 10000 && boss.phase != SENT_PHASE_FAN_POST) {
        sentinel_lite_update(&boss, 35.0f, t, 20);
        t += 20;
    }
    assert(boss.phase == SENT_PHASE_FAN_POST);
    int shot_count = 0;
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        shot_count += boss.shots[i].active ? 1 : 0;
    }
    assert(shot_count == 3);

    // Player death clears shots without resetting HP or active state.
    uint8_t hp_before_death = boss.hp;
    sentinel_lite_on_player_death(&boss, t);
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        assert(!boss.shots[i].active);
    }
    assert(boss.active && boss.hp == hp_before_death);

    // Full simulated fight: 18 hits kill within 30-45 s target window.
    SentinelLite fight = {0};
    sentinel_lite_spawn(&fight, 0);
    unsigned long fight_ms = 0;
    unsigned long last_shot_ms = 0;
    while (fight.active && fight_ms < 60000) {
        fight_ms += 20;
        sentinel_lite_update(&fight, 37.0f, fight_ms, 20);
        if (fight.plate_open && fight_ms - last_shot_ms >= 200) {
            last_shot_ms = fight_ms;
            sentinel_lite_hit_segment(&fight,
                                      20.0f,
                                      fight.y,
                                      120.0f,
                                      fight.y,
                                      fight_ms,
                                      &damaged,
                                      &killed);
        }
    }
    assert(!fight.active && fight.alert);
    assert(fight_ms >= 30000 && fight_ms <= 45000);
}

int main(void) {
    ScoringState first = {0};
    ScoringState second = {0};
    score_reset(&first);
    score_reset(&second);
    for (int i = 0; i < 3; i++) {
        assert(score_award(&first, 20, 100) == 20);
    }
    assert(first.multiplier == 2);
    assert(second.multiplier == 1);
    assert(score_award(&second, 20, ULONG_MAX - 10) == 20);
    assert(score_chain_left(&second, 5) == SCORE_CHAIN_WINDOW_MS - 16);
    score_update(&first, 3100);
    assert(first.multiplier == 1);
    assert(second.chain_active);

    // S2: max-combo bonus pays +25% only when already at max_multiplier before
    // the kill, keyed to max_multiplier rather than a literal 5.
    ScoringState capped = {0};
    score_reset(&capped);
    for (int i = 0; i < 11; i++) {
        score_award(&capped, 100, 100);
    }
    assert(capped.multiplier == 4 && capped.last_bonus == 0);
    // 12th kill reaches x5 from x4: no bonus yet.
    assert(score_award(&capped, 100, 120) == 400);
    assert(capped.multiplier == 5 && capped.last_bonus == 0);
    // 13th kill while holding x5: 500 + 25% (125) = 625.
    assert(score_award(&capped, 100, 140) == 625);
    assert(capped.last_bonus == 125);
    // Boss/mini-boss exclusion: allow_cap_bonus=false pays base*cap with 0 bonus.
    assert(score_award_ex(&capped, 100, 160, false) == 500);
    assert(capped.last_bonus == 0);
    // Custom max_multiplier (C2 prestige readiness): at x5 with cap x7, no bonus.
    score_set_max(&capped, 7);
    assert(score_award(&capped, 100, 180) == 500 && capped.last_bonus == 0);
    for (int i = 0; i < 5; i++) {
        score_award(&capped, 100, 200);
    }
    assert(capped.multiplier == 7 && capped.last_bonus == 0);
    assert(score_award(&capped, 100, 220) == 875 && capped.last_bonus == 175);
    score_reset(&capped);
    assert(capped.multiplier == 1 && capped.max_multiplier == 7
           && capped.last_bonus == 0);

    // C2: prestige base multiplier (n = 0, 1, 4, 98, 99), cap = base + 4,
    // reset returns to base, base clamps at x99, and 32-bit score saturates.
    const unsigned prestiges[] = {0, 1, 4, 98, 99, 150};
    const uint8_t expected_base[] = {1, 2, 5, 99, 99, 99};
    for (unsigned idx = 0; idx < 6; idx++) {
        ScoringState ps = {0};
        uint8_t req = prestiges[idx] + 1U > 255U ? 255U : (uint8_t)(prestiges[idx] + 1U);
        score_set_base(&ps, req);
        assert(ps.base_multiplier == expected_base[idx]);
        assert(ps.multiplier == expected_base[idx]);
        assert(ps.max_multiplier == expected_base[idx] + 4U);
        for (int k = 0; k < 12; k++) {
            score_award(&ps, 10, 100);
        }
        assert(ps.multiplier == expected_base[idx] + 4U);
        uint32_t at_cap = score_award(&ps, 100, 120);
        uint32_t base_val = 100U * (uint32_t)(expected_base[idx] + 4U);
        assert(at_cap == base_val + base_val / 4U);
        assert(ps.last_bonus == base_val / 4U);
        score_update(&ps, 120 + SCORE_CHAIN_WINDOW_MS);
        assert(ps.multiplier == expected_base[idx]);
        assert(!ps.chain_active);
    }
    // Custom chain window (S9 Combo Window): 3800 ms stays alive at 3500 ms.
    ScoringState windowed = {0};
    score_reset(&windowed);
    assert(score_award_window(&windowed, 20, 100, true, 3800) == 20);
    assert(score_chain_left_window(&windowed, 3600, 3800) == 300);
    score_update_window(&windowed, 3600, 3800);
    assert(windowed.chain_active);
    score_update_window(&windowed, 3900, 3800);
    assert(!windowed.chain_active && windowed.multiplier == 1);

    // 32-bit saturating arithmetic never wraps.
    ScoringState sat = {0};
    score_set_base(&sat, 99);
    assert(score_award(&sat, UINT32_MAX / 2U, 100) == UINT32_MAX);
    assert(score_add_clamped(UINT32_MAX - 10U, 50U) == UINT32_MAX);
    assert(score_add_clamped(100U, 250U) == 350U);

    ScoreTable table = {0};
    uint8_t record[SCORE_RECORD_BYTES] = {0};
    assert(score_insert(&table, 1234, "ABC") == 0);
    assert(score_insert(&table, 1234, "XYZ") == 1);
    score_encode(&table, record);
    assert(record[0] == 1 && record[1] == 2);
    assert(record[2] == 210 && record[3] == 4);
    assert(record[6] == 'A' && record[9] == 0);
    ScoreTable loaded = {0};
    assert(score_decode(&loaded, record));
    assert(loaded.count == 2 && loaded.entries[1].initials[0] == 'X');
    record[41] = 1;
    assert(!score_decode(&loaded, record));
    assert(loaded.count == 2 && loaded.entries[0].score == 1234);
    assert(score_insert(&loaded, 999999, "BAD!") == -1);
    assert(loaded.count == 2);

    assert(core_difficulty_for_wave(0).speed
           == core_difficulty_for_wave(1).speed);
    assert(core_difficulty_for_wave(24).population
           == core_difficulty_for_wave(65535).population);
    test_sentinel_lite_core();
    return 0;
}
