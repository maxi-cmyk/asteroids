#include "game.h"
#include "config.h"
#include "input.h"
#include "ship.h"
#include "asteroid.h"
#include "bullet.h"
#include "display.h"
#include "sprite.h"
#include "sound.h"
#include "highscore.h"
#include "particle.h"
#include "scoring.h"
#include "demo.h"
#include "core/sentinel_lite.h"

static const uint32_t SCORE_MAX = 999999;
static const int COUNTDOWN_START = 3;
static const unsigned long COUNTDOWN_STEP_MS = 500;
static const unsigned long DEATH_ANIMATION_MS = 500;
static const unsigned long RETRY_GUARD_MS = 400;
static const int DEATH_SHAKE_FRAMES = 3;
static const int NORMAL_TEXT_SIZE = 1;
static const int TITLE_TEXT_SIZE = 2;
static const int COUNTDOWN_TEXT_SIZE = 3;

// Text positions are fixed for the 128x64 display.
static const int TITLE_X = 10;
static const int MENU_TITLE_Y = 5;
static const int MENU_BEST_X = 4;
static const int MENU_BEST_Y = 27;
static const int MENU_HINT_X = 4;
static const int MENU_MOVE_Y = 41;
static const int MENU_START_Y = 52;
static const int COUNTDOWN_X = 55;
static const int COUNTDOWN_Y = 22;
static const int PAUSE_BOX_X = 17;
static const int PAUSE_BOX_Y = 24;
static const int PAUSE_BOX_WIDTH = 95;
static const int PAUSE_BOX_HEIGHT = 30;
static const int PAUSE_TITLE_X = 28;
static const int PAUSE_TITLE_Y = 26;
static const int PAUSE_HINT_X = 19;
static const int PAUSE_HINT_Y = 45;
static const int GAME_OVER_TITLE_Y = 4;
static const int SUMMARY_RETRY_Y = 56;

static const unsigned long DEMO_IDLE_MS = 10000;
static bool demo_running = false;
static bool menu_input_ready = true;
static DemoController demo = {};
static GameState state = STATE_MENU;
static Ship ship = {};
static unsigned long state_entered_ms = 0;
static unsigned long game_ms = 0;
static uint32_t score = 0;
static uint32_t run_destroyed = 0;
static uint8_t run_best_multiplier = 1;
static uint32_t run_prior_best = 0;
static const float INITIALS_DEADZONE = 0.55f;
static const unsigned long INITIALS_REPEAT_MS = 250;
static char entered_initials[4] = "AAA";
static int selected_initial = 0;
static int saved_rank = -1;
static uint32_t final_score = 0;
static bool confirm_ready = false;
static bool save_failed = false;
static int navigation_direction = 0;
static unsigned long navigation_ms = 0;
static bool retry_ready = false;
static SentinelLite sentinel = {};
static uint16_t last_boss_wave = 0;
static bool fire_armed_in_play = false;
static bool settings_input_ready = false;
static int settings_nav_dir = 0;

static void set_state(GameState next_state) {
    state = next_state;
    state_entered_ms = millis();
}

static void begin_game() {
    demo_running = false;
    ship_init(ship);
    asteroids_init();
    bullets_init();
    particles_init();
    powerups_init();

    score = 0;
    run_destroyed = 0;
    run_best_multiplier = 1;
    run_prior_best = highscore_best();
    scoring_reset();
    sentinel_lite_reset(&sentinel);
    last_boss_wave = 0;
    fire_armed_in_play = false;
    game_ms = 0;
    saved_rank = -1;
    set_state(STATE_COUNTDOWN);
}

