#pragma once

#include <Arduino.h>

enum GameState {
    STATE_MENU,
    STATE_COUNTDOWN,
    STATE_PLAYING,
    STATE_PAUSED,
    STATE_DEATH_ANIM,
    STATE_INITIALS,
    STATE_GAME_OVER,
    STATE_DEMO,
    // Browser campaign only (web/native/level.h); the handheld never enters it.
    STATE_LEVEL_CLEAR,
    STATE_SETTINGS
};

void game_init();
void game_update();
GameState game_get_state();
