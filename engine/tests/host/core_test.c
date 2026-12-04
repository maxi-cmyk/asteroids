#include "core/difficulty.h"
#include "core/score_table.h"
#include "core/scoring.h"
#include <assert.h>
#include <limits.h>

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
    return 0;
}
