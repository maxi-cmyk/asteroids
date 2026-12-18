#pragma once
// Act 2 Boss 5: Umbra (inverted player twin — mirror, solid 1.8 s Phantom Echo & shadow hunter)
// & Mini 5: Shade (Dark lagoon, mine)

enum {
    AUX_UMBRA_MODE = 0,   // 1 mirror, 2 echo, 3 hunt
    AUX_UMBRA_SHIELD = 1, // 1 while L1 shield is raised
    AUX_UMBRA_ECHO_X = 2, // active 1.8s phantom echo X
    AUX_UMBRA_ECHO_Y = 3, // active 1.8s phantom echo Y
    AUX_SHADE_SOLID = 4,  // 1 while Shade is solid & hurtable (after laying mine)
    AUX_SHADE_MS = 5      // remaining solid/shield ms (survives scheduler stamp reset)
};

static void bs_umbra_begin() {
    boss.aux[AUX_UMBRA_MODE] = 1.0f;
    boss.aux[AUX_UMBRA_ECHO_X] = boss.home_x;
    boss.aux[AUX_UMBRA_ECHO_Y] = boss.home_y;
    boss.stamp[4] = game_ms + 2400UL; // Phase 2/3 Echo independent support fire timer
}
static void bs_shade_begin() {
    boss.aux[AUX_SHADE_SOLID] = 0.0f;
}

static void bs_umbra_update() {
    if (boss.phase == 0) return;
    boss.aux[AUX_UMBRA_MODE] = float(min(3u, boss.phase));
    float px = boss.target_x;
    float py = boss.target_y;
    // Track delayed echo coordinates smoothly (~1.8 s lag)
    boss.aux[AUX_UMBRA_ECHO_X] += (bs_clamp(float(SCREEN_W) - px, 150.0f, float(SCREEN_W - 28)) - boss.aux[AUX_UMBRA_ECHO_X]) * 0.036f;
    boss.aux[AUX_UMBRA_ECHO_Y] += (bs_clamp(py, 28.0f, float(SCREEN_H - 28)) - boss.aux[AUX_UMBRA_ECHO_Y]) * 0.036f;

    if (boss.phase == 1) {
        // Phase 1: Mirror across the vertical centre line
        float want_x = bs_clamp(float(SCREEN_W) - px, 250.0f, float(SCREEN_W - 28));
        boss.x = bs_step_toward(boss.x, want_x, 3.6f);
        boss.y = bs_step_toward(boss.y, bs_clamp(py, 28.0f, float(SCREEN_H - 28)), 3.6f);
    } else if (boss.phase == 2) {
        // Phase 2: Umbra flanks opposite your Y while its Phantom Echo flies your 1.8 s delayed path!
        float want_x = bs_clamp(float(SCREEN_W) - px - 24.0f, 220.0f, float(SCREEN_W - 28));
        float want_y = bs_clamp(float(SCREEN_H) - py, 30.0f, float(SCREEN_H - 30));
        boss.x = bs_step_toward(boss.x, want_x, 3.2f);
        boss.y = bs_step_toward(boss.y, want_y, 3.2f);
    } else {
        // Phase 3: Hunt — roams aggressively, flanks midrange
        float t = bs_since(boss.born) * 0.0026f;
        float want_x = bs_clamp(px + 165.0f + cosf(t) * 72.0f, 145.0f, float(SCREEN_W - 30));
        float want_y = bs_clamp(py + sinf(t * 1.5f) * 82.0f, 28.0f, float(SCREEN_H - 28));
        boss.x = bs_step_toward(boss.x, want_x, 3.5f);
        boss.y = bs_step_toward(boss.y, want_y, 3.5f);
    }

    // Phase 2+: Phantom Echo fires independent aimed twin-bolts every 2.2 s (2-on-1 ambush!)
    if (boss.phase >= 2 && game_ms >= boss.stamp[4]) {
        boss.stamp[4] = game_ms + (boss.phase >= 3 ? 1900UL : 2400UL);
        float ex = boss.aux[AUX_UMBRA_ECHO_X];
        float ey = boss.aux[AUX_UMBRA_ECHO_Y];
        float a = bs_angle_to(ex, ey, px, py);
        bs_shot_at(SF_NEEDLE, ex, ey, a - 0.14f, 2.75f);
        bs_shot_at(SF_NEEDLE, ex, ey, a + 0.14f, 2.75f);
    }

    if (boss.aux[AUX_UMBRA_SHIELD] > 0.5f) {
        boss.aux[AUX_SHADE_MS] -= float(FRAME_TIME_MS);
        if (boss.aux[AUX_SHADE_MS] <= 0.0f) {
            boss.aux[AUX_UMBRA_SHIELD] = 0.0f;
            boss.aux[AUX_SHADE_MS] = 0.0f;
        }
    }
}

