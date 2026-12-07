#pragma once
// The Arbiter's own attacks (nextSteps.md C3.2.4; timings from the storyboard).
// Each comes from a visible point on the body that gathers light while warned
// (AUX_ARB_GATHER names it for the renderer): the gavel, a mask, the pans, the
// halo. Phase 1: gavel strike, three-mask volley, scales weigh-in. Phase 2 adds
// halo spokes and sentence lanes.

// The pans drop the level's magnet rocks (rocks.h comes after the bosses).
static int rock_spawn_special(uint8_t kind, float x, float y, float vx, float vy, float speed_hint);
static const uint8_t ARB_MAGNET_ROCK = 6; // RK_MAGNET (checked in rocks.h)

// Hazard styles the renderer reads from `e`.
enum {
    ARB_STYLE_PLAIN = 0,
    ARB_STYLE_STRIKE = 21, // the gavel's strike line
    ARB_STYLE_SHOCK = 22,  // the shock ring's warning
    ARB_STYLE_WORDS = 24   // a column of words (advances by `d` per tick)
};
// Gather codes for AUX_ARB_GATHER: ARB_AT_* + 1, then the masks.
enum {
    ARB_GATHER_NONE = 0,
    ARB_GATHER_WRIST = 1 + ARB_AT_WRIST,
    ARB_GATHER_PANS = 1 + ARB_AT_PAN,
    ARB_GATHER_HALO = 1 + ARB_AT_HALO,
    ARB_GATHER_WRATH = 5,
    ARB_GATHER_LAW = 6,
    ARB_GATHER_MERCY = 7
};
static float bs_arb_span(unsigned long t, unsigned long a, unsigned long b) {
    return t <= a ? 0.0f : t >= b ? 1.0f : float(t - a) / float(b - a);
}
static BossHazard *bs_arb_styled(BossHazard *h, float style) {
    if (h) {
        h->e = style;
    }
    return h;
}

// ---------------------------------------------------------------- gavel strike
// The gavel gathers light while a strike line down the field is warned at your
// column (900 ms); it comes down, the line burns, and a shock ring warned at the
// impact point bursts into twelve embers that fly outward.
static const unsigned long ARB_STRIKE_AT = 900, ARB_SHOCK_MS = 900;
static bool bs_arb_strike(unsigned long t) {
    if (bs_at(t, 0)) {
        boss.scratch[0] = bs_clamp(boss.target_x, 60, 230);
        boss.scratch[1] = bs_clamp(boss.target_y, 30, float(SCREEN_H - 30));
        bs_arb_styled(bs_hazard(HK_LANE, boss.scratch[0], 0, BOSS_PI / 2, float(SCREEN_H), 6,
                                ARB_STRIKE_AT, 250),
                      ARB_STYLE_STRIKE);
    }
    float x = boss.scratch[0], y = boss.scratch[1];
    boss.aux[AUX_ARB_GATHER] = t < ARB_STRIKE_AT ? ARB_GATHER_WRIST : ARB_GATHER_NONE;
    // The arm: raised, down in 150 ms, back up from 1.8 s.
    boss.aux[AUX_ARB_GAVEL] = t < ARB_STRIKE_AT          ? 0
                              : t < ARB_STRIKE_AT + 150 ? bs_arb_span(t, ARB_STRIKE_AT, ARB_STRIKE_AT + 150)
                                                         : 1 - bs_arb_span(t, 1800, 2600);
    if (bs_at(t, ARB_STRIKE_AT)) {
        // The ring is only a warning: where the embers will come from, and how
        // far out (it swells to 87 px over its 900 ms).
        BossHazard *h = bs_hazard(HK_RING, x, y, 0, 6, BOSS_PI, ARB_SHOCK_MS, 0);
        if (h) {
            h->d = 81.0f / (ARB_SHOCK_MS / FRAME_TIME_MS);
            h->e = ARB_STYLE_SHOCK;
        }
    }
    if (bs_at(t, ARB_STRIKE_AT + ARB_SHOCK_MS)) {
        unsigned n = boss.phase >= 2 ? 14 : 12;
        for (unsigned k = 0; k < n; k++) {
            float a = .13f + k * TWO_PI / n;
            bs_shot_at(SF_EMBER, x + cosf(a) * 87, y + sinf(a) * 87, a, 1.4f, 0, 2400);
        }
    }
    return t >= 2600;
}

