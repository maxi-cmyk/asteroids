#pragma once
// Act 2 Boss 4: Ironclad (armoured war mech + autonomous funnel network & hyper-blade duel)
// & Mini 4: Bitwing (Crab remnant, iron)

enum {
    AUX_IRON_PLATES = 0, // bitmask of intact armour plates (0..5)
    AUX_IRON_SHIELD = 1, // 1 while advancing shield wall reflects shots
    AUX_IRON_PURGED = 2, // 1 in phase 3 (armour purge, blade)
    AUX_IRON_DASH = 3,   // 0..1 edge-to-edge blade dash progress
    AUX_BIT_ALIVE = 4    // bitmask of intact bits (Bitwing 0..2)
};

static const float IRON_PLATE_OFF[6][2] = {
    {-12, -4},  // 0: chest (frontmost plate)
    {-26, -24}, // 1: near shoulder
    {18, -24},  // 2: far shoulder
    {-16, 24},  // 3: near thigh
    {14, 24},   // 4: far thigh
    {-6, -42},  // 5: helmet
};

static void bs_ironclad_begin() {
    for (unsigned i = 0; i < 6; i++) {
        BossPart& p = boss.parts[i];
        p = {};
        p.exists = true;
        p.kind = PK_ARMOUR;
        p.slot = i;
        p.r = i == 0 ? 18 : 14;
        p.hp = 3;
        p.hp_max = 3;
    }
    // 4 orbiting funnel bit-pods (autonomous formation laser & flanker anchors)
    for (unsigned i = 0; i < 4; i++) {
        BossPart& b = boss.parts[6 + i];
        b = {};
        b.exists = true;
        b.kind = PK_BIT;
        b.slot = i;
        b.r = 10;
    }
    boss.aux[AUX_IRON_PLATES] = 63.0f;
}

static void bs_bitwing_begin() {
    for (unsigned i = 0; i < 3; i++) {
        BossPart& b = boss.parts[i];
        b = {};
        b.exists = true;
        b.kind = PK_BIT;
        b.slot = i;
        b.r = 13;
        b.hp = 3;
        b.hp_max = 3;
    }
    boss.aux[AUX_BIT_ALIVE] = 7.0f;
}

static unsigned bs_iron_plate_mask() {
    unsigned m = 0;
    for (unsigned i = 0; i < 6; i++) {
        if (boss.parts[i].exists && boss.parts[i].kind == PK_ARMOUR) m |= (1u << i);
    }
    boss.aux[AUX_IRON_PLATES] = float(m);
    return m;
}
static unsigned bs_bitwing_mask() {
    unsigned m = 0;
    for (unsigned i = 0; i < 3; i++) {
        if (boss.parts[i].exists && boss.parts[i].kind == PK_BIT) m |= (1u << i);
    }
    boss.aux[AUX_BIT_ALIVE] = float(m);
    return m;
}

static void bs_ironclad_update() {
    bs_iron_plate_mask();
    float t = bs_since(boss.born) * (boss.phase >= 3 ? 0.0031f : 0.0024f);
    for (unsigned i = 0; i < 6; i++) {
        BossPart& p = boss.parts[i];
        if (!p.exists) continue;
        p.x = boss.x + IRON_PLATE_OFF[i][0];
        p.y = boss.y + IRON_PLATE_OFF[i][1];
    }
    bool flanking = boss.aux[AUX_IRON_SHIELD] > 0.5f || boss.atk == IR_FUNNELS;
    for (unsigned i = 0; i < 4; i++) {
        BossPart& b = boss.parts[6 + i];
        if (!b.exists) continue;
        if (flanking) {
            // Flanking diamond formation around midfield
            static const float fx[4] = {-95.0f, -95.0f, -45.0f, -45.0f};
            static const float fy[4] = {-68.0f, 68.0f, -42.0f, 42.0f};
            b.x = bs_step_toward(b.x, bs_clamp(boss.x + fx[i], 170.0f, float(SCREEN_W - 22)), 3.2f);
            b.y = bs_step_toward(b.y, bs_clamp(boss.y + fy[i], 28.0f, float(SCREEN_H - 28)), 3.2f);
        } else {
            float a = t + i * (TWO_PI * 0.25f);
            b.x = bs_clamp(boss.x + cosf(a) * 66.0f, 180.0f, float(SCREEN_W - 20));
            b.y = bs_clamp(boss.y + sinf(a) * 56.0f, 26.0f, float(SCREEN_H - 26));
        }
    }
}
static void bs_bitwing_update() {
    bs_bitwing_mask();
    float t = bs_since(boss.born) * 0.0024f;
    for (unsigned i = 0; i < 3; i++) {
        BossPart& b = boss.parts[i];
        if (!b.exists) continue;
        float a = t + i * (TWO_PI / 3.0f);
        b.x = boss.x + cosf(a) * 44.0f;
        b.y = boss.y + sinf(a) * 34.0f;
    }
}