static void bs_shade_update() {
    if (boss.phase == 0) return;
    boss.x = boss.home_x + sinf(bs_since(boss.born) * 0.0014f) * 18.0f;
    boss.y = bs_step_toward(boss.y, bs_clamp(boss.target_y, 32.0f, float(SCREEN_H - 32)), 2.2f);
    if (boss.aux[AUX_SHADE_SOLID] > 0.5f) {
        boss.aux[AUX_SHADE_MS] -= float(FRAME_TIME_MS);
        if (boss.aux[AUX_SHADE_MS] <= 0.0f) {
            boss.aux[AUX_SHADE_SOLID] = 0.0f;
            boss.aux[AUX_SHADE_MS] = 0.0f;
        }
    }
}

static int bs_umbra_pick() {
    if (boss.phase == 1) {
        static const int s1[4] = {UM_MIRROR, UM_MINES, UM_BEAM, UM_SHIELD};
        return s1[boss.seq++ % 4];
    }
    if (boss.phase == 2) {
        static const int s2[4] = {UM_ECHO, UM_MINES, UM_BEAM, UM_SHIELD};
        return s2[boss.seq++ % 4];
    }
    static const int s3[4] = {UM_ECHO, UM_BEAM, UM_MINES, UM_MIRROR};
    return s3[boss.seq++ % 4];
}
static int bs_shade_pick() {
    return (boss.seq++ % 3 == 0) ? UM_MIRROR : UM_MINES;
}

