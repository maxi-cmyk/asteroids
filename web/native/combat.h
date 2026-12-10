#pragma once

// Web combat remains separate from the fixed-facing OLED game.
static const unsigned long LASER_WINDUP_MS = 700;
static const unsigned long LASER_COOLDOWN_MS = 5000;
static const unsigned long LASER_BEAM_MS = 400;
static const unsigned long BONUS_CUE_MS = 900;
static const float PRECISION_SPEED_SCALE = 0.5f;
static const float AIM_DEADZONE = 0.25f;

#include "ship/state.h"

struct CombatInput {
    float aim_x;
    float aim_y;
    bool laser;
    bool precision;
    bool shield;
};
struct CombatState {
    uint32_t primary_presses = 0;
    uint32_t primary_volleys = 0;
    uint32_t primary_pool_blocked = 0;
    uint32_t primary_rate_blocked = 0;
    uint32_t primary_laser_blocked = 0;
    // One input event per 20ms tick: 64 slots cover a full active second.
    unsigned long press_times[64] = {};
    unsigned press_cursor = 0;
    unsigned cps = 0, peak_cps = 0;
    unsigned spawned = 0, hits = 0, laser_shots = 0, laser_kills = 0;
    unsigned chain = 0, longest_chain = 0, highest_wave = 1;
    unsigned long last_scoring_kill = 0;
    // At most four events can be waiting for the 80ms gap at 50Hz.
    unsigned long pending_shots[8] = {};
    float aim_x = 1;
    float aim_y = 0;
    bool laser_was_held = false;
    bool charging = false;
    bool shield_stored = false;
    unsigned long charge_started_ms = 0;
    unsigned long cooldown_left_ms = 0;
    unsigned long beam_left_ms = 0;
    float beam_x = 0;
    float beam_y = 0;
    float beam_direction_x = 1;
    float beam_direction_y = 0;
    unsigned long bonus_ms = 0;
    uint32_t bonus_points = 0;
    uint8_t bonus_kind = 0;
    float bonus_x = 0;
    float bonus_y = 0;
    uint32_t bonus_seq = 0;
};
static CombatInput combat_input = {};
static CombatState combat = {};
static bool loadout_primary(bool repeat);
static void loadout_activate_beam();
static void loadout_move(const InputState& input);
static bool loadout_secondary(bool pressed);
static void loadout_cancel(unsigned owner);
static unsigned long upgrade_scale_cooldown(unsigned owner, unsigned long base_ms);
static unsigned long upgrade_scale_windup(unsigned owner, unsigned long base_ms);
static uint8_t upgrade_scale_damage(unsigned owner, uint8_t base_damage);
static unsigned long upgrade_scale_fire_interval(unsigned owner, unsigned long base_ms);
static float upgrade_scale_shot_speed(unsigned owner, float base_speed);
static uint8_t upgrade_extra_pierce(unsigned owner);
static float upgrade_engine_scale(unsigned owner);
static unsigned long upgrade_chain_window(unsigned owner, unsigned long base_ms);
static unsigned long upgrade_pickup_duration(unsigned owner, unsigned long base_ms);
static float upgrade_pickup_radius_scale(unsigned owner);
static void upgrade_on_primary_fired(unsigned owner, bool repeat);
static void upgrade_on_boss_defeated(unsigned owner, bool mini, float bx, float by);
static bool upgrade_boss_shot_hit(struct BossShot& s);
static void upgrade_boss_hazard_step(const struct BossHazard& h);
static void upgrade_boss_body_contact(const float *body, unsigned n);