// ---------------------------------------------------------------- three-mask volley
// Each mask turns to you and fires its own pattern from its mouth: Wrath three
// slow fireballs that split into embers; Law aim lines, then a fan of five fast
// needles; Mercy a slow curtain with one gap. At full contempt the volley is
// doubled (and the contempt is spent).
static bool bs_arb_volley(unsigned long t) {
    if (bs_at(t, 0)) {
        bool full = boss.aux[AUX_ARB_CONTEMPT] >= ARB_CONTEMPT_FULL;
        boss.scratch[5] = full ? 1 : 0;
        if (full) {
            boss.aux[AUX_ARB_CONTEMPT] = 0;
            bs_arb_clear_seals();
        }
    }
    bool doubled = boss.scratch[5] > .5f;
    int face = t < 1500 ? 0 : t < 3000 ? 1 : 2;
    boss.arb.forced = face;
    float mx, my;
    bs_arb_mask(unsigned(face), mx, my);
    bool gathering = t < 600 || (t >= 1500 && t < 2100) || (t >= 3000 && t < 3600);
    boss.aux[AUX_ARB_GATHER] = gathering ? ARB_GATHER_WRATH + face : ARB_GATHER_NONE;
    // Wrath: fireballs (shootable; each splits into five embers when it ends).
    unsigned balls = doubled ? 6 : 3;
    for (unsigned k = 0; k < balls; k++) {
        if (bs_at(t, 600 + k * (doubled ? 110 : 150))) {
            float a = bs_angle_to(mx, my, boss.target_x, boss.target_y)
                      + (float(k % 3) - 1) * .2f + (k >= 3 ? .1f : 0);
            bs_shot_at(SF_FIREBALL, mx, my, a, 2.0f, 0, 1200);
        }
    }
    // Law: the fan is aimed (and shown) at 1.5 s, fired at 2.1 s.
    unsigned fan = doubled ? 10 : 5;
    float step = doubled ? .11f : .12f;
    if (bs_at(t, 1500)) {
        boss.scratch[2] = bs_angle_to(mx, my, boss.target_x, boss.target_y);
        for (unsigned e = 0; e < fan; e += doubled ? 3 : 1) {
            bs_hazard(HK_AIM, mx, my, boss.scratch[2] + (e - (fan - 1) / 2.0f) * step, 300, 0, 600, 0);
        }
    }
    if (bs_at(t, 2100)) {
        for (unsigned e = 0; e < fan; e++) {
            bs_shot_at(SF_NEEDLE, mx, my, boss.scratch[2] + (e - (fan - 1) / 2.0f) * step, 3.4f);
        }
    }
    // Mercy: nine slow pellets with the gap toward you (doubled: a second row,
    // its gap a little further round).
    for (unsigned row = 0; row < (doubled ? 2u : 1u); row++) {
        if (bs_at(t, 3600 + row * 450)) {
            float to = bs_angle_to(mx, my, boss.target_x, boss.target_y);
            float gap = bs_clamp(bs_wrap(to - BOSS_PI), -.6f, .6f) + (row ? .32f : 0);
            // Ten slots across the fan; the one nearest the gap stays empty.
            int skip = int(bs_clamp(bs_arb_round(gap / .16f), -4, 5));
            for (int e = -4; e <= 5; e++) {
                if (e != skip) {
                    bs_shot_at(SF_PELLET, mx, my, BOSS_PI + e * .16f, 1.4f);
                }
            }
        }
    }
    return t >= 4800;
}

// ---------------------------------------------------------------- scales weigh-in
// The pans gather light; the scales tip and the field pulls gently toward the
// heavy pan (off under calm forces), while the pans drop magnet rocks (the
// level's rock) that drift toward you, bent by the pull.
static bool bs_arb_weigh(unsigned long t) {
    if (bs_at(t, 0)) {
        float dir = boss.target_y < SCREEN_H / 2.0f ? -1.0f : 1.0f;
        if (boss.seq_total & 1) {
            dir = -dir; // not always the side you are already on
        }
        boss.aux[AUX_ARB_TILT] = dir;
        float px, py;
        bs_arb_weak_point(ARB_AT_PAN, px, py);
        bs_hazard(HK_PULL, px, py, dir > 0 ? BOSS_PI / 2 : -BOSS_PI / 2, 0, 0, 900, 3300);
    }
    boss.aux[AUX_ARB_GATHER] = t < 900 ? ARB_GATHER_PANS : ARB_GATHER_NONE;
    boss.aux[AUX_ARB_PULL] = t >= 900 && t < 4200 ? 1.0f : 0.0f;
    static const uint16_t DROP[3] = {1000, 1500, 2200};
    for (unsigned k = 0; k < 3; k++) {
        if (bs_at(t, DROP[k])) {
            float px, py;
            bs_arb_weak_point(ARB_AT_PAN, px, py);
            if (k == 1) {
                py -= boss.aux[AUX_ARB_TILT] * 14; // the light pan
                px += 28;
            }
            rock_spawn_special(ARB_MAGNET_ROCK, px - 8, py + 6, -1.7f, .24f * boss.aux[AUX_ARB_TILT], 1.7f);
        }
    }
    if (t >= 4300) {
        boss.aux[AUX_ARB_PULL] = 0;
        return true;
    }
    return false;
}