static void draw_sentinel(Adafruit_SSD1306& display) {
    if (!sentinel.active) {
        return;
    }
    if (sentinel.phase == SENT_PHASE_LANCE_WARN) {
        int ly = int(sentinel.y);
        int max_x = max(0, int(sentinel.x) - 10);
        int phase_off = (game_ms / 80 % 2) ? 4 : 0;
        for (int x = phase_off; x < max_x; x += 8) {
            display.drawFastHLine(x, ly, min(4, max_x - x), SSD1306_WHITE);
        }
        display.drawPixel(max_x, ly - 3, SSD1306_WHITE);
        display.drawPixel(max_x, ly + 3, SSD1306_WHITE);
    } else if (sentinel.phase == SENT_PHASE_LANCE_FIRE) {
        int ly = int(sentinel.y);
        int len = max(0, int(sentinel.x) - 9);
        display.fillRect(0, ly - 3, len, 7, SSD1306_WHITE);
    } else if (sentinel.phase == SENT_PHASE_FAN_WARN
               && (game_ms / 80 % 2) == 0) {
        int mx = int(sentinel.x) - 11;
        int my = int(sentinel.y);
        display.fillRect(mx, my - 2, 1, 5, SSD1306_WHITE);
        display.drawPixel(mx - 1, my, SSD1306_WHITE);
    }
    for (int i = 0; i < SENTINEL_SHOT_MAX; i++) {
        const SentinelShot& s = sentinel.shots[i];
        if (s.active) {
            display.fillRect(int(s.x) - 1, int(s.y), 3, 2, SSD1306_WHITE);
        }
    }
    if (!(sentinel.hit_flash_left_ms > 0 && (game_ms / 40 % 2) == 0)) {
        sprite_draw(display,
                    int(sentinel.x) + SENTINEL_SPRITE_LEFT,
                    int(sentinel.y) + SENTINEL_SPRITE_TOP,
                    sentinel.plate_open ? SENTINEL_OPEN_SPRITE
                                        : SENTINEL_CLOSED_SPRITE,
                    SSD1306_WHITE);
    }
}

static void draw_world() {
    Adafruit_SSD1306& display = display_get();
    asteroids_draw(display);
    draw_sentinel(display);
    bullets_draw(display);
    particles_draw(display);
    powerups_draw(display);
    ship_draw(ship, display, game_ms);

    // Draw the HUD last so effects never obscure the score.
    display.fillRect(0, 0, SCREEN_W, HUD_HEIGHT, SSD1306_BLACK);
    display_hud(ship.lives,
                score,
                scoring_multiplier(),
                scoring_chain_left(game_ms),
                asteroid_wave(),
                sentinel.active ? sentinel.hp : 0,
                sentinel.active ? sentinel.max_hp : 0);
}

static void draw_label(int position_x,
                       int position_y,
                       const char *text,
                       int text_size = NORMAL_TEXT_SIZE) {
    Adafruit_SSD1306& display = display_get();
    display.setTextSize(text_size);
    display.setCursor(position_x, position_y);
    display.print(text);
}

// A rule under the title with the ship flying along it, looping every 3.8 s.
static void draw_title_flight(Adafruit_SSD1306& display) {
    const int rule_y = 22;
    display.drawFastHLine(
            TITLE_X, rule_y, SCREEN_W - 2 * TITLE_X, SSD1306_WHITE);
    int ship_x = int(millis() / 25 % (SCREEN_W + 24)) - 12;
    display.fillRect(ship_x - 6, rule_y - 3, 15, 7, SSD1306_BLACK);
    sprite_draw(display,
                ship_x + SHIP_SPRITE_LEFT,
                rule_y + SHIP_SPRITE_TOP,
                SHIP_SPRITE,
                SSD1306_WHITE);
    int flame = 1 + int(millis() / 60 % 2);
    for (int i = 1; i <= flame; i++) {
        display.drawPixel(ship_x - SHIP_TAIL_OFFSET - i, rule_y, SSD1306_WHITE);
    }
}

static void update_menu(const InputState& input) {
    Adafruit_SSD1306& display = display_get();
    draw_label(TITLE_X, MENU_TITLE_Y, "ASTEROIDS", TITLE_TEXT_SIZE);
    draw_title_flight(display);
    display.setTextSize(NORMAL_TEXT_SIZE);
    display.setCursor(MENU_BEST_X, MENU_BEST_Y);
    const char *leader
            = highscore_count() ? highscore_entries()[0].initials : "---";
    display.printf("V3 %s %lu", leader, (unsigned long)highscore_best());

    draw_label(MENU_HINT_X, MENU_MOVE_Y, "Fire: start");
    draw_label(MENU_HINT_X, MENU_START_Y, "Click: settings");

    bool active = input.fire_held || input.fire_pressed || input.pause_triggered
                  || input.joystick_held || input.joystick_pressed
                  || fabsf(input.joystick_x) > 0.15f
                  || fabsf(input.joystick_y) > 0.15f;
    if (!active) {
        menu_input_ready = true;
    } else if (!input.fire_pressed || !menu_input_ready) {
        state_entered_ms = millis();
    }
    if (menu_input_ready && input.fire_pressed) {
        sound_play(SFX_MENU_SELECT);
        begin_game();
    } else if (menu_input_ready && input.joystick_pressed) {
        sound_play(SFX_MENU_SELECT);
        settings_input_ready = false;
        settings_nav_dir = 0;
        set_state(STATE_SETTINGS);
    } else if (!active && millis() - state_entered_ms >= DEMO_IDLE_MS) {
        begin_game();
        demo_reset(demo);
        demo_running = true;
        set_state(STATE_DEMO);
    }
}