static bool practice_mode = false;
#include "level.h"
// Practice pickups the player has switched on: held at full time until switched
// off.
static bool practice_hold_multishot = false;
static bool practice_hold_double_fire = false;
static unsigned long practice_empty_since = 0;
static unsigned practice_goals = 0;
// The practice range (nextSteps.md H3). Rocks: targets (three still dummies),
// waves (real waves from practice_wave, advancing unless held), stream
// (practice_wave's rocks without end), or none. Speed scales rocks as they
// enter; drops turns the random pickups on.
enum PracticeRocks : uint8_t {
    PRACTICE_TARGETS,
    PRACTICE_WAVES,
    PRACTICE_STREAM,
    PRACTICE_NONE,
    PRACTICE_ROCK_SINGLE,
};
static uint8_t practice_rocks = PRACTICE_TARGETS;
static uint16_t practice_wave = 1;
static uint16_t practice_speed_pct = 100;
static bool practice_refill = true;
static bool practice_drops = true;
static bool practice_hold_wave = false;
static unsigned practice_hits = 0; // hits that would have cost a life
static unsigned long practice_last_hit_ms = 0;
static bool practice_scaled[ASTEROID_MAX] = {};

static void rocks_clear_meta();
static void rocks_update_practice_single();
static void rocks_update_world();
static bool rocks_has_special();
static bool rocks_hit_ship(const Ship& hull);
static void rocks_check_bullets_solo(void (*on_hit)(uint32_t),
                                     void (*on_drop)(float, float));
static bool rock_is_shootable(int idx);
static uint32_t rock_points_at(int idx);
static bool rock_apply_hit(int idx, uint8_t damage, bool is_laser, bool allow_split);
static void rock_card_tick(bool fire_pressed);
static void rock_sync_scoring_base();

static void practice_targets() {
    memset(rocks, 0, sizeof(rocks));
    rocks_clear_meta();
    for (int i = 0; i < 3; i++) {
        spawn_asteroid(340 + i * 35, 65 + i * 70, AsteroidSize(i), 0, 0);
    }
    practice_empty_since = 0;
}

// Starts practice_wave afresh: its rocks begin after the usual entrance
// warning.
static void practice_begin_wave() {
    memset(rocks, 0, sizeof(rocks));
    rocks_clear_meta();
    memset(practice_scaled, 0, sizeof(practice_scaled));
    wave_number = practice_wave;
    prepare_wave(game_ms);
    rock_sync_scoring_base();
    practice_empty_since = 0;
}
static void practice_apply_rocks() {
    if (practice_rocks == PRACTICE_TARGETS) {
        pending_asteroids = 0;
        practice_targets();
    } else if (practice_rocks == PRACTICE_NONE) {
        memset(rocks, 0, sizeof(rocks));
        rocks_clear_meta();
        pending_asteroids = 0;
    } else if (practice_rocks == PRACTICE_ROCK_SINGLE) {
        memset(rocks, 0, sizeof(rocks));
        rocks_clear_meta();
        pending_asteroids = 0;
        next_spawn_ms = game_ms + 300;
    } else {
        practice_begin_wave();
    }
}
// Rocks entering from the right edge take the practice speed once; fragments
// inherit their parent's (already scaled) speed, so they are left alone.
static void practice_scale_entering() {
    for (int i = 0; i < ASTEROID_MAX; i++) {
        Asteroid& rock = rocks[i];
        if (!rock.active) {
            practice_scaled[i] = false;
            continue;
        }
        if (practice_scaled[i]) {
            continue;
        }
        practice_scaled[i] = true;
        if (rock.position_x > SCREEN_W && practice_speed_pct != 100) {
            rock.velocity_x *= practice_speed_pct / 100.0f;
            rock.velocity_y *= practice_speed_pct / 100.0f;
        }
    }
}
static void practice_update_rocks() {
    switch (practice_rocks) {
    case PRACTICE_TARGETS:
        if (!asteroid_active_count() && practice_refill) {
            if (!practice_empty_since) {
                practice_empty_since = game_ms;
            }
            if (game_ms - practice_empty_since >= 1500) {
                practice_targets();
            }
        }
        break;
    case PRACTICE_WAVES: {
        uint16_t before = wave_number;
        rocks_update_world();
        if (wave_number != before && practice_hold_wave) {
            wave_number = practice_wave;
            prepare_wave(game_ms);
        }
        practice_wave = wave_number;
        break;
    }
    case PRACTICE_STREAM:
        wave_number = practice_wave;
        if (!pending_asteroids) {
            prepare_wave(game_ms);
            next_spawn_ms
                    = game_ms; // no gap: the next rock still gets its warning
        }
        rocks_update_world();
        break;
    case PRACTICE_ROCK_SINGLE:
        rocks_update_practice_single();
        break;
    default:
        break;
    }
    practice_scale_entering();
}
// Pickups drop from destroyed rocks only when drops are on (always outside
// practice).
static void combat_drop(float position_x, float position_y) {
    if (!practice_mode || practice_drops) {
        powerups_drop(position_x, position_y);
    }
}

