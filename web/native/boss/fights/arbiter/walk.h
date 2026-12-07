#pragma once
// The Arbiter's body: where its parts are, its walk on the bench rail and the
// floating head's turning (nextSteps.md C3.2.1).

// ---------------------------------------------------------------- points
static void bs_arb_point(const float p[2], float& x, float& y) {
    x = boss.x + p[0];
    y = boss.y + p[1];
}
// The gavel wrist, between raised and struck by AUX_ARB_GAVEL.
static void bs_arb_wrist(float& x, float& y) {
    float g = bs_clamp(boss.aux[AUX_ARB_GAVEL], 0, 1);
    x = boss.x + ARB_WRIST_UP[0] + (ARB_WRIST_DOWN[0] - ARB_WRIST_UP[0]) * g;
    y = boss.y + ARB_WRIST_UP[1] + (ARB_WRIST_DOWN[1] - ARB_WRIST_UP[1]) * g;
}
// Mask k on the carousel (0 Wrath, 1 Law, 2 Mercy): how squarely it faces you
// (cos, 1 = front) and where it is drawn.
static float bs_arb_mask(unsigned k, float& x, float& y) {
    float a = boss.arb.theta + k * TWO_PI / 3;
    bs_arb_point(ARB_HEAD, x, y);
    x += sinf(a) * ARB_MASK_ARC;
    return cosf(a);
}
static unsigned bs_arb_front() {
    unsigned best = 0;
    float best_c = -2, x, y;
    for (unsigned k = 0; k < 3; k++) {
        float c = bs_arb_mask(k, x, y);
        if (c > best_c) {
            best_c = c;
            best = k;
        }
    }
    return best;
}
static void bs_arb_weak_point(uint8_t where, float& x, float& y) {
    switch (where) {
    case ARB_AT_WRIST:
        bs_arb_wrist(x, y);
        return;
    case ARB_AT_PAN:
        bs_arb_point(ARB_PAN, x, y);
        y += boss.aux[AUX_ARB_TILT] * 6;
        return;
    case ARB_AT_HALO:
        bs_arb_point(ARB_HEAD, x, y);
        return;
    default:
        bs_arb_point(ARB_CHEST, x, y);
    }
}

// ---------------------------------------------------------------- the head
static float bs_arb_round(float v) {
    return float(int(v + (v >= 0 ? .5f : -.5f)));
}
// Smooth but unpredictable: a damped spring toward a target that changes every
// 0.7-3 s to a glance, a face turned to you, or one or two full spins. An
// attack may hold a face to the front (`forced`).
static float bs_arb_face_angle(unsigned k) {
    float base = -float(k) * TWO_PI / 3;
    return base + TWO_PI * bs_arb_round((boss.arb.theta - base) / TWO_PI);
}
static void bs_arb_turn() {
    BossArb& a = boss.arb;
    if (a.forced >= 0) {
        a.target = bs_arb_face_angle(unsigned(a.forced));
        a.turn_at = game_ms + 600;
    } else if (game_ms >= a.turn_at) {
        float r = bs_rand(0, 1);
        if (r < .3f) {
            a.target = a.theta
                       + (bs_rand(0, 1) < .5f ? -1 : 1) * TWO_PI
                                 * (1 + bs_rand(0, 1));
        } else if (r < .7f) {
            a.target = bs_arb_face_angle(unsigned(bs_rand(0, 2.999f)));
        } else {
            a.target = a.theta + bs_rand(-.8f, .8f);
        }
        a.turn_at = game_ms + (unsigned long)bs_rand(700, 3000);
    }
    const float k = 16, c = 2 * sqrtf(k) * .82f, dt = FRAME_TIME_MS / 1000.0f;
    a.omega += (k * (a.target - a.theta) - c * a.omega) * dt;
    a.theta += a.omega * dt;
    // Keep the numbers small: shift everything by whole turns.
    if (fabsf(a.theta) > 40) {
        float shift = TWO_PI * bs_arb_round(a.theta / TWO_PI);
        a.theta -= shift;
        a.target -= shift;
    }
    boss.aux[AUX_ARB_YAW] = a.theta;
    boss.aux[AUX_ARB_FACE] = float(bs_arb_front());
}

