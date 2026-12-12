#pragma once

#include <stdint.h>

// 1-bit sprites as one row mask per line, leftmost pixel in the highest bit,
// so the art reads straight from the source as binary. Drawn with drawPixel
// only, which every display driver (panel, browser raster, host stub) has and
// clips.
struct Sprite {
    uint8_t width;
    uint8_t height;
    const uint16_t *rows;
};

template <class Display>
void sprite_draw(Display& display,
                 int left,
                 int top,
                 const Sprite& sprite,
                 int colour) {
    for (int row = 0; row < sprite.height; row++) {
        for (int column = 0; column < sprite.width; column++) {
            if ((sprite.rows[row] >> (sprite.width - 1 - column)) & 1) {
                display.drawPixel(left + column, top + row, colour);
            }
        }
    }
}

// The ship, 9x7 from x-3 (tail fins) to x+4 (nose), around the hit circle.
// Every pixel is strictly inside the shield halo (ship.cpp), so the two never
// merge: shielded, it reads as outlined.
static const uint16_t SHIP_ROWS[] = {
        0b100000000,
        0b011000000,
        0b011111000,
        0b110111110,
        0b011111000,
        0b011000000,
        0b100000000,
};
static const Sprite SHIP_SPRITE = {9, 7, SHIP_ROWS};
static const int SHIP_SPRITE_LEFT = -3; // relative to the ship's position
static const int SHIP_SPRITE_TOP = -3;

// HUD life icon, 5x5.
static const uint16_t LIFE_ROWS[] = {
        0b10000, 0b11100, 0b01111, 0b11100, 0b10000};
static const Sprite LIFE_SPRITE = {5, 5, LIFE_ROWS};

// Pickups, 7x7 around their centre: a double chevron for multishot, a
// diamond for shield.
static const uint16_t MULTISHOT_ROWS[] = {
        0b0000000,
        0b1000100,
        0b0100010,
        0b0010001,
        0b0100010,
        0b1000100,
        0b0000000,
};
static const uint16_t SHIELD_ROWS[] = {
        0b0001000,
        0b0010100,
        0b0100010,
        0b1001001,
        0b0100010,
        0b0010100,
        0b0001000,
};
static const Sprite MULTISHOT_SPRITE = {7, 7, MULTISHOT_ROWS};
static const Sprite SHIELD_SPRITE = {7, 7, SHIELD_ROWS};