static void combat_reset() {
    combat = {};
    // A held trigger in a menu must be released before charging in play.
    combat.laser_was_held = combat_input.laser;
}

static void combat_update_aim() {
    float length = sqrtf(combat_input.aim_x * combat_input.aim_x
                         + combat_input.aim_y * combat_input.aim_y);
    if (length > AIM_DEADZONE) {
        combat.aim_x = combat_input.aim_x / length;
        combat.aim_y = combat_input.aim_y / length;
    }
    // The hull sprite turns with the aim, so its contact shape does too.
    ship.facing_x = combat.aim_x;
    ship.facing_y = combat.aim_y;
}

static void combat_move_ship(const InputState& input) {
    if (loadouts[loadout_owner].enabled) {
        loadout_move(input);
        return;
    }
    float length = max(1.0f,
                       sqrtf(input.joystick_x * input.joystick_x
                             + input.joystick_y * input.joystick_y));
    float scale = combat_input.precision ? PRECISION_SPEED_SCALE : 1.0f;
    ship_update(ship,
                input.joystick_x / length * scale,
                input.joystick_y / length * scale);
}

static void combat_collect_and_arm_shield() {
    bool active_before = ship.effects.shield;
    unsigned long multi_before = ship.effects.multishot_left_ms;
    unsigned long df_before = ship.effects.double_fire_left_ms;
    // S9 Magnet: expand pickup collection radius in Endless without touching OLED powerup.cpp.
    float mag = upgrade_pickup_radius_scale(0);
    if (mag > 1.0f && pickup.active && ship.alive) {
        float dx = pickup.position_x - ship.position_x;
        float dy = pickup.position_y - ship.position_y;
        float r = (PICKUP_RADIUS + SHIP_RADIUS) * mag;
        if (dx * dx + dy * dy <= r * r) {
            collect_pickup(ship);
        }
    }
    powerups_update(ship);
    if (ship.effects.multishot_left_ms > multi_before) {
        ship.effects.multishot_left_ms = upgrade_pickup_duration(0, MULTISHOT_DURATION_MS);
    }
    if (ship.effects.double_fire_left_ms > df_before) {
        ship.effects.double_fire_left_ms = upgrade_pickup_duration(0, 6000UL);
    }
    if (practice_mode) {
        if (practice_hold_multishot) {
            ship.effects.multishot_left_ms = upgrade_pickup_duration(0, MULTISHOT_DURATION_MS);
        }
        if (practice_hold_double_fire) {
            ship.effects.double_fire_left_ms = upgrade_pickup_duration(0, 6000UL);
        }
    }
    if (!active_before && ship.effects.shield) {
        combat.shield_stored = true;
        ship.effects.shield = false;
    }
    if (combat_input.shield && combat.shield_stored) {
        if (practice_mode) {
            practice_goals |= 16;
        }
        ship.effects.shield = true;
        combat.shield_stored = false;
    }
}

static bool combat_fire_volley() {
    bool free_before[BULLET_MAX] = {};
    for (int i = 0; i < BULLET_MAX; i++) {
        free_before[i] = !bullets[i].active;
    }
    bool fired
            = bullets_fire(ship.position_x + combat.aim_x * SHIP_BULLET_OFFSET,
                           ship.position_y + combat.aim_y * SHIP_BULLET_OFFSET,
                           ship.effects.multishot_left_ms > 0);
    for (int i = 0; i < BULLET_MAX; i++) {
        if (free_before[i] && bullets[i].active) {
            combat.spawned++;
            float old_x = bullets[i].velocity_x;
            float old_y = bullets[i].velocity_y;
            bullets[i].velocity_x = old_x * combat.aim_x - old_y * combat.aim_y;
            bullets[i].velocity_y = old_x * combat.aim_y + old_y * combat.aim_x;
        }
    }
    return fired;
}

