#pragma once
// Kindle (Wave 13 Ember Wastes mini-boss, S10.2): a volcanic ember-spirit
// guarded by 3 orbiting basalt plates. After every attack the plates flare
// outward for 2.2 s, exposing the molten heart.

enum {
    AUX_KINDLE_ORBIT = 0, // continuous plate orbit phase
    AUX_KINDLE_OPEN = 1,  // 0..1 plate flare / core exposure
};
enum {
    STAMP_KINDLE_OPEN_UNTIL = 0,
};

static const BossRow SEQ_KINDLE[] = {{2, KA_LOB, KA_DASH}};

static void bs_kindle_lob(float tx, float ty, float sx, float sy) {
    tx = bs_clamp(tx, 36, 330);
    ty = bs_clamp(ty, 36, 240);
    BossShot *s = bs_shot(SF_LOB, sx, sy, (tx - sx) / 60, (ty - sy) / 60, 1, 1200);
    BossHazard *h = bs_hazard(HK_POOL, tx, ty, 0, 0, 22, 1200, 3500);
    if (s && h) {
        s->link = bs_hazard_index(h);
    } else if (s && !h) {
        s->active = false;
    } else if (h && !s) {
        h->active = false;
    }
}

static void bs_kindle_update() {
    boss.aux[AUX_KINDLE_ORBIT] += FRAME_TIME_MS * 0.0028f;
    bool open = game_ms < boss.stamp[STAMP_KINDLE_OPEN_UNTIL];
    float target = open ? 1.0f : 0.0f;
    boss.aux[AUX_KINDLE_OPEN] += (target - boss.aux[AUX_KINDLE_OPEN]) * 0.22f;
}

static int bs_kindle_pick() {
    return bs_seq_pick(SEQ_KINDLE, 1);
}

static bool bs_kindle_run(int id, unsigned long t) {
    if (id == KA_LOB) {
        if (bs_at(t, 0)) {
            bs_kindle_lob(boss.target_x, boss.target_y, boss.x - 24, boss.y - 12);
            boss.stamp[STAMP_KINDLE_OPEN_UNTIL] = game_ms + 2200;
        }
        return t >= 1200;
    }
    if (id == KA_DASH) {
        if (bs_at(t, 0)) {
            float ly = bs_clamp(boss.target_y, 54.0f, 216.0f);
            boss.scratch[0] = ly;
            bs_hazard(HK_LANE, boss.x, ly, BOSS_PI, 440, 14, 900, 380);
        }
        if (bs_at(t, 900)) {
            float ly = boss.scratch[0];
            for (int k = 0; k < 4; k++) {
                bs_shot_at(SF_EMBER,
                           boss.x - 16 - k * 24,
                           ly + (k % 2 ? -6 : 6),
                           BOSS_PI + (k - 1.5f) * 0.35f,
                           1.25f);
            }
            boss.stamp[STAMP_KINDLE_OPEN_UNTIL] = game_ms + 2200;
        }
        return t >= 1300;
    }
    return true;
}

static void bs_kindle_circles() {
    bool open = boss.aux[AUX_KINDLE_OPEN] > 0.45f;
    bs_circle(boss.x, boss.y, 18, BC_CORE, 0, open ? 3 : 2);
    if (!open) {
        float base = boss.aux[AUX_KINDLE_ORBIT];
        for (int i = 0; i < 3; i++) {
            float a = base + i * (TWO_PI / 3.0f);
            bs_circle(boss.x + cosf(a) * 26.0f,
                      boss.y + sinf(a) * 26.0f,
                      11,
                      BC_BLOCK,
                      0,
                      1);
        }
    }
}

static unsigned bs_kindle_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 20);
    return n;
}

static unsigned bs_kindle_soak(unsigned damage, bool laser) {
    if (boss.aux[AUX_KINDLE_OPEN] <= 0.45f && laser) {
        return damage > 1 ? damage / 2 : 1;
    }
    return damage;
}

static const BossOps OPS_KINDLE = {370,
                                   135,
                                   5,
                                   1,
                                   {0, 0},
                                   {850, 850, 850},
                                   nullptr,
                                   bs_kindle_update,
                                   bs_kindle_pick,
                                   bs_kindle_run,
                                   bs_kindle_circles,
                                   bs_kindle_body,
                                   nullptr,
                                   bs_kindle_soak,
                                   nullptr};
