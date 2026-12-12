#include "ship.h"
#include "config.h"
#include "sprite.h"

void ship_respawn(Ship& ship,
                  float position_x,
                  float position_y,
                  unsigned long game_ms) {
    weapon_reset(ship.weapon, game_ms);
    ship.effects = {};
    ship.position_x
            = constrain(position_x, float(SHIP_MIN_X), float(SHIP_MAX_X));
    ship.position_y
            = constrain(position_y, float(SHIP_MIN_Y), float(SHIP_MAX_Y));
    ship.alive = true;
    ship.invincible_left = SHIP_INVINCIBLE_MS;
    ship.facing_x = 1;
    ship.facing_y = 0;
}

static const float SHIP_HULL[SHIP_HULL_COUNT][2] = SHIP_HULL_CIRCLES;

void ship_hull_circle(
        const Ship& ship, int index, float& x, float& y, float& radius) {
    float facing_x = ship.facing_x, facing_y = ship.facing_y;
    if (facing_x == 0 && facing_y == 0) {
        facing_x = 1;
    }
    x = ship.position_x + facing_x * SHIP_HULL[index][0];
    y = ship.position_y + facing_y * SHIP_HULL[index][0];
    radius = SHIP_HULL[index][1];
}

bool ship_touches(const Ship& ship, float x, float y, float radius) {
    for (int i = 0; i < SHIP_HULL_COUNT; i++) {
        float hull_x, hull_y, hull_radius;
        ship_hull_circle(ship, i, hull_x, hull_y, hull_radius);
        float reach = radius + hull_radius;
        float distance_x = x - hull_x, distance_y = y - hull_y;
        if (distance_x * distance_x + distance_y * distance_y < reach * reach) {
            return true;
        }
    }
    return false;
}

float ship_hull_reach() {
    float reach = 0;
    for (int i = 0; i < SHIP_HULL_COUNT; i++) {
        float far = SHIP_HULL[i][0] + SHIP_HULL[i][1];
        if (far > reach) {
            reach = far;
        }
    }
    return reach;
}

void ship_init(Ship& ship) {
    ship.lives = LIVES_START;
    ship_respawn(ship, SHIP_X, (HUD_HEIGHT + SCREEN_H) / 2.0f);
}

void ship_update(Ship& ship, float joystick_x, float joystick_y) {
    if (!ship.alive) {
        return;
    }

    float magnitude = sqrtf(joystick_x * joystick_x + joystick_y * joystick_y);

    // Cap full diagonals without amplifying small stick deflections.
    if (magnitude > 1.0f) {
        joystick_x /= magnitude;
        joystick_y /= magnitude;
    }

    float speed = SHIP_MAX_SPEED;
    ship.position_x = constrain(ship.position_x + joystick_x * speed,
                                float(SHIP_MIN_X),
                                float(SHIP_MAX_X));
    ship.position_y = constrain(ship.position_y + joystick_y * speed,
                                float(SHIP_MIN_Y),
                                float(SHIP_MAX_Y));

    if (ship.invincible_left > FRAME_TIME_MS) {
        ship.invincible_left -= FRAME_TIME_MS;
    } else {
        ship.invincible_left = 0;
    }
}

static void draw_powerup_indicators(const Ship& ship,
                                    Adafruit_SSD1306& display) {
    if (ship.effects.multishot_left_ms) {
        int width = (ship.effects.multishot_left_ms * (EFFECT_BAR_WIDTH - 2)
                     + MULTISHOT_DURATION_MS - 1)
                    / MULTISHOT_DURATION_MS;
        display.drawFastHLine(int(ship.position_x) - EFFECT_BAR_HALF_WIDTH + 1,
                              int(ship.position_y) + EFFECT_BAR_Y_OFFSET
                                      + EFFECT_BAR_HEIGHT,
                              width,
                              SSD1306_WHITE);
    }
    if (ship.effects.shield) {
        display.drawTriangle(ship.position_x + SHIP_NOSE_OFFSET + 1,
                             ship.position_y,
                             ship.position_x - SHIP_TAIL_OFFSET - 1,
                             ship.position_y - SHIP_RADIUS - 1,
                             ship.position_x - SHIP_TAIL_OFFSET - 1,
                             ship.position_y + SHIP_RADIUS + 1,
                             SSD1306_WHITE);
    }
}

void ship_draw(const Ship& ship,
               Adafruit_SSD1306& display,
               unsigned long game_ms) {
    if (!ship.alive) {
        return;
    }
    draw_powerup_indicators(ship, display);
    if (ship.invincible_left
        && (ship.invincible_left / SHIP_BLINK_MS) % 2 == 0) {
        return;
    }
    int position_x = int(ship.position_x);
    int position_y = int(ship.position_y);
    sprite_draw(display,
                position_x + SHIP_SPRITE_LEFT,
                position_y + SHIP_SPRITE_TOP,
                SHIP_SPRITE,
                SSD1306_WHITE);
    // Engine flame: one or two pixels behind the tail, flickering every 60 ms.
    // Hidden under a shield, whose back edge sits on the first flame pixel.
    int flame = ship.effects.shield ? 0 : 1 + int(game_ms / 60 % 2);
    for (int i = 1; i <= flame; i++) {
        display.drawPixel(
                position_x - SHIP_TAIL_OFFSET - i, position_y, SSD1306_WHITE);
    }
}

void ship_die(Ship& ship) {
    ship.alive = false;
    ship.effects = {};

    if (ship.lives) {
        ship.lives--;
    }
}
