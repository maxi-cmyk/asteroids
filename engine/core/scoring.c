#include "core/scoring.h"

static const uint8_t KILLS_PER_MULTIPLIER = 3;

static uint8_t effective_max(const ScoringState *state) {
    return state->max_multiplier ? state->max_multiplier
                                 : SCORE_DEFAULT_MAX_MULTIPLIER;
}

void score_reset(ScoringState *state) {
    if (!state->max_multiplier) {
        state->max_multiplier = SCORE_DEFAULT_MAX_MULTIPLIER;
    }
    state->multiplier = 1;
    state->chain_kills = 0;
    state->chain_active = false;
    state->last_kill_ms = 0;
    state->last_bonus = 0;
}

void score_set_max(ScoringState *state, uint8_t max_multiplier) {
    state->max_multiplier = max_multiplier ? max_multiplier
                                           : SCORE_DEFAULT_MAX_MULTIPLIER;
    if (state->multiplier > state->max_multiplier) {
        state->multiplier = state->max_multiplier;
    }
}

void score_update(ScoringState *state, unsigned long game_ms) {
    if (state->chain_active
        && game_ms - state->last_kill_ms >= SCORE_CHAIN_WINDOW_MS) {
        score_reset(state);
    }
}

uint32_t score_award_ex(ScoringState *state,
                        uint32_t base_points,
                        unsigned long game_ms,
                        bool allow_cap_bonus) {
    score_update(state, game_ms);
    state->last_bonus = 0;

    if (!base_points) {
        return 0;
    }

    uint8_t cap = effective_max(state);
    bool was_at_cap = state->multiplier >= cap;
    uint32_t awarded = base_points * state->multiplier;
    uint32_t bonus = (allow_cap_bonus && was_at_cap) ? (awarded / 4U) : 0U;
    state->last_bonus = bonus;
    state->last_kill_ms = game_ms;
    state->chain_active = true;

    if (state->multiplier < cap) {
        state->chain_kills++;
        if (state->chain_kills == KILLS_PER_MULTIPLIER) {
            state->multiplier++;
            state->chain_kills = 0;
        }
    }

    return awarded + bonus;
}

uint32_t
score_award(ScoringState *state, uint32_t base_points, unsigned long game_ms) {
    return score_award_ex(state, base_points, game_ms, true);
}

unsigned long score_chain_left(const ScoringState *state,
                               unsigned long game_ms) {
    if (!state->chain_active
        || game_ms - state->last_kill_ms >= SCORE_CHAIN_WINDOW_MS) {
        return 0;
    }

    return SCORE_CHAIN_WINDOW_MS - (game_ms - state->last_kill_ms);
}
