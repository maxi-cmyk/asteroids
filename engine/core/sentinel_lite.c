#include "core/sentinel_lite.h"

static const float RAIL_SPEED_NORMAL = 0.35f;
static const float RAIL_SPEED_ALERT = 0.50f;
static const float FAN_SPEED_NORMAL = 1.70f;
static const float FAN_SPEED_ALERT = 2.00f;
// Precomputed cos(0.28 rad) and sin(0.28 rad) avoid <math.h> in freestanding C.
static const float FAN_COS = 0.961055f;
static const float FAN_SIN = 0.276356f;

static float clamp_f(float value, float low, float high) {
    if (value < low) {
        return low;
    }
    return value > high ? high : value;
}

static float abs_f(float value) {
    return value < 0.0f ? -value : value;
}

static void clear_shots(SentinelLite *boss) {
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        boss->shots[i].active = false;
        boss->shots[i].x = 0.0f;
        boss->shots[i].y = 0.0f;
        boss->shots[i].vx = 0.0f;
        boss->shots[i].vy = 0.0f;
    }
}

static void enter_phase(SentinelLite *boss,
                        SentinelPhase phase,
                        unsigned long game_ms,
                        bool plate_open) {
    boss->phase = phase;
    boss->phase_ms = game_ms;
    boss->plate_open = plate_open;
}

static void
spawn_shot(SentinelLite *boss, float x, float y, float vx, float vy) {
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        if (!boss->shots[i].active) {
            boss->shots[i].x = x;
            boss->shots[i].y = y;
            boss->shots[i].vx = vx;
            boss->shots[i].vy = vy;
            boss->shots[i].active = true;
            return;
        }
    }
}

static void fire_fan(SentinelLite *boss) {
    float speed = boss->alert ? FAN_SPEED_ALERT : FAN_SPEED_NORMAL;
    float muzzle_x = boss->x - SENTINEL_RADIUS - 1.0f;
    float muzzle_y = boss->y;
    spawn_shot(boss, muzzle_x, muzzle_y, -speed, 0.0f);
    spawn_shot(boss, muzzle_x, muzzle_y, -speed * FAN_COS, -speed * FAN_SIN);
    spawn_shot(boss, muzzle_x, muzzle_y, -speed * FAN_COS, speed * FAN_SIN);
}

static void update_rail(SentinelLite *boss, float ship_y, float step_scale) {
    float target = clamp_f(ship_y, SENTINEL_RAIL_MIN_Y, SENTINEL_RAIL_MAX_Y);
    float max_step
            = (boss->alert ? RAIL_SPEED_ALERT : RAIL_SPEED_NORMAL) * step_scale;
    float delta = target - boss->y;
    boss->y += clamp_f(delta, -max_step, max_step);
}

static void update_shots(SentinelLite *boss, float step_scale) {
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        SentinelShot *shot = &boss->shots[i];
        if (!shot->active) {
            continue;
        }
        shot->x += shot->vx * step_scale;
        shot->y += shot->vy * step_scale;
        if (shot->x < 0.0f || shot->x >= (float)SENTINEL_SCREEN_W
            || shot->y < (float)SENTINEL_HUD_H
            || shot->y >= (float)SENTINEL_SCREEN_H) {
            shot->active = false;
        }
    }
}

void sentinel_lite_reset(SentinelLite *boss) {
    if (!boss) {
        return;
    }
    *boss = (SentinelLite){0};
    boss->max_hp = SENTINEL_MAX_HP;
    boss->x = SENTINEL_START_X;
    boss->y = SENTINEL_HOME_Y;
}

void sentinel_lite_spawn(SentinelLite *boss, unsigned long game_ms) {
    if (!boss) {
        return;
    }
    sentinel_lite_reset(boss);
    boss->active = true;
    boss->hp = SENTINEL_MAX_HP;
    enter_phase(boss, SENT_PHASE_ENTERING, game_ms, false);
}