static void combat_award_ex(uint32_t points,
                            bool allow_cap_bonus,
                            uint8_t bonus_kind,
                            float bx,
                            float by,
                            bool count_kill = true) {
    if (points) {
        if (!combat.chain
            || game_ms - combat.last_scoring_kill
                       >= upgrade_chain_window(0, SCORE_CHAIN_WINDOW_MS)) {
            combat.chain = 0;
        }
        combat.chain++;
        combat.longest_chain = max(combat.longest_chain, combat.chain);
        combat.last_scoring_kill = game_ms;
    }
    if (allow_cap_bonus) {
        if (count_kill && points) {
            run_destroyed++;
        }
        uint32_t awarded = scoring_award(points, game_ms);
        run_best_multiplier = max(run_best_multiplier, scoring_multiplier());
        score = scoring_add(score, awarded);
    } else {
        if (count_kill && points) {
            run_destroyed++;
        }
        uint32_t awarded = scoring_award_no_bonus(points, game_ms);
        run_best_multiplier = max(run_best_multiplier, scoring_multiplier());
        score = scoring_add(score, awarded);
    }
    if (allow_cap_bonus && scoring_last_bonus() > 0) {
        combat.bonus_points = scoring_last_bonus();
        combat.bonus_kind = bonus_kind;
        combat.bonus_ms = BONUS_CUE_MS;
        combat.bonus_x = bx >= 0 ? bx : ship.position_x;
        combat.bonus_y = by >= 0 ? by : ship.position_y;
        combat.bonus_seq++;
    }
}

static void combat_award(uint32_t points) {
    combat_award_ex(points, true, 1, -1.0f, -1.0f, true);
}

static void combat_award_boss(uint32_t points) {
    combat_award_ex(points, false, 0, -1.0f, -1.0f, false);
}

static void combat_primary_hit(uint32_t points) {
    // Shared collision code calls this once per consumed projectile.
    combat.hits++;
    combat_award(points);
}

static void combat_update_cps(bool pressed) {
    if (pressed) {
        combat.press_times[combat.press_cursor++ % 64] = game_ms;
    }
    combat.cps = 0;
    for (unsigned long time : combat.press_times) {
        if (time && game_ms - time < 1000) {
            combat.cps++;
        }
    }
    combat.peak_cps = max(combat.peak_cps, combat.cps);
}

static bool combat_primary_event(bool repeat = false) {
    if (loadouts[loadout_owner].enabled) {
        return loadout_primary(repeat);
    }
    if (combat_fire_volley()) {
        combat.primary_volleys++;
        if (practice_mode) {
            practice_goals |= 4;
        }
        weapon_shot_succeeded(ship.weapon, game_ms);
        sound_play(SFX_SHOOT);
        upgrade_on_primary_fired(loadout_owner, repeat);
        return true;
    } else {
        // A full pool drops this event; it is never retried later.
        combat.primary_pool_blocked++;
    }
    return false;
}

static bool combat_beam_hits(const Asteroid& rock) {
    float x = rock.position_x - combat.beam_x;
    float y = rock.position_y - combat.beam_y;
    float along = x * combat.beam_direction_x + y * combat.beam_direction_y;
    float across = x * combat.beam_direction_y - y * combat.beam_direction_x;
    float radius = rock.radius + 2.0f;
    bool intersects = along >= 0 ? across * across <= radius * radius
                                 : x * x + y * y <= radius * radius;
    // Any visible part counts: a rock still entering from the right edge can be
    // lasered.
    float r = rock.radius;
    return intersects && rock.position_x + r >= 0
           && rock.position_x - r < SCREEN_W && rock.position_y + r >= 0
           && rock.position_y - r < SCREEN_H;
}