static void bs_ironclad_phase(unsigned phase) {
    if (phase >= 3 && boss.aux[AUX_IRON_PURGED] < 0.5f) {
        boss.aux[AUX_IRON_PURGED] = 1.0f;
        boss.aux[AUX_IRON_SHIELD] = 0.0f;
        for (unsigned i = 0; i < 6; i++) {
            if (boss.parts[i].exists && boss.parts[i].kind == PK_ARMOUR) {
                bs_particles(boss.parts[i].x, boss.parts[i].y);
                boss.parts[i].exists = false;
            }
        }
        bs_iron_plate_mask();
        // Armour Purge radial iron-shard burst!
        bs_burst(boss.x, boss.y, 10, 2.3f, 0.15f);
    }
}

static int bs_ironclad_pick() {
    if (boss.phase >= 3) {
        static const int s3[4] = {IR_DASH, IR_FUNNELS, IR_SWEEP, IR_POUND};
        return s3[boss.seq++ % 4];
    }
    if (boss.phase >= 2) {
        static const int s2[5] = {IR_RIFLE, IR_FUNNELS, IR_DASH, IR_MISSILES, IR_SHIELD};
        return s2[boss.seq++ % 5];
    }
    static const int s1[4] = {IR_RIFLE, IR_FUNNELS, IR_MISSILES, IR_SHIELD};
    return s1[boss.seq++ % 4];
}
static int bs_bitwing_pick() {
    return bs_bitwing_mask() ? ((boss.seq++ & 1) ? IR_FUNNELS : IR_RIFLE) : IR_RIFLE;
}

