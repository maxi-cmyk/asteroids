#pragma once

#include <Arduino.h>

void scoring_reset();
void scoring_set_base(uint8_t base_multiplier);
uint8_t scoring_base();
uint8_t scoring_max();
uint32_t scoring_add(uint32_t total, uint32_t delta);
void scoring_update(unsigned long game_ms);
uint32_t scoring_award(uint32_t base_points, unsigned long game_ms);
uint32_t scoring_award_no_bonus(uint32_t base_points, unsigned long game_ms);
uint32_t scoring_last_bonus();
uint8_t scoring_multiplier();
unsigned long scoring_chain_left(unsigned long game_ms);