static void combat_destroy_laser_targets() {
    // Damage each original target once, without producing normal fragments.
    // Ghost phase rocks are intangible; iron rocks break in one laser hit;
    // cluster rocks still burst into shards.
    bool targets[ASTEROID_MAX] = {};
    for (int i = 0; i < ASTEROID_MAX; i++) {
        targets[i] = rock_is_shootable(i) && combat_beam_hits(rocks[i]);
    }
    for (int i = 0; i < ASTEROID_MAX; i++) {
        if (!targets[i]) {
            continue;
        }
        float px = rocks[i].position_x, py = rocks[i].position_y;
        uint32_t pts = rock_points_at(i);
        if (rock_apply_hit(i, 99, true, false)) {
            combat.laser_kills++;
            combat_award_ex(pts, true, 1, px, py, true);
            combat_drop(px, py);
        }
    }
}

static void combat_prepare_beam() {
    combat.laser_shots++;
    combat.charging = false;
    combat.cooldown_left_ms = upgrade_scale_cooldown(loadout_owner, LASER_COOLDOWN_MS);
    combat.beam_left_ms = LASER_BEAM_MS;
    combat.beam_x = ship.position_x + combat.aim_x * SHIP_BULLET_OFFSET;
    combat.beam_y = ship.position_y + combat.aim_y * SHIP_BULLET_OFFSET;
    combat.beam_direction_x = combat.aim_x;
    combat.beam_direction_y = combat.aim_y;
}
static void combat_fire_laser() {
    if (loadouts[loadout_owner].enabled) {
        loadout_activate_beam();
    } else {
        combat_prepare_beam();
    }
    combat_destroy_laser_targets();
    if (practice_mode) {
        practice_goals |= 8;
    }
    sound_play(SFX_ASTEROID_LARGE);
    display_shake(2);
}

static bool combat_update_laser(bool pressed) {
    if (loadouts[loadout_owner].enabled
        && loadouts[loadout_owner].secondary != 0) {
        return loadout_secondary(pressed);
    }
    combat.cooldown_left_ms
            -= min(combat.cooldown_left_ms, (unsigned long)FRAME_TIME_MS);
    combat.beam_left_ms
            -= min(combat.beam_left_ms, (unsigned long)FRAME_TIME_MS);
    if (pressed && !combat.cooldown_left_ms) {
        combat.charging = true;
        combat.charge_started_ms = game_ms;
    }
    if (!combat.charging) {
        return false;
    }
    if (!combat_input.laser) {
        combat.charging = false;
        return false;
    }
    if (game_ms - combat.charge_started_ms >= upgrade_scale_windup(loadout_owner, LASER_WINDUP_MS)) {
        combat_fire_laser();
        return true;
    }
    return false;
}

#include "boss.h"
#include "rocks.h"
#include "ship/system.h"
#include "upgrades.h"

static void combat_ship_hit() {
    if (ship.invincible_left) {
        return;
    }
    // A hit that a shield absorbs still counts as taken (practice has no
    // level).
    level_hit(0, false);
    if (ship.effects.shield) {
        ship.effects.shield = false;
        ship.invincible_left = SHIELD_PROTECTION_MS;
        return;
    }
    if (practice_mode) {
        // One touch (a rock overlapping for several ticks) counts once.
        if (!practice_hits || game_ms - practice_last_hit_ms >= 500) {
            practice_hits++;
        }
        practice_last_hit_ms = game_ms;
        return;
    }
    if (level_run.active) {
        level_run.lives_lost[0]++;
    }
    ship_die(ship);
    loadout_cancel(0);
    // Dying never resets a boss, but its attacks are cleared so the return is
    // fair.
    if (boss.active) {
        bs_clear_threats();
    }
    memset(combat.pending_shots, 0, sizeof(combat.pending_shots));
    combat.chain = 0;
    combat.charging = false;
    combat.beam_left_ms = 0;
    combat.bonus_ms = 0;
    combat.shield_stored = false;
    powerups_init();
    upgrade_on_pilot_death(0, &score_state);
    particles_spawn(ship.position_x, ship.position_y);
    sound_play(SFX_DEATH);
    display_shake(DEATH_SHAKE_FRAMES);
    set_state(STATE_DEATH_ANIM);
}