static bool bs_ironclad_run(int id, unsigned long t) {
    bool hard = !boss.mini && boss.phase >= 2;
    if (id == IR_RIFLE) {
        // 3-round Beam Rifle bursts + flanking funnel support bolts!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(boss.x - 24, boss.y, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_AIM, boss.x - 24, boss.y, a, 460, 0, 580, 0);
        }
        if (t >= 580 && boss.stamp[1] < 3 && t >= 580 + boss.stamp[1] * 170) {
            unsigned k = boss.stamp[1]++;
            float a = boss.scratch[0];
            bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a, 3.1f);
            if (!boss.mini) {
                bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a - 0.15f, 2.9f);
                bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a + 0.15f, 2.9f);
                if (k == 1) {
                    const BossPart& b = boss.parts[6 + (boss.seq % 4)];
                    float fa = bs_angle_to(b.x, b.y, boss.target_x, boss.target_y);
                    bs_shot_at(SF_NEEDLE, b.x, b.y, fa, 3.0f);
                }
            }
        }
        return t >= 1250;
    }
    if (id == IR_MISSILES) {
        // Shoulder micro-missile salvo + aimed rifle pressure
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_TELL, boss.target_x, boss.target_y, 0, 0, 18, 650, 0);
        }
        unsigned count = (boss.parts[1].exists ? 2u : 1u) + (boss.parts[2].exists ? 2u : 1u) + (hard ? 1u : 0u);
        if (t >= 650 && boss.stamp[1] < count && t >= 650 + boss.stamp[1] * 150) {
            unsigned k = boss.stamp[1]++;
            float a = BOSS_PI + (float(k) - float(count - 1) * 0.5f) * 0.34f;
            BossShot *s = bs_shot_at(SF_MISSILE, boss.x, boss.y - 24, a, 2.2f, 1, 4000);
            if (s) s->turn = 0.048f;
        }
        return t >= 1500;
    }
    if (id == IR_SHIELD) {
        // Advancing Aegis Shield: pushes forward 65 px while funnels fire flanking cross-bolts!
        boss.aux[AUX_IRON_SHIELD] = t < 1750 ? 1.0f : 0.0f;
        if (t < 1750) {
            float u = sinf((float(t) / 1750.0f) * BOSS_PI);
            boss.x = boss.home_x - u * 65.0f;
        }
        if (bs_once(0)) boss.stamp[1] = 0;
        if (t >= 500 && boss.stamp[1] < 2 && t >= 500 + boss.stamp[1] * 550) {
            boss.stamp[1]++;
            for (unsigned i = 0; i < 2; i++) {
                const BossPart& b = boss.parts[6 + i];
                float fa = bs_angle_to(b.x, b.y, boss.target_x, boss.target_y);
                bs_shot_at(SF_BOLT, b.x, b.y, fa, 2.6f);
            }
        }
        return t >= 1850;
    }
    if (id == IR_FUNNELS) {
        // Funnel Web: 2-3 intersecting crimson crossfire beams + aimed rifle shot!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            unsigned base = boss.mini ? 0u : 6u;
            const BossPart& b0 = boss.parts[base];
            const BossPart& b1 = boss.parts[base + 1];
            float y0 = bs_clamp(boss.target_y - 38.0f, 32.0f, float(SCREEN_H - 32));
            float y1 = bs_clamp(boss.target_y + 38.0f, 32.0f, float(SCREEN_H - 32));
            float a0 = bs_angle_to(b0.x, b0.y, 40.0f, y1);
            float a1 = bs_angle_to(b1.x, b1.y, 40.0f, y0);
            bs_hazard(HK_BEAM, b0.x, b0.y, a0, 0, a0, 900, 750);
            bs_hazard(HK_BEAM, b1.x, b1.y, a1, 0, a1, 900, 750);
            if (!boss.mini && boss.phase >= 2) {
                const BossPart& b2 = boss.parts[base + 2];
                float a2 = bs_angle_to(b2.x, b2.y, boss.target_x, boss.target_y);
                bs_hazard(HK_BEAM, b2.x, b2.y, a2, 0, a2, 900, 750);
            }
        }
        if (!boss.mini && t >= 950 && bs_once(2)) {
            float a = bs_angle_to(boss.x - 24, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_NEEDLE, boss.x - 24, boss.y, a - 0.12f, 3.0f);
            bs_shot_at(SF_NEEDLE, boss.x - 24, boss.y, a + 0.12f, 3.0f);
        }
        return t >= 1750;
    }
    if (id == IR_DASH) {
        // Zig-Zag Beam-Saber Dash: 1 dash in P1, 2 in P2, 3 rapid zig-zag dashes in P3 with trailing sparks!
        unsigned count = boss.phase >= 3 ? 3u : (boss.phase >= 2 ? 2u : 1u);
        const unsigned long stride = 1350;
        if (bs_once(0)) boss.stamp[1] = 0;
        if (boss.stamp[1] < count && t >= boss.stamp[1] * stride) {
            unsigned k = boss.stamp[1]++;
            float y = bs_clamp(boss.target_y + (k == 1 ? -38.0f : k == 2 ? 38.0f : 0.0f), 42.0f, float(SCREEN_H - 42));
            boss.scratch[k] = y;
            bs_hazard(HK_LANE, float(SCREEN_W - 10), y, BOSS_PI, float(SCREEN_W), 16, 900, 480);
        }
        unsigned active_k = t / stride;
        unsigned long local = t % stride;
        if (active_k < count && local >= 900 && local < 1350) {
            float u = float(local - 900) / 450.0f;
            boss.aux[AUX_IRON_DASH] = u;
            boss.x = boss.home_x - sinf(u * BOSS_PI) * 265.0f;
            boss.y = boss.scratch[active_k];
            if (local >= 1060 && local < 1085) {
                bs_shot_at(SF_SHARD, boss.x, boss.y, BOSS_PI * 0.5f, 2.0f);
                bs_shot_at(SF_SHARD, boss.x, boss.y, -BOSS_PI * 0.5f, 2.0f);
            }
        } else {
            boss.aux[AUX_IRON_DASH] = 0;
        }
        return t >= count * stride + 120;
    }
    if (id == IR_SWEEP) {
        // 9-shard wide crescent arc + intersecting funnel bolts!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, boss.x - 28, boss.y, BOSS_PI, 2.0f, 48, 600, 0);
        }
        if (t >= 600 && boss.stamp[1] < 2 && t >= 600 + boss.stamp[1] * 360) {
            unsigned k = boss.stamp[1]++;
            for (int i = -4; i <= 4; i++) {
                bs_shot_at(SF_SHARD, boss.x - 28, boss.y, BOSS_PI + i * 0.22f + (k ? 0.1f : 0.0f), 2.65f);
            }
        }
        return t >= 1350;
    }
    if (id == IR_POUND) {
        // Expanding shock-ring + 8-way radial iron-shard burst!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            BossHazard *h = bs_hazard(HK_RING, boss.x, boss.y, BOSS_PI, 26, 0.8f, 750, 1100);
            if (h) h->d = 3.3f;
        }
        if (t >= 750 && bs_once(2)) {
            bs_burst(boss.x, boss.y, 10, 2.3f, 0.2f);
        }
        return t >= 1750;
    }
    return true;
}