static bool bs_umbra_run(int id, unsigned long t) {
    bool hard = !boss.mini && boss.phase >= 2;
    if (id == UM_MIRROR) {
        // Twin Loadout Salvo: rapid 3-shot spread bursts + aimed needle
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(boss.x, boss.y, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_AIM, boss.x, boss.y, a, 460, 0, 580, 0);
        }
        if (t >= 580 && boss.stamp[1] < 2 && t >= 580 + boss.stamp[1] * 210) {
            boss.stamp[1]++;
            float a = boss.scratch[0];
            bs_shot_at(SF_BOLT, boss.x, boss.y, a, 3.1f);
            if (!boss.mini) {
                bs_shot_at(SF_BOLT, boss.x, boss.y, a - 0.18f, 2.85f);
                bs_shot_at(SF_BOLT, boss.x, boss.y, a + 0.18f, 2.85f);
            }
        }
        return t >= 1220;
    }
    if (id == UM_ECHO) {
        // Shadow Overdrive: 2-stop blink-ambush firing aimed twin bolts + a mine on the final blink.
        unsigned stops = 2u;
        if (bs_once(0)) boss.stamp[1] = 0;
        if (boss.stamp[1] < stops && t >= boss.stamp[1] * 560) {
            unsigned k = boss.stamp[1]++;
            boss.x = bs_clamp(290.0f + (k == 1 ? -45.0f : 35.0f), 200.0f, float(SCREEN_W - 32));
            boss.y = bs_clamp(56.0f + float((k * 79 + boss.seq * 37) % 160), 34.0f, float(SCREEN_H - 34));
            bs_particles(boss.x, boss.y);
            float a = bs_angle_to(boss.x, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_BOLT, boss.x, boss.y, a - 0.14f, 2.8f);
            bs_shot_at(SF_BOLT, boss.x, boss.y, a + 0.14f, 2.8f);
            if (k == stops - 1) {
                bs_shot_at(SF_MINE, boss.x - 24.0f, boss.y, BOSS_PI, 0.45f, 0, 2600);
            }
        }
        return t >= stops * 560 + 380;
    }
    if (id == UM_BEAM) {
        // Minefield Web + Sweeping Dark Beam forcing you to weave or shoot open a gap!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(boss.x, boss.y, boss.target_x, boss.target_y) - 0.34f;
            bs_hazard(HK_BEAM, boss.x, boss.y, a, 0.008f, a + 0.68f, 900, 850);
            if (hard) {
                for (int i = 0; i < 2; i++) {
                    float mx = bs_clamp(boss.x - 56.0f - float(i) * 34.0f, 120.0f, float(SCREEN_W - 40));
                    float my = bs_clamp(82.0f + float(i) * 104.0f, 34.0f, float(SCREEN_H - 34));
                    bs_shot_at(SF_MINE, mx, my, BOSS_PI, 0.35f, 0, 2800);
                }
            }
        }
        return t >= 1800;
    }
    if (id == UM_MINES) {
        // Proximity Mine Wall + aimed flanking bolts
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            if (boss.mini) {
                boss.aux[AUX_SHADE_SOLID] = 1.0f;
                boss.aux[AUX_SHADE_MS] = 3000.0f;
            }
            unsigned count = boss.mini ? 1u : 2u;
            for (unsigned i = 0; i < count; i++) {
                float mx = bs_clamp(boss.x - 38.0f - float(i) * 22.0f, 110.0f, float(SCREEN_W - 40));
                float my = bs_clamp(boss.y + (float(i) - float(count - 1) * 0.5f) * 44.0f, 32.0f, float(SCREEN_H - 32));
                bs_shot_at(SF_MINE, mx, my, BOSS_PI, 0.4f, 0, 3000);
            }
        }
        if (!boss.mini && t >= 620 && bs_once(2)) {
            float a = bs_angle_to(boss.x, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_NEEDLE, boss.x, boss.y, a, 3.1f);
        }
        return t >= 1150;
    }
    if (id == UM_SHIELD) {
        // Reactive Phase-Shield + tactical blink & mine drop!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            boss.aux[AUX_UMBRA_SHIELD] = 1.0f;
            boss.aux[AUX_SHADE_MS] = 1500.0f;
            bs_shot_at(SF_MINE, boss.x - 28.0f, boss.y, BOSS_PI, 0.38f, 0, 2800);
            boss.y = bs_clamp(float(SCREEN_H) - boss.y, 34.0f, float(SCREEN_H - 34));
            bs_particles(boss.x, boss.y);
        }
        if (t >= 750 && bs_once(2)) {
            float a = bs_angle_to(boss.x, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_BOLT, boss.x, boss.y, a - 0.16f, 2.8f);
            bs_shot_at(SF_BOLT, boss.x, boss.y, a + 0.16f, 2.8f);
        }
        return t >= 1550;
    }
    return true;
}

static void bs_umbra_circles() {
    if (boss.aux[AUX_UMBRA_SHIELD] > 0.5f) {
        bs_circle(boss.x, boss.y, 26, BC_BLOCK, 0, 1);
        bs_circle(boss.x, boss.y, 20, BC_CORE, 0, 2); // Beam pierces L1 shield
    } else {
        bs_circle(boss.x, boss.y, 22, BC_CORE, 0, 3);
    }
}
static unsigned bs_umbra_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 18);
    return n;
}

static void bs_shade_circles() {
    if (boss.aux[AUX_SHADE_SOLID] > 0.5f) {
        bs_circle(boss.x, boss.y, 24, BC_CORE, 0, 3);
    } else {
        bs_circle(boss.x, boss.y, 20, BC_CORE, 0, 2); // Beam pierces ghostly haze
    }
}
static unsigned bs_shade_body(float *out) {
    unsigned n = 0;
    if (boss.aux[AUX_SHADE_SOLID] > 0.5f) bs_guard_body(out, n, boss.x, boss.y, 18);
    return n;
}

static const BossOps OPS_UMBRA = {
    370, 135, 4, 3, {66, 35}, {740, 560, 420},
    bs_umbra_begin, bs_umbra_update, bs_umbra_pick, bs_umbra_run,
    bs_umbra_circles, bs_umbra_body, nullptr, nullptr, nullptr,
};
static const BossOps OPS_SHADE = {
    384, 135, 3, 1, {0, 0}, {950, 860, 860},
    bs_shade_begin, bs_shade_update, bs_shade_pick, bs_umbra_run,
    bs_shade_circles, bs_shade_body, nullptr, nullptr, nullptr,
};
