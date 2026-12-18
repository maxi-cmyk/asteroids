#ifndef ASTEROIDS_CORE_SENTINEL_LITE_H
#define ASTEROIDS_CORE_SENTINEL_LITE_H

#include <stdbool.h>
#include <stdint.h>

#define SENTINEL_SCREEN_W 128
#define SENTINEL_SCREEN_H 64
#define SENTINEL_HUD_H 10
#define SENTINEL_HOME_X 108.0f
#define SENTINEL_HOME_Y 37.0f
#define SENTINEL_START_X 140.0f
#define SENTINEL_RADIUS 8.0f
#define SENTINEL_RAIL_MIN_Y 22.0f
#define SENTINEL_RAIL_MAX_Y 52.0f
#define SENTINEL_MAX_HP 18
#define SENTINEL_ALERT_HP 9
#define SENTINEL_WINDOW_HIT_CAP 3
#define SENTINEL_KILL_SCORE 500U
#define SENTINEL_ENTER_MS 1400UL
#define SENTINEL_OPEN_MS 2200UL
#define SENTINEL_ALERT_OPEN_MS 1700UL
#define SENTINEL_LANCE_WARN_MS 900UL
#define SENTINEL_LANCE_ACTIVE_MS 400UL
#define SENTINEL_LANCE_HALF_H 3.0f
#define SENTINEL_PRE_LANCE_MS 600UL
#define SENTINEL_RECOVER_MS 1500UL
#define SENTINEL_ALERT_RECOVER_MS 1200UL
#define SENTINEL_FAN_WARN_MS 750UL
#define SENTINEL_FAN_POST_MS 1500UL
#define SENTINEL_SHOT_MAX 6
#define SENTINEL_SHOT_RADIUS 1.5f
#define SENTINEL_HIT_FLASH_MS 80UL

#ifdef __cplusplus
extern "C" {
#endif

typedef enum {
    SENT_PHASE_IDLE = 0,
    SENT_PHASE_ENTERING,
    SENT_PHASE_OPEN,
    SENT_PHASE_LANCE_WARN,
    SENT_PHASE_LANCE_FIRE,
    SENT_PHASE_RECOVER,
    SENT_PHASE_FAN_WARN,
    SENT_PHASE_FAN_POST
} SentinelPhase;

typedef struct {
    float x;
    float y;
    float vx;
    float vy;
    bool active;
} SentinelShot;

typedef struct {
    bool active;
    bool alert;
    bool plate_open;
    uint8_t hp;
    uint8_t max_hp;
    uint8_t window_hits;
    uint8_t next_attack;
    SentinelPhase phase;
    float x;
    float y;
    unsigned long phase_ms;
    unsigned long hit_flash_left_ms;
    SentinelShot shots[SENTINEL_SHOT_MAX];
    bool event_lance_warn;
} SentinelLite;

void sentinel_lite_reset(SentinelLite *boss);
void sentinel_lite_spawn(SentinelLite *boss, unsigned long game_ms);
void sentinel_lite_update(SentinelLite *boss,
                          float ship_y,
                          unsigned long game_ms,
                          unsigned long dt_ms);
bool sentinel_lite_hit_segment(SentinelLite *boss,
                               float x0,
                               float y0,
                               float x1,
                               float y1,
                               unsigned long game_ms,
                               bool *damaged,
                               bool *killed);
bool sentinel_lite_hits_ship(const SentinelLite *boss,
                             float ship_x,
                             float ship_y,
                             float ship_r);
void sentinel_lite_on_player_death(SentinelLite *boss, unsigned long game_ms);

#ifdef __cplusplus
}
#endif
#endif