static void update_settings(const InputState& input) {
    Adafruit_SSD1306& display = display_get();
    draw_label(16, 4, "SETTINGS", TITLE_TEXT_SIZE);
    display.drawFastHLine(16, 21, 96, SSD1306_WHITE);
    draw_label(18,
               28,
               settings_hold_to_fire() ? "Fire: < Hold  >" : "Fire: < Press >");
    draw_label(18, 44, "L/R: toggle");
    draw_label(16, 54, "Fire/Click: back");

    if (!input.fire_held && !input.joystick_held) {
        settings_input_ready = true;
    }
    int dir = 0;
    if (fabsf(input.joystick_x) >= INITIALS_DEADZONE) {
        dir = input.joystick_x > 0 ? 1 : -1;
    }
    if (dir != 0 && settings_nav_dir == 0) {
        settings_set_hold_to_fire(!settings_hold_to_fire());
        sound_play(SFX_MENU_SELECT);
    }
    settings_nav_dir = dir;
    if (settings_input_ready
        && (input.fire_pressed || input.joystick_pressed)) {
        sound_play(SFX_MENU_SELECT);
        menu_input_ready = false;
        set_state(STATE_MENU);
    }
}

static void update_countdown() {
    Adafruit_SSD1306& display = display_get();
    unsigned long elapsed_ms = millis() - state_entered_ms;
    int countdown_number
            = COUNTDOWN_START - int(elapsed_ms / COUNTDOWN_STEP_MS);

    if (countdown_number > 0) {
        display.setTextSize(COUNTDOWN_TEXT_SIZE);
        display.setCursor(COUNTDOWN_X, COUNTDOWN_Y);
        display.print(countdown_number);
    } else {
        set_state(STATE_PLAYING);
    }
}

static void award_asteroid_score(uint32_t base_points) {
    if (base_points) {
        run_destroyed++;
    }
    uint32_t awarded = scoring_award(base_points, game_ms);
    run_best_multiplier = max(run_best_multiplier, scoring_multiplier());
    score += min(awarded, SCORE_MAX - score);
}

static bool check_sentinel_bullet(float x0, float y0, float x1, float y1) {
    bool damaged = false;
    bool killed = false;
    bool was_alert = sentinel.alert;
    bool consumed = sentinel_lite_hit_segment(
            &sentinel, x0, y0, x1, y1, game_ms, &damaged, &killed);
    if (!consumed) {
        return false;
    }
    if (damaged) {
        particles_spawn(sentinel.x - 6, sentinel.y);
        sound_play(SFX_ASTEROID_SMALL);
    }
    if (!was_alert && sentinel.alert && !killed) {
        sound_play(SFX_BOSS_STING);
        display_shake(2);
    }
    if (killed) {
        uint32_t awarded = scoring_award_no_bonus(
                SENTINEL_KILL_SCORE, game_ms);
        run_best_multiplier = max(run_best_multiplier, scoring_multiplier());
        score += min(awarded, SCORE_MAX - score);
        particles_spawn(sentinel.x, sentinel.y);
        display_shake(3);
        sound_play(SFX_BOSS_STING);
    }
    return true;
}

