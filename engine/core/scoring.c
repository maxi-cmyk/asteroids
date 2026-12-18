#include "core/scoring.h"

static const uint8_t KILLS_PER_MULTIPLIER = 3;

static uint8_t effective_base(const ScoringState *state) {
    if (!state->base_multiplier) {
        return 1;
    }
    return state->base_multiplier > SCORE_MAX_BASE_MULTIPLIER
                   ? SCORE_MAX_BASE_MULTIPLIER
                   : state->base_multiplier;
}

static uint8_t effective_max(const ScoringState *state) {
    uint8_t base = effective_base(state);
    uint8_t fallback = (uint8_t)(base + 4U);
    if (!state->max_multiplier) {
        return fallback;
    }
    return state->max_multiplier < base ? base : state->max_multiplier;
}

uint32_t score_add_clamped(uint32_t total, uint32_t delta) {
    return delta > (UINT32_MAX - total) ? UINT32_MAX : (total + delta);
}

void score_reset(ScoringState *state) {
    uint8_t base = effective_base(state);
    state->base_multiplier = base;
    if (!state->max_multiplier || state->max_multiplier < base) {
        state->max_multiplier = (uint8_t)(base + 4U);
    }
    state->multiplier = base;
    state->chain_kills = 0;
    state->chain_active = false;
    state->last_kill_ms = 0;
    state->last_bonus = 0;
}

void score_set_max(ScoringState *state, uint8_t max_multiplier) {
    uint8_t base = effective_base(state);
    uint8_t next = max_multiplier ? max_multiplier : (uint8_t)(base + 4U);
    state->max_multiplier = next < base ? base : next;
    if (state->multiplier > state->max_multiplier) {
        state->multiplier = state->max_multiplier;
    }
}

void score_set_base(ScoringState *state, uint8_t base_multiplier) {
    uint8_t base = base_multiplier ? base_multiplier : 1;
    if (base > SCORE_MAX_BASE_MULTIPLIER) {
        base = SCORE_MAX_BASE_MULTIPLIER;
    }
    state->base_multiplier = base;
    state->max_multiplier = (uint8_t)(base + 4U);
    if (state->multiplier < base) {
        state->multiplier = base;
    } else if (state->multiplier > state->max_multiplier) {
        state->multiplier = state->max_multiplier;
    }
}

static unsigned long effective_window(unsigned long window_ms) {
    return window_ms ? window_ms : SCORE_CHAIN_WINDOW_MS;
}

void score_update_window(ScoringState *state,
                         unsigned long game_ms,
                         unsigned long window_ms) {
    unsigned long span = effective_window(window_ms);
    if (state->chain_active && game_ms - state->last_kill_ms >= span) {
        score_reset(state);
    }
}

void score_update(ScoringState *state, unsigned long game_ms) {
    score_update_window(state, game_ms, SCORE_CHAIN_WINDOW_MS);
}

uint32_t score_award_window(ScoringState *state,
                            uint32_t base_points,
                            unsigned long game_ms,
                            bool allow_cap_bonus,
                            unsigned long window_ms) {
    score_update_window(state, game_ms, window_ms);
    state->last_bonus = 0;

    if (!base_points) {
        return 0;
    }

    uint8_t base = effective_base(state);
    if (state->multiplier < base) {
        state->multiplier = base;
    }
    uint8_t cap = effective_max(state);
    bool was_at_cap = state->multiplier >= cap;
    uint64_t raw = (uint64_t)base_points * (uint64_t)state->multiplier;
    uint32_t awarded = raw > UINT32_MAX ? UINT32_MAX : (uint32_t)raw;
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

    return score_add_clamped(awarded, bonus);
}

uint32_t score_award_ex(ScoringState *state,
                        uint32_t base_points,
                        unsigned long game_ms,
                        bool allow_cap_bonus) {
    return score_award_window(state,
                              base_points,
                              game_ms,
                              allow_cap_bonus,
                              SCORE_CHAIN_WINDOW_MS);
}

uint32_t
score_award(ScoringState *state, uint32_t base_points, unsigned long game_ms) {
    return score_award_ex(state, base_points, game_ms, true);
}

unsigned long score_chain_left_window(const ScoringState *state,
                                      unsigned long game_ms,
                                      unsigned long window_ms) {
    unsigned long span = effective_window(window_ms);
    if (!state->chain_active || game_ms - state->last_kill_ms >= span) {
        return 0;
    }

    return span - (game_ms - state->last_kill_ms);
}

unsigned long score_chain_left(const ScoringState *state,
                               unsigned long game_ms) {
    return score_chain_left_window(state, game_ms, SCORE_CHAIN_WINDOW_MS);
}
