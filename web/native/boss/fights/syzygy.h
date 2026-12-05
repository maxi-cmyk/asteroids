#pragma once
// Act 2 Boss 1: Syzygy (three orbiting bodies — synchronized multi-body dance & 3-branch finale)
// & Mini 1: Binary (Tauri cradle, comet)

enum {
    AUX_SYZ_ALIVE = 0,     // bitmask of alive bodies (1 red, 2 blue, 4 white)
    AUX_SYZ_SURVIVOR = 1,  // 0 none, 1 red (Nova), 2 blue (Shatter), 3 white (Well)
    AUX_SYZ_ALIGN = 2,     // 0..1 syzygy alignment charge
    AUX_SYZ_TETHER = 3,    // 1 while binary tether is active
    AUX_SYZ_NOVA = 4,      // 0..1 nova sunspot countdown
    AUX_SYZ_WELL = 5,      // 1 while white gravity well is active
    AUX_SYZ_PHASE = 6      // orbit phase radians
};

static void bs_syz_begin_common(bool is_mini) {
    unsigned total = boss.maximum;
    unsigned hp0 = is_mini ? (total * 60) / 100 : (total * 40) / 100;
    unsigned hp1 = is_mini ? total - hp0 : (total * 30) / 100;
    unsigned hp2 = is_mini ? 0 : total - hp0 - hp1;
    unsigned hps[3] = {hp0, hp1, hp2};
    float rs[3] = {is_mini ? 20.0f : 26.0f, is_mini ? 13.0f : 17.0f, 13.0f};
    unsigned count = is_mini ? 2u : 3u;
    for (unsigned i = 0; i < count; i++) {
        BossPart& p = boss.parts[i];
        p = {};
        p.exists = true;
        p.kind = PK_BODY;
        p.slot = i;
        p.r = rs[i];
        p.hp = int8_t(min(127u, max(1u, hps[i] / max(1u, unsigned(bs_ops().k)))));
        p.hp_max = p.hp;
        p.u = float(hps[i]); // exact sub-hit pool
        p.v = float(hps[i]);
    }
    boss.aux[AUX_SYZ_ALIVE] = is_mini ? 3.0f : 7.0f;
}
static void bs_syzygy_begin() { bs_syz_begin_common(false); }
static void bs_binary_begin() { bs_syz_begin_common(true); }

static unsigned bs_syz_alive_count(unsigned& last_slot) {
    unsigned n = 0;
    last_slot = 0;
    unsigned mask = 0;
    for (unsigned i = 0; i < 3; i++) {
        if (boss.parts[i].exists && boss.parts[i].kind == PK_BODY) {
            n++;
            last_slot = i;
            mask |= (1u << i);
        }
    }
    boss.aux[AUX_SYZ_ALIVE] = float(mask);
    return n;
}

static void bs_syz_update_common(bool is_mini) {
    unsigned last = 0;
    unsigned alive = bs_syz_alive_count(last);
    float spd = is_mini ? 0.0019f : (alive == 1 ? 0.0024f : alive == 2 ? 0.0019f : 0.0015f);
    float ph = bs_since(boss.born) * spd;
    boss.aux[AUX_SYZ_PHASE] = ph;
    if (!is_mini && alive == 1 && boss.aux[AUX_SYZ_SURVIVOR] < 0.5f) {
        boss.aux[AUX_SYZ_SURVIVOR] = float(last + 1);
        if (last == 0) boss.parts[0].r = 36.0f; // Red swells (Supernova)
        if (last == 2) boss.aux[AUX_SYZ_WELL] = 1.0f; // White collapses (Singularity Well)
    }
    bool align = (boss.atk == SY_FLARE);
    for (unsigned i = 0; i < (is_mini ? 2u : 3u); i++) {
        BossPart& p = boss.parts[i];
        if (!p.exists || p.kind != PK_BODY) continue;
        float th = ph + i * (TWO_PI / (is_mini ? 2.0f : 3.0f));
        float ox = boss.x + sinf(th) * (is_mini ? 40.0f : 60.0f);
        float oy = boss.y + sinf(is_mini ? th : 2.0f * th + i * 0.4f) * (is_mini ? 38.0f : 70.0f);
        if (align) {
            ox = boss.x + (float(i) - 1.0f) * 44.0f;
            oy = boss.y + (float(i) - 1.0f) * 32.0f;
        } else if (alive == 1) {
            ox = boss.x - 16.0f + cosf(ph * 0.9f) * 34.0f;
            oy = boss.y + sinf(ph * 1.5f) * 44.0f;
        }
        p.x = bs_clamp(ox, 232.0f, float(SCREEN_W - 26));
        p.y = bs_clamp(oy, 36.0f, float(SCREEN_H - 36));
    }
    // White Singularity Well pull (off under calm forces)
    if (!is_mini && boss.aux[AUX_SYZ_WELL] > 0.5f && !boss_assist_calm && boss.phase > 0) {
        const BossPart& w = boss.parts[2];
        if (w.exists) {
            for (unsigned pi = 0; pi < boss_hull_n; pi++) {
                if (!bs_alive(pi)) continue;
                float dx = w.x - boss_hulls[pi]->position_x;
                float dy = w.y - boss_hulls[pi]->position_y;
                float d = bs_max(40.0f, sqrtf(dx * dx + dy * dy));
                boss_hulls[pi]->position_x = bs_clamp(boss_hulls[pi]->position_x + dx / d * 0.48f, 12.0f, float(SCREEN_W - 12));
                boss_hulls[pi]->position_y = bs_clamp(boss_hulls[pi]->position_y + dy / d * 0.48f, 12.0f, float(SCREEN_H - 12));
            }
        }
    }
}
static void bs_syzygy_update() { bs_syz_update_common(false); }
static void bs_binary_update() { bs_syz_update_common(true); }