static void update_playing(const InputState& input) {
    if (input.pause_triggered) {
        fire_armed_in_play = false;
        sound_stop();
        set_state(STATE_PAUSED);
        draw_world();
        return;
    }

    game_ms += FRAME_TIME_MS;
    scoring_update(game_ms);
    ship_update(ship, input.joystick_x, input.joystick_y);
    powerups_update(ship);
    if (!sentinel.active) {
        asteroids_update(game_ms);
        if (!demo_running && asteroid_wave() > last_boss_wave
            && asteroid_wave() % 5 == 0) {
            asteroids_clear_pending();
            last_boss_wave = asteroid_wave();
            sentinel_lite_spawn(&sentinel, game_ms);
            sound_play(SFX_BOSS_STING);
        }
    } else {
        sentinel_lite_update(
                &sentinel, ship.position_y, game_ms, FRAME_TIME_MS);
        if (sentinel.event_lance_warn) {
            sound_play(SFX_BOSS_TELL);
        }
    }

    if (!input.fire_held) {
        fire_armed_in_play = true;
    }
    bool want_fire = false;
    if (input.fire_pressed) {
        want_fire = true;
        fire_armed_in_play = true;
    } else if (!demo_running && settings_hold_to_fire() && input.fire_held
               && fire_armed_in_play
               && game_ms - ship.weapon.last_shot_ms >= HOLD_FIRE_INTERVAL_MS) {
        want_fire = true;
    }

    if (want_fire
        && bullets_fire(ship.position_x + SHIP_BULLET_OFFSET,
                        ship.position_y,
                        ship.effects.multishot_left_ms > 0)) {
        weapon_shot_succeeded(ship.weapon, game_ms);
        sound_play(SFX_SHOOT);
    }

    bullets_update();
    bullets_check_asteroids(award_asteroid_score, powerups_drop);
    if (sentinel.active) {
        bullets_check_custom(check_sentinel_bullet);
    }
    particles_update();

    bool collision = !ship.invincible_left
                     && (asteroid_hits_ship(ship)
                         || sentinel_lite_hits_ship(&sentinel,
                                                    ship.position_x,
                                                    ship.position_y,
                                                    SHIP_RADIUS));
    if (collision && ship.effects.shield) {
        ship.effects.shield = false;
        ship.invincible_left = SHIELD_PROTECTION_MS;
    } else if (collision) {
        ship_die(ship);
        powerups_init();
        scoring_reset();
        sentinel_lite_on_player_death(&sentinel, game_ms);
        particles_spawn(ship.position_x, ship.position_y);
        sound_play(SFX_DEATH);
        display_shake(DEATH_SHAKE_FRAMES);
        set_state(STATE_DEATH_ANIM);
    }

    draw_world();
}

static void update_paused(const InputState& input) {
    Adafruit_SSD1306& display = display_get();
    draw_world();
    display.fillRect(PAUSE_BOX_X,
                     PAUSE_BOX_Y,
                     PAUSE_BOX_WIDTH,
                     PAUSE_BOX_HEIGHT,
                     SSD1306_BLACK);
    draw_label(PAUSE_TITLE_X, PAUSE_TITLE_Y, "PAUSED", TITLE_TEXT_SIZE);
    draw_label(PAUSE_HINT_X, PAUSE_HINT_Y, "Double-click joy");

    if (input.pause_triggered) {
        fire_armed_in_play = false;
        set_state(STATE_PLAYING);
    }
}

static void update_death_animation() {
    particles_update();
    draw_world();

    if (millis() - state_entered_ms >= DEATH_ANIMATION_MS) {
        bullets_init();

        if (ship.lives) {
            float respawn_x = SHIP_X;
            float respawn_y = ship.position_y;
            asteroid_safe_respawn(respawn_x, respawn_y);
            ship_respawn(ship, respawn_x, respawn_y, game_ms);
            fire_armed_in_play = false;
            set_state(demo_running ? STATE_DEMO : STATE_PLAYING);
        } else if (demo_running) {
            demo_running = false;
            sound_stop();
            set_state(STATE_MENU);
        } else {
            final_score = score;
            saved_rank = -1;
            retry_ready = false;
            sound_stop();
            sound_play(SFX_GAMEOVER);
            if (highscore_qualifies(final_score)) {
                memcpy(entered_initials, "AAA", sizeof(entered_initials));
                selected_initial = 0;
                confirm_ready = false;
                save_failed = false;
                navigation_direction = 0;
                set_state(STATE_INITIALS);
            } else {
                set_state(STATE_GAME_OVER);
            }
        }
    }
}