void sentinel_lite_update(SentinelLite *boss,
                          float ship_y,
                          unsigned long game_ms,
                          unsigned long dt_ms) {
    if (!boss || !boss->active) {
        return;
    }
    boss->event_lance_warn = false;
    boss->hit_flash_left_ms = boss->hit_flash_left_ms > dt_ms
                                      ? boss->hit_flash_left_ms - dt_ms
                                      : 0;

    float step_scale = (float)dt_ms / 20.0f;
    unsigned long elapsed = game_ms - boss->phase_ms;

    update_shots(boss, step_scale);

    switch (boss->phase) {
    case SENT_PHASE_ENTERING: {
        float u = (float)elapsed / (float)SENTINEL_ENTER_MS;
        if (u >= 1.0f) {
            boss->x = SENTINEL_HOME_X;
            boss->window_hits = 0;
            boss->next_attack = 0;
            enter_phase(boss, SENT_PHASE_OPEN, game_ms, true);
        } else {
            boss->x = SENTINEL_START_X
                      + (SENTINEL_HOME_X - SENTINEL_START_X) * u;
        }
        break;
    }
    case SENT_PHASE_OPEN: {
        update_rail(boss, ship_y, step_scale);
        unsigned long open_ms
                = boss->alert ? SENTINEL_ALERT_OPEN_MS : SENTINEL_OPEN_MS;
        if (elapsed >= open_ms) {
            boss->next_attack = 0;
            enter_phase(boss, SENT_PHASE_RECOVER, game_ms, false);
        }
        break;
    }
    case SENT_PHASE_RECOVER: {
        update_rail(boss, ship_y, step_scale);
        unsigned long recover_ms
                = boss->next_attack == 0
                          ? SENTINEL_PRE_LANCE_MS
                          : (boss->alert ? SENTINEL_ALERT_RECOVER_MS
                                         : SENTINEL_RECOVER_MS);
        if (elapsed >= recover_ms) {
            if (boss->next_attack == 0) {
                boss->event_lance_warn = true;
                enter_phase(boss, SENT_PHASE_LANCE_WARN, game_ms, false);
            } else {
                enter_phase(boss, SENT_PHASE_FAN_WARN, game_ms, false);
            }
        }
        break;
    }
    case SENT_PHASE_LANCE_WARN:
        if (elapsed >= SENTINEL_LANCE_WARN_MS) {
            enter_phase(boss, SENT_PHASE_LANCE_FIRE, game_ms, false);
        }
        break;
    case SENT_PHASE_LANCE_FIRE:
        if (elapsed >= SENTINEL_LANCE_ACTIVE_MS) {
            boss->next_attack = 1;
            enter_phase(boss, SENT_PHASE_RECOVER, game_ms, false);
        }
        break;
    case SENT_PHASE_FAN_WARN:
        update_rail(boss, ship_y, step_scale);
        if (elapsed >= SENTINEL_FAN_WARN_MS) {
            fire_fan(boss);
            enter_phase(boss, SENT_PHASE_FAN_POST, game_ms, false);
        }
        break;
    case SENT_PHASE_FAN_POST:
        update_rail(boss, ship_y, step_scale);
        if (elapsed >= SENTINEL_FAN_POST_MS) {
            boss->window_hits = 0;
            boss->next_attack = 0;
            enter_phase(boss, SENT_PHASE_OPEN, game_ms, true);
        }
        break;
    case SENT_PHASE_IDLE:
        break;
    }
}

static bool segment_hits_circle(
        float x0, float y0, float x1, float y1, float cx, float cy, float r) {
    float dx = x1 - x0;
    float dy = y1 - y0;
    float fx = x0 - cx;
    float fy = y0 - cy;
    float len2 = dx * dx + dy * dy;
    float t = 0.0f;
    if (len2 > 0.0f) {
        t = clamp_f(-(fx * dx + fy * dy) / len2, 0.0f, 1.0f);
    }
    float px = fx + t * dx;
    float py = fy + t * dy;
    return px * px + py * py <= r * r;
}

bool sentinel_lite_hit_segment(SentinelLite *boss,
                               float x0,
                               float y0,
                               float x1,
                               float y1,
                               unsigned long game_ms,
                               bool *damaged,
                               bool *killed) {
    if (damaged) {
        *damaged = false;
    }
    if (killed) {
        *killed = false;
    }
    if (!boss || !boss->active || boss->phase == SENT_PHASE_ENTERING) {
        return false;
    }
    if (!segment_hits_circle(
                x0, y0, x1, y1, boss->x, boss->y, SENTINEL_RADIUS)) {
        return false;
    }
    if (!boss->plate_open) {
        return true;
    }

    if (boss->hp > 0) {
        boss->hp--;
    }
    boss->hit_flash_left_ms = SENTINEL_HIT_FLASH_MS;
    if (damaged) {
        *damaged = true;
    }
    if (!boss->alert && boss->hp > 0 && boss->hp <= SENTINEL_ALERT_HP) {
        boss->alert = true;
    }
    if (boss->hp == 0) {
        boss->active = false;
        boss->plate_open = false;
        boss->phase = SENT_PHASE_IDLE;
        clear_shots(boss);
        if (killed) {
            *killed = true;
        }
        return true;
    }

    boss->window_hits++;
    if (boss->window_hits >= SENTINEL_WINDOW_HIT_CAP) {
        boss->next_attack = 0;
        enter_phase(boss, SENT_PHASE_RECOVER, game_ms, false);
    }
    return true;
}

bool sentinel_lite_hits_ship(const SentinelLite *boss,
                             float ship_x,
                             float ship_y,
                             float ship_r) {
    if (!boss || !boss->active || boss->phase == SENT_PHASE_ENTERING) {
        return false;
    }
    float body_r = SENTINEL_RADIUS + ship_r;
    float dx = ship_x - boss->x;
    float dy = ship_y - boss->y;
    if (dx * dx + dy * dy < body_r * body_r) {
        return true;
    }
    if (boss->phase == SENT_PHASE_LANCE_FIRE
        && ship_x - ship_r < boss->x - SENTINEL_RADIUS
        && abs_f(ship_y - boss->y) < SENTINEL_LANCE_HALF_H + ship_r) {
        return true;
    }
    float shot_r = SENTINEL_SHOT_RADIUS + ship_r;
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        const SentinelShot *shot = &boss->shots[i];
        if (!shot->active) {
            continue;
        }
        float sdx = ship_x - shot->x;
        float sdy = ship_y - shot->y;
        if (sdx * sdx + sdy * sdy < shot_r * shot_r) {
            return true;
        }
    }
    return false;
}

void sentinel_lite_on_player_death(SentinelLite *boss, unsigned long game_ms) {
    if (!boss || !boss->active) {
        return;
    }
    clear_shots(boss);
    if (boss->phase == SENT_PHASE_LANCE_WARN
        || boss->phase == SENT_PHASE_LANCE_FIRE
        || boss->phase == SENT_PHASE_FAN_WARN) {
        boss->next_attack = 0;
        enter_phase(boss, SENT_PHASE_RECOVER, game_ms, false);
    }
}