static void combat_collisions() {
    upgrade_wingmen_hit_rocks(0);
    if (rocks_hit_ship(ship)) {
        combat_ship_hit();
    }
}
static void combat_update_playing(bool laser_pressed) {
    const InputState& input = input_get();
    if (input.pause_triggered) {
        sound_stop();
        set_state(STATE_PAUSED);
        return;
    }
    game_ms += FRAME_TIME_MS;
    scoring_update(game_ms);
    combat.bonus_ms -= min(combat.bonus_ms, (unsigned long)FRAME_TIME_MS);
    combat_update_aim();
    combat_move_ship(input);
    upgrade_update_wingmen(0, ship, combat.aim_x, combat.aim_y);
    combat_collect_and_arm_shield();
    upgrade_update_drops();
    if (boss.practice) {
        // Boss practice: no rocks, no lost lives; the fight is the whole room.
    } else if (practice_mode) {
        if (fabsf(input.joystick_x) + fabsf(input.joystick_y) > 0.1f) {
            practice_goals |= 1;
        }
        if (fabsf(combat_input.aim_x) + fabsf(combat_input.aim_y) > 0.25f) {
            practice_goals |= 2;
        }
        if (!ship.effects.shield) {
            combat.shield_stored = true;
        }
        practice_update_rocks();
    } else {
        rock_card_tick(input.fire_pressed);
        if (!boss_controls_wave()) {
            rocks_update_world();
        } else if (boss.mini && boss.active) {
            // Mini-boss shares the wave with prestige rocks too!
            if (prestige_for_wave(wave_number) >= 1) {
                rocks_update_prestige_wave();
            }
        }
    }
    bool laser_fired = combat_update_laser(laser_pressed);
    combat_update_cps(input.fire_pressed);
    combat.highest_wave = max(combat.highest_wave, unsigned(wave_number));
    for (unsigned long& due : combat.pending_shots) {
        if (due && game_ms >= due) {
            due = 0;
            if (!(combat.charging
                  && (!loadouts[0].enabled || loadouts[0].secondary == 0))
                && !laser_fired) {
                combat_primary_event(true);
            } else {
                combat.primary_laser_blocked++;
            }
        }
    }
    if (input.fire_pressed) {
        combat.primary_presses++;
        if ((combat.charging
             && (!loadouts[0].enabled || loadouts[0].secondary == 0))
            || laser_fired) {
            combat.primary_laser_blocked++;
        } else {
            bool accepted = combat_primary_event();
            if ((!loadouts[loadout_owner].enabled || accepted)
                && ship.effects.double_fire_left_ms) {
                for (unsigned long& due : combat.pending_shots) {
                    if (!due) {
                        due = game_ms + 80;
                        break;
                    }
                }
            }
        }
    }
    bullets_update();
    if (rocks_has_special()) {
        rocks_check_bullets_solo(combat_primary_hit, combat_drop);
    } else {
        bullets_check_asteroids(combat_primary_hit, combat_drop);
    }
    for (Bullet& bullet : bullets) {
        if (bullet.active && bullet.position_x < 0) {
            bullet.active = false;
        }
    }
    particles_update();
    combat_collisions();
    if (state == STATE_PLAYING && (!practice_mode || boss.practice)) {
        boss_update(laser_fired);
    }
    loadout_world_step(0, ship, combat);
    upgrade_check_region_clear();
    level_tick();
}

static void combat_game_update() {
    bool laser_pressed = combat_input.laser && !combat.laser_was_held;
    combat.laser_was_held = combat_input.laser;
    if (state == STATE_PLAYING) {
        combat_update_playing(laser_pressed);
        display_shake_update();
        display_flip();
    } else {
        GameState previous = state;
        game_update();
        // A lost level never reaches the leaderboard: it goes straight to game
        // over.
        if (level_run.active && state == STATE_INITIALS) {
            saved_rank = -1;
            set_state(STATE_GAME_OVER);
        }
        if (state == STATE_COUNTDOWN && previous != STATE_COUNTDOWN) {
            combat_reset();
            boss = {};
            upgrade_reset();
        }
        if (state == STATE_PAUSED && !combat_input.laser) {
            combat.charging = false;
        }
    }
}