static void navigate_initials(const InputState& input) {
    int direction = 0;
    if (fabsf(input.joystick_x) >= INITIALS_DEADZONE) {
        direction = input.joystick_x > 0 ? 1 : -1;
    } else if (fabsf(input.joystick_y) >= INITIALS_DEADZONE) {
        direction = input.joystick_y > 0 ? 2 : -2;
    }
    if (!direction) {
        navigation_direction = 0;
        return;
    }
    if (direction == navigation_direction
        && millis() - navigation_ms < INITIALS_REPEAT_MS) {
        return;
    }
    navigation_direction = direction;
    navigation_ms = millis();
    if (abs(direction) == 1) {
        selected_initial = constrain(selected_initial + direction, 0, 2);
    } else {
        int letter = entered_initials[selected_initial] - 'A';
        letter = (letter + (direction < 0 ? 1 : 25)) % 26;
        entered_initials[selected_initial] = 'A' + letter;
    }
}

static void update_initials(const InputState& input) {
    navigate_initials(input);
    draw_label(4, 2, "TOP FIVE! ENTER NAME");
    Adafruit_SSD1306& display = display_get();
    display.setCursor(4, 13);
    display.printf("SCORE %lu", (unsigned long)final_score);
    draw_label(46, 25, entered_initials, TITLE_TEXT_SIZE);
    display.drawFastHLine(46 + selected_initial * 12, 42, 10, SSD1306_WHITE);
    draw_label(4, 46, "U/D:letter L/R:slot");
    draw_label(
            4, 56, save_failed ? "Save failed. Fire?" : "Fire: save initials");
    if (!input.fire_held) {
        confirm_ready = true;
    }
    if (confirm_ready && input.fire_pressed) {
        confirm_ready = false;
        saved_rank = highscore_record(final_score, entered_initials);
        save_failed = saved_rank < 0;
        if (!save_failed) {
            retry_ready = false;
            set_state(STATE_GAME_OVER);
        }
    }
}

static void draw_leaderboard() {
    Adafruit_SSD1306& display = display_get();
    for (int i = 0; i < HIGHSCORE_CAPACITY; i++) {
        display.setCursor(4, 15 + i * 8);
        if (i < highscore_count()) {
            const HighScoreEntry& entry = highscore_entries()[i];
            display.printf("%c%d %s %6lu",
                           i == saved_rank ? '>' : ' ',
                           i + 1,
                           entry.initials,
                           (unsigned long)entry.score);
        } else {
            display.printf(" %d ---      -", i + 1);
        }
    }
}

static void update_game_over(const InputState& input) {
    Adafruit_SSD1306& display = display_get();
    draw_label(4, GAME_OVER_TITLE_Y, "GAME OVER");
    display.setCursor(64, GAME_OVER_TITLE_Y);
    display.printf("%6lu", (unsigned long)final_score);
    draw_leaderboard();
    draw_label(4, SUMMARY_RETRY_Y, "Fire to retry");
    if (!input.fire_held && millis() - state_entered_ms >= RETRY_GUARD_MS) {
        retry_ready = true;
    }
    if (retry_ready && input.fire_pressed) {
        begin_game();
    }
}

void game_init() {
    highscore_init();
    demo_running = false;
    menu_input_ready = true;
    set_state(STATE_MENU);
}

GameState game_get_state() {
    return state;
}

void game_update() {
    const InputState& input = input_get();
    Adafruit_SSD1306& display = display_get();
    display.clearDisplay();
    display.setTextColor(SSD1306_WHITE);
    display.setTextSize(NORMAL_TEXT_SIZE);

    if (demo_running
        && (input.fire_held || input.fire_pressed || input.pause_triggered
            || input.joystick_held || fabsf(input.joystick_x) > 0.15f
            || fabsf(input.joystick_y) > 0.15f)) {
        demo_running = false;
        menu_input_ready = false;
        sound_stop();
        set_state(STATE_MENU);
    }

    switch (state) {
    case STATE_DEMO: {
        InputState automated
                = demo_update(demo, ship, asteroids_get(), game_ms);
        update_playing(automated);
        draw_label(4, SCREEN_H - 8, "DEMO - input to exit");
        break;
    }
    case STATE_MENU:
        update_menu(input);
        break;
    case STATE_COUNTDOWN:
        update_countdown();
        break;
    case STATE_PLAYING:
        update_playing(input);
        break;
    case STATE_PAUSED:
        update_paused(input);
        break;
    case STATE_DEATH_ANIM:
        update_death_animation();
        break;
    case STATE_INITIALS:
        update_initials(input);
        break;
    case STATE_GAME_OVER:
        update_game_over(input);
        break;
    case STATE_LEVEL_CLEAR:
        break;
    case STATE_SETTINGS:
        update_settings(input);
        break;
    }

    display_shake_update();
    display_flip();
}