static int bs_syzygy_pick() {
    unsigned last = 0;
    unsigned alive = bs_syz_alive_count(last);
    if (alive == 1) {
        if (last == 0) return SY_NOVA;
        if (last == 1) return SY_SHARDS;
        return SY_WELL;
    }
    if (alive == 2) {
        static const int seq2[4] = {SY_TETHER, SY_PROMINENCE, SY_NEEDLES, SY_PULSAR};
        return seq2[boss.seq++ % 4];
    }
    static const int seq3[4] = {SY_PROMINENCE, SY_NEEDLES, SY_PULSAR, SY_FLARE};
    return seq3[boss.seq++ % 4];
}
static int bs_binary_pick() {
    unsigned last = 0;
    unsigned alive = bs_syz_alive_count(last);
    if (alive == 1) return SY_COMET;
    return (boss.seq++ & 1) ? SY_COMET : SY_TETHER;
}

static void bs_syz_spawn_comets(float x, float y, unsigned count) {
    for (unsigned i = 0; i < count; i++) {
        float a = BOSS_PI + (float(i) - float(count - 1) * 0.5f) * 0.28f;
        bs_shot_at(SF_FAST, x, y, a, 2.9f);
    }
}

static bool bs_syzygy_run(int id, unsigned long t) {
    unsigned last = 0;
    bs_syz_alive_count(last);
    const BossPart& red = boss.parts[0];
    const BossPart& blue = boss.parts[1];
    const BossPart& white = boss.parts[2];

    if (id == SY_PROMINENCE) {
        // Red fires dual curving prominence arcs WHILE Blue snipes aimed comet needles!
        const BossPart& src = red.exists ? red : boss.parts[last];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, src.x, src.y, BOSS_PI, 1.5f, 28, 650, 0);
            if (!boss.mini && blue.exists) {
                float ba = bs_angle_to(blue.x, blue.y, boss.target_x, boss.target_y);
                boss.scratch[1] = ba;
                bs_hazard(HK_AIM, blue.x, blue.y, ba, 440, 0, 650, 0);
            }
        }
        if (t >= 650 && boss.stamp[1] < 2 && t >= 650 + boss.stamp[1] * 340) {
            unsigned k = boss.stamp[1]++;
            unsigned n = bs_density(7);
            for (unsigned i = 0; i < n; i++) {
                float a = BOSS_PI - 0.95f + 1.9f * float(i) / float(n - 1);
                BossShot *s = bs_shot_at(SF_CURVE, src.x, src.y, a, 1.85f + k * 0.2f);
                if (s) s->turn = 0.013f * (i < n / 2 ? 1.0f : -1.0f);
            }
            if (!boss.mini && blue.exists) {
                bs_shot_at(SF_NEEDLE, blue.x, blue.y, boss.scratch[1] + (k ? 0.12f : -0.12f), 3.1f);
                bs_shot_at(SF_NEEDLE, blue.x, blue.y, boss.scratch[1], 3.3f);
            }
        }
        return t >= 1350;
    }
    if (id == SY_NEEDLES) {
        // Blue fires 2 staggered 3-needle aimed volleys WHILE Red lobs curving solar bolts
        const BossPart& src = blue.exists ? blue : boss.parts[last];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(src.x, src.y, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_AIM, src.x, src.y, a, 460, 0, 600, 0);
        }
        if (t >= 600 && boss.stamp[1] < 4 && t >= 600 + boss.stamp[1] * 170) {
            unsigned k = boss.stamp[1]++;
            float a = boss.scratch[0] + (k >= 2 ? 0.08f : 0.0f);
            bs_shot_at(SF_NEEDLE, src.x, src.y, a, 3.2f);
            if (!boss.mini && (k == 1 || k == 3) && red.exists) {
                for (int j = -1; j <= 1; j++) {
                    BossShot *c = bs_shot_at(SF_CURVE, red.x, red.y, BOSS_PI + j * 0.34f, 2.0f);
                    if (c) c->turn = j * -0.01f;
                }
            }
        }
        return t >= 1400;
    }
    if (id == SY_PULSAR) {
        // White sweeps a pulsar beam WHILE outer bodies drop fast flanking comets
        const BossPart& src = white.exists ? white : boss.parts[last];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(src.x, src.y, boss.target_x, boss.target_y) - 0.42f;
            bs_hazard(HK_BEAM, src.x, src.y, a, 0.009f, a + 0.84f, 900, 950);
        }
        if (!boss.mini && t >= 950 && boss.stamp[1] < 2 && t >= 950 + boss.stamp[1] * 420) {
            boss.stamp[1]++;
            const BossPart& flank = (boss.stamp[1] == 1 && red.exists) ? red : (blue.exists ? blue : src);
            bs_syz_spawn_comets(flank.x, flank.y, 3);
        }
        return t >= 1950;
    }
    if (id == SY_FLARE) {
        // Syzygy Eclipse Alignment: full-screen Solar Flare lane + perpendicular comet showers (2x damage on center!)
        boss.aux[AUX_SYZ_ALIGN] = bs_clamp(t / 900.0f, 0.0f, 1.0f);
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_atan2(32.0f, 44.0f) + BOSS_PI;
            bs_hazard(HK_LANE, boss.x + 60, boss.y + 44, a, 520, 15, 900, 950);
        }
        if (t >= 950 && boss.stamp[1] < 2 && t >= 950 + boss.stamp[1] * 380) {
            boss.stamp[1]++;
            if (red.exists) bs_syz_spawn_comets(red.x, red.y, 3);
            if (white.exists) bs_syz_spawn_comets(white.x, white.y, 3);
        }
        if (t >= 1950) {
            boss.aux[AUX_SYZ_ALIGN] = 0;
            return true;
        }
        return false;
    }
    if (id == SY_TETHER) {
        // Live plasma tether between two bodies + aimed comet snipes from both ends
        boss.aux[AUX_SYZ_TETHER] = 1.0f;
        int i0 = -1, i1 = -1;
        for (int i = 0; i < 3; i++) {
            if (boss.parts[i].exists && boss.parts[i].kind == PK_BODY) {
                if (i0 < 0) i0 = i;
                else if (i1 < 0) i1 = i;
            }
        }
        if (i0 >= 0 && i1 >= 0 && bs_once(0)) {
            boss.stamp[1] = 0;
            float dx = boss.parts[i1].x - boss.parts[i0].x;
            float dy = boss.parts[i1].y - boss.parts[i0].y;
            float len = bs_max(20.0f, sqrtf(dx * dx + dy * dy));
            bs_hazard(HK_ARM, boss.parts[i0].x, boss.parts[i0].y, bs_atan2(dy, dx), len, 0, 900, 1100);
        }
        if (!boss.mini && i0 >= 0 && i1 >= 0 && t >= 950 && bs_once(2)) {
            float a0 = bs_angle_to(boss.parts[i0].x, boss.parts[i0].y, boss.target_x, boss.target_y);
            float a1 = bs_angle_to(boss.parts[i1].x, boss.parts[i1].y, boss.target_x, boss.target_y);
            bs_shot_at(SF_FAST, boss.parts[i0].x, boss.parts[i0].y, a0, 2.9f);
            bs_shot_at(SF_FAST, boss.parts[i1].x, boss.parts[i1].y, a1, 2.9f);
        }
        if (t >= 2050) {
            boss.aux[AUX_SYZ_TETHER] = 0;
            return true;
        }
        return false;
    }
    if (id == SY_NOVA) {
        // Red Survivor (Supernova): 3 overlapping staggered Nova rings + curving solar flares + comets!
        boss.aux[AUX_SYZ_NOVA] = bs_clamp(t / 2300.0f, 0.0f, 1.0f);
        if (bs_once(0)) boss.stamp[1] = 0;
        if (boss.stamp[1] < 3 && t >= boss.stamp[1] * 650) {
            unsigned k = boss.stamp[1]++;
            float gap = BOSS_PI + (float(k) - 1.0f) * 0.72f;
            BossHazard *h = bs_hazard(HK_RING, red.x, red.y, gap, 24, 0.78f, 750, 1150);
            if (h) h->d = 3.1f;
            bs_syz_spawn_comets(red.x, red.y, 3);
        }
        if (t >= 2450) {
            boss.aux[AUX_SYZ_NOVA] = 0;
            return true;
        }
        return false;
    }
    if (id == SY_SHARDS) {
        // Blue Survivor (Prism Shatter): intersecting cross-beams + 2 staggered 7-shard prismatic fans!
        const BossPart& src = boss.parts[last];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, src.x, src.y, BOSS_PI, 1.6f, 26, 600, 0);
            float a = bs_angle_to(src.x, src.y, boss.target_x, boss.target_y);
            bs_hazard(HK_BEAM, src.x, src.y - 30, a + 0.28f, -0.006f, a - 0.28f, 900, 800);
            bs_hazard(HK_BEAM, src.x, src.y + 30, a - 0.28f, 0.006f, a + 0.28f, 900, 800);
        }
        if (t >= 600 && boss.stamp[1] < 2 && t >= 600 + boss.stamp[1] * 420) {
            unsigned k = boss.stamp[1]++;
            for (int i = -3; i <= 3; i++) {
                float a = BOSS_PI + i * 0.23f + (k ? 0.11f : 0.0f);
                bs_shot_at(SF_SHARD, src.x, src.y, a, 2.5f);
            }
        }
        return t >= 1750;
    }
    if (id == SY_WELL) {
        // White Survivor (Singularity Well): gravity pull + expanding pulsar ring + spiraling comet streams!
        const BossPart& src = boss.parts[last];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            BossHazard *h = bs_hazard(HK_RING, src.x, src.y, BOSS_PI, 20, 0.82f, 750, 1100);
            if (h) h->d = 2.8f;
        }
        if (t >= 650 && boss.stamp[1] < 3 && t >= 650 + boss.stamp[1] * 320) {
            unsigned k = boss.stamp[1]++;
            float twist = (float(k) - 1.0f) * 0.24f;
            for (int j = -1; j <= 1; j++) {
                BossShot *s = bs_shot_at(SF_CURVE, src.x, src.y, BOSS_PI + twist + j * 0.34f, 2.3f);
                if (s) s->turn = 0.01f;
            }
        }
        return t >= 1750;
    }
    if (id == SY_COMET) {
        const BossPart& src = red.exists ? red : boss.parts[last];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(src.x, src.y, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_AIM, src.x, src.y, a, 460, 0, 700, 0);
        }
        if (t >= 700 && bs_once(2)) {
            bs_shot_at(SF_FAST, src.x, src.y, boss.scratch[0], 3.1f);
            bs_shot_at(SF_NEEDLE, src.x, src.y, boss.scratch[0] + 0.24f, 2.3f);
            bs_shot_at(SF_NEEDLE, src.x, src.y, boss.scratch[0] - 0.24f, 2.3f);
        }
        return t >= 1300;
    }
    return true;
}

