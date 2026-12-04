#include "scoring.h"
#include "core/scoring.h"

static ScoringState score_state
        = {1, SCORE_DEFAULT_MAX_MULTIPLIER, 0, false, 0, 0, 1};

void scoring_reset() {
    score_reset(&score_state);
}

void scoring_set_base(uint8_t base_multiplier) {
    score_set_base(&score_state, base_multiplier);
}

uint8_t scoring_base() {
    return score_state.base_multiplier ? score_state.base_multiplier : 1;
}

uint8_t scoring_max() {
    return score_state.max_multiplier ? score_state.max_multiplier
                                      : SCORE_DEFAULT_MAX_MULTIPLIER;
}

uint32_t scoring_add(uint32_t total, uint32_t delta) {
    return score_add_clamped(total, delta);
}

void scoring_update(unsigned long game_ms) {
    score_update(&score_state, game_ms);
}

uint32_t scoring_award(uint32_t base_points, unsigned long game_ms) {
    return score_award(&score_state, base_points, game_ms);
}

uint32_t scoring_award_no_bonus(uint32_t base_points, unsigned long game_ms) {
    return score_award_ex(&score_state, base_points, game_ms, false);
}

uint32_t scoring_last_bonus() {
    return score_state.last_bonus;
}

uint8_t scoring_multiplier() {
    return score_state.multiplier;
}

unsigned long scoring_chain_left(unsigned long game_ms) {
    return score_chain_left(&score_state, game_ms);
}