// ---------------------------------------------------------------- the rail
static bool bs_arb_weak_open() {
    return game_ms >= boss.arb.weak_open && game_ms < boss.arb.weak_shut;
}
static bool bs_arb_stepping() {
    return game_ms < boss.arb.t0 + boss.arb.ms;
}
static float bs_arb_row_y(float pilot_y) {
    // The chest (40 px above the pelvis) comes level with the pilot.
    return bs_clamp(pilot_y + 40, ARB_RAIL_Y0, ARB_RAIL_Y1);
}
static void bs_arb_step(int move, float x, float y, unsigned long ms) {
    BossArb& a = boss.arb;
    a.fx = boss.x;
    a.fy = boss.y;
    a.tx = bs_clamp(x, ARB_RAIL_X0 - ARB_LEAN, ARB_RAIL_X1);
    a.ty = bs_clamp(y, ARB_RAIL_Y0, ARB_RAIL_Y1);
    a.t0 = game_ms;
    // The open weak point slows it.
    a.ms = (unsigned long)(ms / (bs_arb_weak_open() ? ARB_SLOW : 1));
    a.move = move;
    a.last = move;
    boss.aux[AUX_ARB_MOVE] = float(move);
}
// Rise for a summon: a step straight up, past the rail's top.
static void bs_arb_rise() {
    bs_arb_step(AM_RISE, boss.x, boss.y, 700);
    boss.arb.ty = ARB_RISE_Y;
}
// The next move, weighted by where the pilot is: far from its row it steps to
// it; close in, it leans or steps away; never the same move twice running.
static void bs_arb_choose() {
    BossArb& a = boss.arb;
    float row = bs_arb_row_y(boss.target_y);
    float off = fabsf(row - boss.y);
    float w[AM_COUNT] = {1.0f,
                         off > 18 ? 3.0f : .3f,
                         off < 30 ? 1.5f : .5f,
                         boss.target_x < 200 ? 1.2f : .6f};
    if (a.last >= 0 && a.last < AM_COUNT) {
        w[a.last] = 0;
    }
    float total = 0;
    for (float v : w) {
        total += v;
    }
    float r = bs_rand(0, total);
    int move = AM_HOLD;
    for (int m = 0; m < AM_COUNT; m++) {
        if (r < w[m]) {
            move = m;
            break;
        }
        r -= w[m];
    }
    switch (move) {
    case AM_ROW:
        bs_arb_step(AM_ROW, ARB_RAIL_X + bs_rand(-20, 20), row, ARB_STEP_MS);
        break;
    case AM_AWAY: {
        float y = boss.y + (boss.y < (ARB_RAIL_Y0 + ARB_RAIL_Y1) / 2 ? 40 : -40);
        bs_arb_step(AM_AWAY, ARB_RAIL_X + bs_rand(-20, 26), y, ARB_STEP_MS);
        break;
    }
    case AM_LEAN:
        bs_arb_step(AM_LEAN, ARB_RAIL_X0 - ARB_LEAN, boss.y, 700);
        a.lean_until = game_ms + 700 + ARB_LEAN_MS;
        break;
    default:
        a.last = AM_HOLD;
        a.move = AM_HOLD;
        boss.aux[AUX_ARB_MOVE] = AM_HOLD;
        a.hold_until = game_ms + (unsigned long)bs_rand(800, 1400);
    }
}
// Moves only between attacks: a lane or beam that was warned stays where it was
// shown. The walk phase advances with the distance walked (the renderer swings
// the legs by it).
static void bs_arb_walk() {
    BossArb& a = boss.arb;
    if (!a.placed) {
        a.placed = true;
        a.fx = a.tx = boss.x;
        a.fy = a.ty = boss.y;
        a.hold_until = game_ms + 600;
    }
    float px = boss.x, py = boss.y;
    if (bs_arb_stepping()) {
        float u = bs_clamp((game_ms - a.t0) / float(a.ms), 0, 1);
        float e = u * u * (3 - 2 * u);
        boss.x = a.fx + (a.tx - a.fx) * e;
        boss.y = a.fy + (a.ty - a.fy) * e;
    } else {
        boss.x = a.tx;
        boss.y = a.ty;
        if (a.move == AM_LEAN && game_ms >= a.lean_until && !boss.atk) {
            bs_arb_step(AM_HOLD, ARB_RAIL_X, boss.y, 900);
            a.last = AM_LEAN;
        } else if (a.move != AM_HOLD && !bs_arb_stepping()) {
            if (a.move != AM_LEAN) {
                a.move = AM_HOLD;
                boss.aux[AUX_ARB_MOVE] = AM_HOLD;
                a.hold_until = game_ms + (unsigned long)bs_rand(300, 700);
            }
        } else if (boss.phase && !boss.atk && a.move == AM_HOLD
                   && game_ms >= a.hold_until) {
            bs_arb_choose();
        }
    }
    a.walk += bs_dist(px, py, boss.x, boss.y) / 9.0f;
    if (a.walk > 1000) {
        a.walk -= TWO_PI * 159;
    }
    boss.aux[AUX_ARB_WALK] = a.walk;
    boss.home_x = boss.x;
    boss.home_y = boss.y;
}