// ---------------------------------------------------------------- halo spokes
// The halo turns; the three seats facing you light (warned as dotted lines
// from them), then each becomes a beam that sweeps 20 degrees.
static bool bs_arb_spokes(unsigned long t) {
    if (bs_at(t, 0)) {
        float hx, hy;
        bs_arb_point(ARB_HEAD, hx, hy);
        float to = bs_angle_to(hx, hy, boss.target_x, boss.target_y);
        float centre = BOSS_PI + bs_clamp(bs_wrap(to - BOSS_PI), -.35f, .35f);
        const float sweep = .34f; // 20 degrees
        for (int i = -1; i <= 1; i++) {
            // 0.72 apart: a 0.38 gap (about 22 degrees) stays between two wedges.
            float base = centre + i * .72f;
            float dir = (i == 0 ? (boss.seq_total & 1 ? 1 : -1) : -i);
            float a0 = base - dir * sweep / 2;
            BossHazard *h = bs_hazard(HK_BEAM, hx + cosf(base) * 30, hy + sinf(base) * 30, a0, 0,
                                      a0, 900, 2400);
            if (h) {
                // The sweep runs from c to e (the house convention: the renderer and the
                // pilots warn the whole wedge).
                h->d = dir * sweep / (2400.0f / FRAME_TIME_MS);
                h->c = a0;
                h->e = a0 + dir * sweep;
            }
        }
    }
    boss.aux[AUX_ARB_GATHER] = t < 900 ? ARB_GATHER_HALO : ARB_GATHER_NONE;
    return t >= 3300;
}

// ---------------------------------------------------------------- sentence lanes
// The Law mask writes columns of words down the field, each with one break;
// once written (900 ms, the warning) they march toward you. A column is two
// lanes, above and below its break; at most two columns stand at once.
static const float ARB_WORD_GAP = 52, ARB_WORD_SPEED = 3.0f;
static void bs_arb_column(float x, float gap_y) {
    float top = gap_y - ARB_WORD_GAP / 2, bottom = gap_y + ARB_WORD_GAP / 2;
    unsigned long live = (unsigned long)((x + 30) / ARB_WORD_SPEED * FRAME_TIME_MS);
    BossHazard *a = bs_arb_styled(bs_hazard(HK_LANE, x, 0, BOSS_PI / 2, top, 6, 900, live),
                                  ARB_STYLE_WORDS);
    BossHazard *b = bs_arb_styled(
            bs_hazard(HK_LANE, x, bottom, BOSS_PI / 2, float(SCREEN_H) - bottom, 6, 900, live),
            ARB_STYLE_WORDS);
    if (a) {
        a->d = ARB_WORD_SPEED;
    }
    if (b) {
        b->d = ARB_WORD_SPEED;
    }
}
static void bs_arb_words_tick() {
    for (BossHazard& h : boss.hz) {
        if (h.active && h.kind == HK_LANE
            && (h.e == ARB_STYLE_WORDS || h.e == 25 /* the sword's crescent */) && !h.warn_left) {
            h.x -= h.d;
        }
    }
}
static bool bs_arb_lines(unsigned long t) {
    float lx, ly;
    bs_arb_mask(1, lx, ly);
    boss.arb.forced = 1;
    boss.aux[AUX_ARB_GATHER] = t < 900 ? ARB_GATHER_LAW : ARB_GATHER_NONE;
    for (unsigned k = 0; k < 3; k++) {
        if (bs_at(t, k * 1700)) {
            float gap = bs_clamp(boss.target_y + (k == 1 ? 60 : k == 2 ? -50 : 0), 40,
                                 float(SCREEN_H - 40));
            bs_arb_column(bs_min(300, lx - 60), gap);
        }
    }
    return t >= 2 * 1700 + 300;
}

// ---------------------------------------------------------------- dispatch
static bool bs_arb_is_own(int id) {
    return id >= AR_STRIKE && id <= AR_LINES;
}
static bool bs_arb_own(int id, unsigned long t) {
    switch (id) {
    case AR_STRIKE:
        return bs_arb_strike(t);
    case AR_VOLLEY:
        return bs_arb_volley(t);
    case AR_WEIGH:
        return bs_arb_weigh(t);
    case AR_SPOKES:
        return bs_arb_spokes(t);
    case AR_LINES:
        return bs_arb_lines(t);
    }
    return true;
}