static void bs_syzygy_circles() {
    for (unsigned i = 0; i < 3; i++) {
        const BossPart& p = boss.parts[i];
        if (p.exists && p.kind == PK_BODY) {
            bs_circle(p.x, p.y, p.r, BC_PART, i, 3);
        }
    }
}
static unsigned bs_syzygy_body(float *out) {
    unsigned n = 0;
    for (unsigned i = 0; i < 3; i++) {
        const BossPart& p = boss.parts[i];
        if (p.exists && p.kind == PK_BODY) {
            bs_guard_body(out, n, p.x, p.y, p.r * 0.85f);
        }
    }
    return n;
}
static void bs_syzygy_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    unsigned sub = laser ? damage * bs_ops().k : damage;
    if (boss.atk == SY_FLARE) sub *= 2; // Exposed 2x during alignment flare
    unsigned deal = min(sub, unsigned(max(0.0f, p.u)));
    p.u = max(0.0f, p.u - float(sub));
    p.hp = int8_t(min(127u, unsigned(p.u / max(1u, unsigned(bs_ops().k)) + 0.999f)));
    if (p.u <= 0.5f) {
        p.exists = false;
        bs_particles(p.x, p.y);
        unsigned last = 0;
        if (bs_syz_alive_count(last) > 0) {
            BossHazard *h = bs_hazard(HK_RING, p.x, p.y, BOSS_PI, 18, 0.88f, 750, 900);
            if (h) h->d = 3.0f;
            bs_syz_spawn_comets(p.x, p.y, boss.mini ? 2 : 4);
        }
    }
    bs_damage(owner, deal ? deal : sub);
}

static const BossOps OPS_SYZYGY = {
    350, 135, 5, 3, {65, 35}, {800, 620, 480},
    bs_syzygy_begin, bs_syzygy_update, bs_syzygy_pick, bs_syzygy_run,
    bs_syzygy_circles, bs_syzygy_body, nullptr, nullptr, bs_syzygy_hit,
};
static const BossOps OPS_BINARY = {
    360, 135, 4, 2, {50, 0}, {1050, 880, 880},
    bs_binary_begin, bs_binary_update, bs_binary_pick, bs_syzygy_run,
    bs_syzygy_circles, bs_syzygy_body, nullptr, nullptr, bs_syzygy_hit,
};