static void bs_ironclad_circles() {
    if (boss.aux[AUX_IRON_SHIELD] > 0.5f) {
        bs_circle(boss.x - 36, boss.y + 4, 28, BC_DEFLECT, 0, 3);
    }
    for (unsigned i = 0; i < 6; i++) {
        const BossPart& p = boss.parts[i];
        if (p.exists && p.kind == PK_ARMOUR) bs_circle(p.x, p.y, p.r, BC_PART, i, 3);
    }
    unsigned m = bs_iron_plate_mask();
    if (m != 63u || boss.aux[AUX_IRON_PURGED] > 0.5f) {
        bs_circle(boss.x, boss.y - 4, 24, BC_CORE, 0, 3);
    } else {
        bs_circle(boss.x + 6, boss.y - 4, 14, BC_BLOCK, 0, 1);
    }
}
static unsigned bs_ironclad_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 34);
    return n;
}
static unsigned bs_ironclad_soak(unsigned damage, bool laser) {
    if (laser) return damage;
    bool chest_intact = boss.parts[0].exists && boss.parts[0].kind == PK_ARMOUR;
    return chest_intact ? max(1u, damage / 2) : damage;
}
static void bs_ironclad_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    if (p.kind == PK_ARMOUR || p.kind == PK_BIT) {
        if (laser || p.hp <= int(damage)) {
            p.hp = 0;
            p.exists = false;
            bs_particles(p.x, p.y);
            // Breaking a plate triggers a reactive spark burst!
            if (!boss.mini) {
                for (int k = -1; k <= 1; k++) bs_shot_at(SF_SHARD, p.x, p.y, BOSS_PI + k * 0.35f, 2.3f);
            }
            bs_damage(owner, bs_ops().k * 2);
        } else {
            p.hp -= int8_t(damage);
            boss.flash_until = game_ms + 60;
        }
    }
}

static void bs_bitwing_circles() {
    unsigned alive = 0;
    for (unsigned i = 0; i < 3; i++) {
        const BossPart& b = boss.parts[i];
        if (b.exists && b.kind == PK_BIT) {
            bs_circle(b.x, b.y, b.r, BC_PART, i, 3);
            alive++;
        }
    }
    if (alive == 0) {
        bs_circle(boss.x, boss.y, 22, BC_CORE, 0, 3);
    } else {
        bs_circle(boss.x, boss.y, 22, BC_BLOCK, 0, 1);
        bs_circle(boss.x, boss.y, 18, BC_CORE, 0, 2);
    }
}
static unsigned bs_bitwing_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 20);
    return n;
}

static const BossOps OPS_IRONCLAD = {
    364, 142, 5, 3, {60, 35}, {760, 580, 440},
    bs_ironclad_begin, bs_ironclad_update, bs_ironclad_pick, bs_ironclad_run,
    bs_ironclad_circles, bs_ironclad_body, bs_ironclad_phase, bs_ironclad_soak, bs_ironclad_hit,
};
static const BossOps OPS_BITWING = {
    364, 136, 4, 1, {0, 0}, {980, 860, 860},
    bs_bitwing_begin, bs_bitwing_update, bs_bitwing_pick, bs_ironclad_run,
    bs_bitwing_circles, bs_bitwing_body, nullptr, nullptr, bs_ironclad_hit,
};
