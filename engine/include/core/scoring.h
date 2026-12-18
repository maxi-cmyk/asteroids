#ifndef ASTEROIDS_CORE_SCORING_H
#define ASTEROIDS_CORE_SCORING_H

#include <stdbool.h>
#include <stdint.h>

#define SCORE_CHAIN_WINDOW_MS 3000UL
#define SCORE_DEFAULT_MAX_MULTIPLIER 5
#define SCORE_MAX_BASE_MULTIPLIER 99

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    uint8_t multiplier;
    uint8_t max_multiplier;
    uint8_t chain_kills;
    bool chain_active;
    unsigned long last_kill_ms;
    uint32_t last_bonus;
    uint8_t base_multiplier;
} ScoringState;

void score_reset(ScoringState *state);
void score_set_max(ScoringState *state, uint8_t max_multiplier);
void score_set_base(ScoringState *state, uint8_t base_multiplier);
uint32_t score_add_clamped(uint32_t total, uint32_t delta);
void score_update(ScoringState *state, unsigned long game_ms);
void score_update_window(ScoringState *state,
                         unsigned long game_ms,
                         unsigned long window_ms);
uint32_t score_award_ex(ScoringState *state,
                        uint32_t base_points,
                        unsigned long game_ms,
                        bool allow_cap_bonus);
uint32_t score_award_window(ScoringState *state,
                            uint32_t base_points,
                            unsigned long game_ms,
                            bool allow_cap_bonus,
                            unsigned long window_ms);
uint32_t
score_award(ScoringState *state, uint32_t base_points, unsigned long game_ms);
unsigned long score_chain_left(const ScoringState *state,
                               unsigned long game_ms);
unsigned long score_chain_left_window(const ScoringState *state,
                                      unsigned long game_ms,
                                      unsigned long window_ms);

#ifdef __cplusplus
}
#endif
#endif
