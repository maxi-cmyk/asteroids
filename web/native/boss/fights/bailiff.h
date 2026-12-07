#pragma once
// Act 2 mini 6: the Bailiff, the Arbiter's herald (a scales and gavel mini that
// swaps between calm, when it can be hurt, and wrath, when it deflects).

static void bs_bailiff_begin() {
    boss.aux[AUX_BAIL_WRATH] = 0.0f;
    boss.stamp[4] = game_ms + 4500;
}

static void bs_bailiff_update() {
    if (boss.phase == 0) return;
    if (game_ms >= boss.stamp[4]) {
        boss.stamp[4] = game_ms + 4500;
        boss.aux[AUX_BAIL_WRATH] = boss.aux[AUX_BAIL_WRATH] > 0.5f ? 0.0f : 1.0f;
    }
    if (boss.aux[AUX_ARB_PULL] > 0.5f && !boss_assist_calm) {
        float dir = boss.aux[AUX_ARB_TILT] >= 0 ? 1.0f : -1.0f;
        for (unsigned p = 0; p < boss_hull_n; p++) {
            if (!bs_alive(p)) continue;
            boss_hulls[p]->position_y = bs_clamp(boss_hulls[p]->position_y + dir * 0.35f, 14.0f, float(SCREEN_H - 14));
        }
    }
}

static int bs_bailiff_pick() {
    return boss.aux[AUX_BAIL_WRATH] > 0.5f ? AR_GAVEL : AR_SCALES;
}

// A gavel slam down your row, or the scales' pull with a curving volley.
static bool bs_bailiff_run(int id, unsigned long t) {
    if (id == AR_GAVEL) {
        if (bs_once(0)) {
            float y = bs_clamp(boss.target_y, 44.0f, float(SCREEN_H - 44));
            bs_hazard(HK_LANE, float(SCREEN_W - 10), y, BOSS_PI, float(SCREEN_W), 14, 900, 650);
        }
        return t >= 1550;
    }
    if (bs_once(0)) {
        boss.stamp[1] = 0;
        float dir = (boss.seq & 1) ? 1.0f : -1.0f;
        boss.aux[AUX_ARB_TILT] = dir;
        bs_hazard(HK_PULL, boss.x, boss.y, dir > 0 ? BOSS_PI * 0.5f : -BOSS_PI * 0.5f, 0, 0, 850, 1750);
    }
    boss.aux[AUX_ARB_PULL] = (t >= 850 && t < 2600) ? 1.0f : 0.0f;
    if (t >= 900 && boss.stamp[1] < 1u) {
        boss.stamp[1]++;
        for (int k = -2; k <= 2; k++) {
            BossShot *s = bs_shot_at(SF_CURVE, boss.x - 20, boss.y + k * 16.0f, BOSS_PI + k * 0.14f, 2.0f);
            if (s) {
                s->turn = (k >= 0 ? -0.011f : 0.011f);
            }
        }
    }
    if (t >= 2650) {
        boss.aux[AUX_ARB_PULL] = 0.0f;
        return true;
    }
    return false;
}

static void bs_bailiff_circles() {
    if (boss.aux[AUX_BAIL_WRATH] > 0.5f) {
        bs_circle(boss.x, boss.y, 26, BC_BLOCK, 0, 1);
        bs_circle(boss.x, boss.y, 20, BC_CORE, 0, 2);
    } else {
        bs_circle(boss.x, boss.y, 26, BC_CORE, 0, 3);
    }
}
static unsigned bs_bailiff_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 24);
    return n;
}

static const BossOps OPS_BAILIFF = {
    370, 136, 4, 1, {0, 0}, {1000, 880, 880},
    bs_bailiff_begin, bs_bailiff_update, bs_bailiff_pick, bs_bailiff_run,
    bs_bailiff_circles, bs_bailiff_body, nullptr, nullptr, nullptr,
};
