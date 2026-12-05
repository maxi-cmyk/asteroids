#pragma once
// Act 2 Boss 6: Arbiter (Living Tribunal three-faced judge — Zodiarch+ final boss)
// & Mini 6: Bailiff (Einstein ring, magnet)
//
// Architecture:
//   - Autonomous Sovereign Constructs (parts[3..5], PK_ORB): up to 1 in P1, 2 in P2, 3 in P3
//     (Wrath Brand, Law Pillar, Mercy Censer) acting independently while Arbiter attacks.
//   - 3-Face Sovereign Stance Cycle (Wrath / Law / Mercy) in P1-P2 with orbiting Absolution
//     Seals (parts[6..7], PK_STAR) during Mercy: breaking a Seal shatters Mercy early and
//     opens a 3 s 2x Conviction Window on Arbiter's chest singularity.
//   - Phase 3 Triumvirate Split (<=35% HP): 3 independent floating hooded heads (parts[0..2])
//     swooping and coordinating 2-head combos; last head standing enters Omnipotent Verdict.

enum {
    AUX_ARB_FACE = 0,     // 0 Wrath (red), 1 Law (cyan), 2 Mercy (gold)
    AUX_ARB_SPLIT = 1,    // 1 in phase 3 (3 floating hooded heads)
    AUX_ARB_CONTEMPT = 2, // contempt weight added by shooting Mercy before P3
    AUX_ARB_TILT = 3,     // -1..+1 scales tilt direction
    AUX_ARB_PULL = 4,     // 1 while scales pull is active
    AUX_BAIL_WRATH = 5,   // 0 Calm (hurtable), 1 Wrath (deflects)
    AUX_ARB_CONVICT = 6,  // 1 during 3 s 2x Conviction Window after breaking a Mercy Seal
    AUX_ARB_VERDICT = 7,  // 1 during Omnipotent Verdict (last head / <=15% HP)
    AUX_ARB_SUMMON_MS = 8,// ms countdown to next Sovereign Construct summon
    AUX_ARB_SUPPORT_MS = 9,// ms countdown to next P3 off-head support fire
    AUX_ARB_CONVICT_MS = 10,// remaining ms of Conviction Window
    AUX_ARB_RETAL_MS = 11   // cooldown ms for Mercy retaliation bolt
};

static bool bs_arb_is_verdict() {
    if (boss.aux[AUX_ARB_VERDICT] > 0.5f) return true;
    return boss.health * 100 <= boss.maximum * 15;
}

static unsigned bs_arb_construct_limit() {
    if (boss.aux[AUX_ARB_SPLIT] > 0.5f) return bs_arb_is_verdict() ? 3u : 2u;
    return boss.phase >= 2 ? 2u : 1u;
}

static void bs_arb_clear_seals() {
    for (unsigned i = 6; i < 8; i++) boss.parts[i].exists = false;
}

static void bs_arb_spawn_seals() {
    for (unsigned i = 0; i < 2; i++) {
        BossPart& s = boss.parts[6 + i];
        s = {};
        s.exists = true;
        s.kind = PK_STAR;
        s.slot = i;
        s.r = 15;
        s.hp = 3;
        s.hp_max = 3;
        s.u = 3.0f;
    }
}

static void bs_arb_spawn_construct(unsigned type) {
    unsigned active = 0;
    int free_slot = -1;
    for (unsigned i = 3; i < 6; i++) {
        if (boss.parts[i].exists && boss.parts[i].kind == PK_ORB) active++;
        else if (free_slot < 0) free_slot = int(i);
    }
    if (active >= bs_arb_construct_limit() || free_slot < 0) return;
    BossPart& c = boss.parts[free_slot];
    c = {};
    c.exists = true;
    c.kind = PK_ORB;
    c.slot = type % 3; // 0 Wrath Brand, 1 Law Pillar, 2 Mercy Censer
    c.r = 15;
    c.hp = 3;
    c.hp_max = 3;
    c.u = 0.0f; // age ms
    c.v = 0.0f; // beat counter
    float tx = (c.slot == 0) ? bs_clamp(boss.target_x + 95.0f, 160.0f, 330.0f)
               : (c.slot == 1) ? 260.0f + float(free_slot - 3) * 34.0f
                               : 295.0f;
    float ty = (c.slot == 0) ? bs_clamp(boss.target_y, 52.0f, float(SCREEN_H - 52))
               : (c.slot == 1) ? bs_clamp(boss.target_y + (free_slot == 3 ? -42.0f : 42.0f), 46.0f, float(SCREEN_H - 46))
                               : (free_slot % 2 ? 78.0f : 192.0f);
    c.x = tx;
    c.y = ty;
    c.ang = (c.slot == 2) ? (ty < 135.0f ? 0.55f : -0.55f) : 0.0f;
}

static void bs_arbiter_begin() {
    boss.aux[AUX_ARB_FACE] = 1.0f; // Opens on Law (Necessity)
    boss.aux[AUX_ARB_CONVICT] = 0.0f;
    boss.aux[AUX_ARB_VERDICT] = 0.0f;
    boss.aux[AUX_ARB_SUMMON_MS] = 3200.0f;
    boss.aux[AUX_ARB_SUPPORT_MS] = 2600.0f;
    boss.aux[AUX_ARB_CONVICT_MS] = 0.0f;
    boss.stamp[4] = game_ms + 9000;
}

static void bs_bailiff_begin() {
    boss.aux[AUX_BAIL_WRATH] = 0.0f;
    boss.stamp[4] = game_ms + 4500;
}

static void bs_arbiter_phase(unsigned phase) {
    if (phase >= 3 && boss.aux[AUX_ARB_SPLIT] < 0.5f) {
        boss.aux[AUX_ARB_SPLIT] = 1.0f;
        boss.aux[AUX_ARB_CONVICT] = 0.0f;
        bs_arb_clear_seals();
        unsigned each = max(1u, boss.health / 3);
        unsigned rem = boss.health > each * 2 ? boss.health - each * 2 : 1u;
        unsigned hps[3] = {each, each, rem};
        for (unsigned i = 0; i < 3; i++) {
            BossPart& h = boss.parts[i];
            h = {};
            h.exists = true;
            h.kind = PK_HEAD;
            h.slot = i; // 0 Wrath, 1 Law, 2 Mercy
            h.r = 22;
            h.u = float(hps[i]);
            h.hp = int8_t(min(127u, hps[i]));
            h.hp_max = h.hp;
        }
        // Celebratory Triumvirate shockwave
        BossHazard *hz = bs_hazard(HK_RING, boss.x, boss.y, BOSS_PI, 24, 0.85f, 750, 1000);
        if (hz) hz->d = 3.0f;
    }
}

static void bs_arb_tick_constructs() {
    for (unsigned i = 3; i < 6; i++) {
        BossPart& c = boss.parts[i];
        if (!c.exists || c.kind != PK_ORB) continue;
        c.u += float(FRAME_TIME_MS);
        unsigned long age = unsigned(c.u);
        if (c.slot == 0) {
            // Wrath Brand: tracks gently, fires 2 aimed cross-needle bursts, then detonates in a ring.
            if (age < 1200) {
                c.x = bs_step_toward(c.x, bs_clamp(boss.target_x + 115.0f, 150.0f, 340.0f), 0.9f);
                c.y = bs_step_toward(c.y, bs_clamp(boss.target_y, 44.0f, float(SCREEN_H - 44)), 1.1f);
            }
            if (age >= 1100 && c.v < 1.0f) {
                c.v = 1.0f;
                float a = bs_angle_to(c.x, c.y, boss.target_x, boss.target_y);
                for (int k = 0; k < 4; k++) bs_shot_at(SF_NEEDLE, c.x, c.y, a + k * (BOSS_PI * 0.5f), 2.5f);
            } else if (age >= 2400 && c.v < 2.0f) {
                c.v = 2.0f;
                float a = bs_angle_to(c.x, c.y, boss.target_x, boss.target_y) + 0.35f;
                for (int k = 0; k < 4; k++) bs_shot_at(SF_NEEDLE, c.x, c.y, a + k * (BOSS_PI * 0.5f), 2.7f);
            } else if (age >= 3600 && c.v < 3.0f) {
                c.v = 3.0f;
                BossHazard *h = bs_hazard(HK_RING, c.x, c.y, BOSS_PI, 16, 0.9f, 750, 900);
                if (h) h->d = 2.6f;
            }
            if (age >= 4700) {
                bs_particles(c.x, c.y);
                c.exists = false;
            }
        } else if (c.slot == 1) {
            // Law Pillar: projects a pulsing containment lane across the arena, then fires twin edge bolts.
            if (age >= 700 && c.v < 1.0f) {
                c.v = 1.0f;
                bs_hazard(HK_LANE, float(SCREEN_W - 16), c.y, BOSS_PI, float(SCREEN_W - 16), 10, 900, 900);
            } else if (age >= 2200 && c.v < 2.0f) {
                c.v = 2.0f;
                bs_shot_at(SF_BOLT, c.x, c.y - 16, BOSS_PI, 2.5f);
                bs_shot_at(SF_BOLT, c.x, c.y + 16, BOSS_PI, 2.5f);
            }
            if (age >= 4400) {
                bs_particles(c.x, c.y);
                c.exists = false;
            }
        } else {
            // Mercy Censer: drifts vertically emitting spiral curtains; player can shoot it to clear.
            c.y += c.ang;
            if (c.y < 44.0f) { c.y = 44.0f; c.ang = fabsf(c.ang); }
            if (c.y > float(SCREEN_H - 44)) { c.y = float(SCREEN_H - 44); c.ang = -fabsf(c.ang); }
            unsigned beat = age / 950;
            if (beat > unsigned(c.v) && beat <= 5) {
                c.v = float(beat);
                float base_a = BOSS_PI + float(beat) * 0.42f;
                for (int k = -1; k <= 1; k++) {
                    bs_shot_at(SF_PELLET, c.x, c.y, base_a + k * 0.35f, 1.55f);
                }
            }
            if (age >= 5600) {
                bs_particles(c.x, c.y);
                c.exists = false;
            }
        }
    }
}

static void bs_arbiter_update() {
    if (boss.phase == 0) return;
    if (bs_arb_is_verdict()) boss.aux[AUX_ARB_VERDICT] = 1.0f;
    if (boss.aux[AUX_ARB_CONVICT] > 0.5f) {
        boss.aux[AUX_ARB_CONVICT_MS] -= float(FRAME_TIME_MS);
        if (boss.aux[AUX_ARB_CONVICT_MS] <= 0.0f) {
            boss.aux[AUX_ARB_CONVICT] = 0.0f;
            boss.aux[AUX_ARB_CONVICT_MS] = 0.0f;
        }
    }

    if (boss.aux[AUX_ARB_RETAL_MS] > 0.0f) {
        boss.aux[AUX_ARB_RETAL_MS] = max(0.0f, boss.aux[AUX_ARB_RETAL_MS] - float(FRAME_TIME_MS));
    }
    // Autonomous Sovereign Constructs tick every frame alongside Arbiter's main attacks.
    bs_arb_tick_constructs();
    float summon_cd = bs_arb_is_verdict() ? 3200.0f : (boss.phase >= 2 ? 4200.0f : 5800.0f);
    boss.aux[AUX_ARB_SUMMON_MS] -= float(FRAME_TIME_MS);
    if (boss.aux[AUX_ARB_SUMMON_MS] <= 0.0f) {
        boss.aux[AUX_ARB_SUMMON_MS] = summon_cd;
        unsigned face = unsigned(boss.aux[AUX_ARB_FACE]);
        bs_arb_spawn_construct((face + boss.seq) % 3);
    }

    if (boss.aux[AUX_ARB_SPLIT] < 0.5f) {
        // Stance rotation (9 s in P1, 7 s in P2)
        unsigned long period = boss.phase >= 2 ? 7000UL : 9000UL;
        if (game_ms >= boss.stamp[4]) {
            boss.stamp[4] = game_ms + period;
            unsigned cur = unsigned(boss.aux[AUX_ARB_FACE]);
            unsigned nxt = (cur + 1) % 3;
            boss.aux[AUX_ARB_FACE] = float(nxt);
            boss.aux[AUX_ARB_TILT] = (nxt == 0) ? 1.0f : (nxt == 1 ? -1.0f : 0.4f);
            if (nxt == 2) bs_arb_spawn_seals();
            else bs_arb_clear_seals();
        }
        // Orbiting Absolution Seals during Mercy
        float st = bs_since(boss.born) * 0.0032f;
        for (unsigned i = 0; i < 2; i++) {
            BossPart& s = boss.parts[6 + i];
            if (!s.exists) continue;
            float a = st + i * BOSS_PI;
            s.x = bs_clamp(boss.x - 30.0f + cosf(a) * 50.0f, 220.0f, float(SCREEN_W - 24));
            s.y = bs_clamp(boss.y - 16.0f + sinf(a) * 62.0f, 32.0f, float(SCREEN_H - 32));
        }
    } else {
        // Phase 3 Triumvirate: 3 independent swooping hooded heads
        unsigned alive = 0;
        for (unsigned i = 0; i < 3; i++) if (boss.parts[i].exists) alive++;
        if (alive <= 1) boss.aux[AUX_ARB_VERDICT] = 1.0f;
        float spd = boss.aux[AUX_ARB_VERDICT] > 0.5f ? 0.0029f : 0.0021f;
        float t = bs_since(boss.born) * spd;
        for (unsigned i = 0; i < 3; i++) {
            BossPart& h = boss.parts[i];
            if (!h.exists) continue;
            float a = t + i * (TWO_PI / 3.0f);
            float rx = boss.aux[AUX_ARB_VERDICT] > 0.5f ? 82.0f : 64.0f;
            float ry = boss.aux[AUX_ARB_VERDICT] > 0.5f ? 78.0f : 68.0f;
            h.x = bs_clamp(boss.home_x - 24.0f + cosf(a) * rx, 225.0f, float(SCREEN_W - 26));
            h.y = bs_clamp(boss.home_y + sinf(a * 1.25f) * ry, 34.0f, float(SCREEN_H - 34));
        }
        // Coordinated 2-head support fire: a non-primary living head fires aimed needles/curtains
        boss.aux[AUX_ARB_SUPPORT_MS] -= float(FRAME_TIME_MS);
        if (alive >= 2 && boss.aux[AUX_ARB_SUPPORT_MS] <= 0.0f) {
            boss.aux[AUX_ARB_SUPPORT_MS] = 2100.0f;
            unsigned pick = (boss.seq + 1) % 3;
            for (unsigned k = 0; k < 3; k++) {
                const BossPart& h = boss.parts[(pick + k) % 3];
                if (!h.exists) continue;
                float a = bs_angle_to(h.x, h.y, boss.target_x, boss.target_y);
                bs_shot_at(SF_NEEDLE, h.x, h.y, a - 0.14f, 2.7f);
                bs_shot_at(SF_NEEDLE, h.x, h.y, a + 0.14f, 2.7f);
                break;
            }
        }
    }

    // Scales gravity pull (off under calm forces)
    if (boss.aux[AUX_ARB_PULL] > 0.5f && !boss_assist_calm) {
        float dir = boss.aux[AUX_ARB_TILT] >= 0 ? 1.0f : -1.0f;
        float strength = 0.55f + min(0.65f, boss.aux[AUX_ARB_CONTEMPT] * 0.14f);
        for (unsigned p = 0; p < boss_hull_n; p++) {
            if (!bs_alive(p)) continue;
            boss_hulls[p]->position_y = bs_clamp(boss_hulls[p]->position_y + dir * strength, 14.0f, float(SCREEN_H - 14));
        }
    }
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

static int bs_arbiter_pick() {
    if (boss.aux[AUX_ARB_SPLIT] > 0.5f) {
        int opts[5];
        int n = 0;
        if (boss.parts[0].exists) { opts[n++] = AR_GAVEL; opts[n++] = AR_FURY; }
        if (boss.parts[1].exists) { opts[n++] = AR_CELL; opts[n++] = AR_SENTENCE; }
        if (boss.parts[2].exists) opts[n++] = AR_PARDON;
        opts[n++] = AR_SCALES;
        return opts[boss.seq++ % n];
    }
    unsigned face = unsigned(boss.aux[AUX_ARB_FACE]);
    if (boss.seq % 3 == 2) {
        boss.seq++;
        return AR_SCALES;
    }
    bool alt = (boss.seq++ & 1) != 0;
    if (face == 0) return alt ? AR_GAVEL : AR_FURY;
    if (face == 1) return alt ? AR_CELL : AR_SENTENCE;
    return alt ? AR_PARDON : AR_ABSOLUTION;
}

static int bs_bailiff_pick() {
    return boss.aux[AUX_BAIL_WRATH] > 0.5f ? AR_GAVEL : AR_SCALES;
}

static bool bs_arbiter_run(int id, unsigned long t) {
    bool hard = !boss.mini && (boss.phase >= 2 || bs_arb_is_verdict());
    if (id == AR_GAVEL) {
        // Triple staggered Gavel Slams + crimson shoulder bolts
        unsigned slams = boss.mini ? 1u : (hard ? 3u : 2u);
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            boss.scratch[0] = bs_clamp(boss.target_y, 44.0f, float(SCREEN_H - 44));
        }
        if (boss.stamp[1] < slams && t >= boss.stamp[1] * 480) {
            unsigned k = boss.stamp[1]++;
            float off = (k == 0) ? 0.0f : (k == 1 ? -46.0f : 46.0f);
            float y = bs_clamp(boss.scratch[0] + off, 28.0f, float(SCREEN_H - 28));
            bs_hazard(HK_LANE, float(SCREEN_W - 10), y, BOSS_PI, float(SCREEN_W), 14, 900, 650);
            if (!boss.mini && k > 0) {
                float a = bs_angle_to(boss.x - 24, boss.y, boss.target_x, boss.target_y);
                bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a - 0.18f, 2.5f);
                bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a + 0.18f, 2.5f);
            }
        }
        return t >= 1550 + (slams - 1) * 480;
    }
    if (id == AR_FURY) {
        // Counter-rotating double helix bolt waves + aimed needles cutting the center
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, boss.x - 24, boss.y, BOSS_PI, 1.8f, 32, 650, 0);
        }
        unsigned waves = hard ? 4u : 3u;
        if (t >= 650 && boss.stamp[1] < waves && t >= 650 + boss.stamp[1] * 240) {
            unsigned k = boss.stamp[1]++;
            float twist = (k & 1) ? 0.14f : -0.14f;
            for (int i = -3; i <= 3; i++) {
                BossShot *s = bs_shot_at(SF_CURVE, boss.x - 24, boss.y, BOSS_PI + i * 0.22f + twist, 2.35f);
                if (s) s->turn = (k & 1) ? 0.011f : -0.011f;
            }
            float aim = bs_angle_to(boss.x - 24, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_NEEDLE, boss.x - 24, boss.y, aim, 3.2f);
        }
        return t >= 650 + waves * 240 + 350;
    }
    if (id == AR_CELL) {
        // Shifting Tribunal Cell: 2 horizontal framing lanes + aimed needles & curving bolts down the corridor
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float cy = bs_clamp(boss.target_y, 68.0f, float(SCREEN_H - 68));
            boss.scratch[0] = cy;
            bs_hazard(HK_LANE, float(SCREEN_W - 14), cy - 40, BOSS_PI, float(SCREEN_W - 14), 10, 900, 1100);
            bs_hazard(HK_LANE, float(SCREEN_W - 14), cy + 40, BOSS_PI, float(SCREEN_W - 14), 10, 900, 1100);
        }
        if (t >= 950 && boss.stamp[1] < (hard ? 3u : 2u) && t >= 950 + boss.stamp[1] * 340) {
            unsigned k = boss.stamp[1]++;
            float cy = boss.scratch[0];
            float y = cy + ((k & 1) ? -14.0f : 14.0f);
            bs_shot_at(SF_NEEDLE, boss.x - 24, y, BOSS_PI, 3.1f);
            BossShot *c = bs_shot_at(SF_CURVE, boss.x - 24, cy, BOSS_PI + ((k & 1) ? 0.16f : -0.16f), 2.1f);
            if (c) c->turn = (k & 1) ? -0.008f : 0.008f;
        }
        return t >= 2050;
    }
    if (id == AR_SENTENCE) {
        // Aimed 5-needle fan + sweeping cyan Law laser forcing vertical movement
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(boss.x - 20, boss.y, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_AIM, boss.x - 20, boss.y, a, 460, 0, 700, 0);
            float sweep = hard ? 0.72f : 0.56f;
            bs_hazard(HK_BEAM, boss.x - 20, boss.y - 36, a - sweep * 0.5f, 0.009f, a + sweep * 0.5f, 900, 900);
        }
        if (t >= 700 && boss.stamp[1] < 3 && t >= 700 + boss.stamp[1] * 260) {
            unsigned k = boss.stamp[1]++;
            float a = boss.scratch[0] + (float(k) - 1.0f) * 0.12f;
            for (int i = -1; i <= 1; i++) {
                bs_shot_at(SF_NEEDLE, boss.x - 20, boss.y, a + i * 0.16f, 3.0f);
            }
        }
        return t >= 1850;
    }
    if (id == AR_PARDON) {
        // Staggered dual golden pellet curtains with offset gaps + summon a Construct
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, boss.x - 24, boss.y, BOSS_PI, 2.0f, 32, 650, 0);
            bs_arb_spawn_construct(2);
        }
        if (t >= 650 && boss.stamp[1] < (hard ? 3u : 2u) && t >= 650 + boss.stamp[1] * 320) {
            unsigned k = boss.stamp[1]++;
            float shift = (k & 1) ? 0.11f : 0.0f;
            for (int i = -4; i <= 4; i++) {
                bs_shot_at(SF_PELLET, boss.x - 24, boss.y, BOSS_PI + i * 0.21f + shift, 1.65f + k * 0.15f);
            }
        }
        return t >= 1550;
    }
    if (id == AR_ABSOLUTION) {
        // Twin shootable Absolution orbs + expanding golden ring with safe gap
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_shot_at(SF_FIREBALL, boss.x - 48, boss.y - 34, BOSS_PI - 0.08f, 0.85f, 0, 2600);
            bs_shot_at(SF_FIREBALL, boss.x - 48, boss.y + 34, BOSS_PI + 0.08f, 0.85f, 0, 2600);
            BossHazard *hz = bs_hazard(HK_RING, boss.x - 16, boss.y, BOSS_PI, 22, 0.82f, 750, 1100);
            if (hz) hz->d = 2.9f;
        }
        return t >= 1750;
    }
    if (id == AR_SCALES) {
        // Overlapping Scales gravity pull (flips mid-attack in P2/P3!) + curving arcs + pulled-wall gavel lane
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float dir = (boss.seq & 1) ? 1.0f : -1.0f;
            boss.aux[AUX_ARB_TILT] = dir;
            bs_hazard(HK_PULL, boss.x, boss.y, dir > 0 ? BOSS_PI * 0.5f : -BOSS_PI * 0.5f, 0, 0, 850, 1750);
            if (!boss.mini) {
                float wall_y = dir > 0 ? float(SCREEN_H - 28) : 28.0f;
                bs_hazard(HK_LANE, float(SCREEN_W - 10), wall_y, BOSS_PI, float(SCREEN_W), 14, 900, 950);
            }
        }
        boss.aux[AUX_ARB_PULL] = (t >= 850 && t < 2600) ? 1.0f : 0.0f;
        if (hard && t >= 1700 && bs_once(3)) {
            boss.aux[AUX_ARB_TILT] = -boss.aux[AUX_ARB_TILT];
        }
        if (t >= 900 && boss.stamp[1] < (boss.mini ? 1u : (hard ? 3u : 2u)) && t >= 900 + boss.stamp[1] * 480) {
            boss.stamp[1]++;
            for (int k = -2; k <= 2; k++) {
                BossShot *s = bs_shot_at(SF_CURVE, boss.x - 20, boss.y + k * 16.0f, BOSS_PI + k * 0.14f, 2.0f);
                if (s) s->turn = (k >= 0 ? -0.011f : 0.011f);
            }
        }
        if (t >= 2650) {
            boss.aux[AUX_ARB_PULL] = 0.0f;
            return true;
        }
        return false;
    }
    return true;
}

static void bs_arbiter_circles() {
    // Active shootable Sovereign Constructs (Mercy Censers & Wrath Brands can be shattered)
    for (unsigned i = 3; i < 6; i++) {
        const BossPart& c = boss.parts[i];
        if (c.exists && c.kind == PK_ORB && c.slot == 2) {
            bs_circle(c.x, c.y, c.r, BC_PART, i, 3);
        }
    }
    if (boss.aux[AUX_ARB_SPLIT] > 0.5f) {
        for (unsigned i = 0; i < 3; i++) {
            const BossPart& h = boss.parts[i];
            if (h.exists && h.kind == PK_HEAD) bs_circle(h.x, h.y, h.r, BC_PART, i, 3);
        }
        return;
    }
    // Orbiting Absolution Seals during Mercy
    for (unsigned i = 6; i < 8; i++) {
        const BossPart& s = boss.parts[i];
        if (s.exists && s.kind == PK_STAR) bs_circle(s.x, s.y, s.r, BC_PART, i, 3);
    }
    // Floating head and blazing chest singularity both take damage (gated by active face)
    bs_circle(boss.x, boss.y - 52, 26, BC_CORE, 0, 3);
    bs_circle(boss.x, boss.y - 4, 30, BC_CORE, 0, 3);
}

static unsigned bs_arbiter_body(float *out) {
    unsigned n = 0;
    if (boss.aux[AUX_ARB_SPLIT] > 0.5f) {
        for (unsigned i = 0; i < 3; i++) {
            if (boss.parts[i].exists) bs_guard_body(out, n, boss.parts[i].x, boss.parts[i].y, 18);
        }
    } else {
        bs_guard_body(out, n, boss.x, boss.y - 52, 22);
        bs_guard_body(out, n, boss.x, boss.y + 8, 32);
    }
    return n;
}

static unsigned bs_arbiter_soak(unsigned damage, bool) {
    // Shooting Mercy body before Phase 3 deals no damage, adds Contempt, and retaliates (throttled)!
    if (boss.aux[AUX_ARB_SPLIT] < 0.5f && unsigned(boss.aux[AUX_ARB_FACE]) == 2u) {
        boss.aux[AUX_ARB_CONTEMPT] = min(6.0f, boss.aux[AUX_ARB_CONTEMPT] + 1.0f);
        if (boss.aux[AUX_ARB_RETAL_MS] <= 0.0f) {
            boss.aux[AUX_ARB_RETAL_MS] = 520.0f;
            float a = bs_angle_to(boss.x - 20, boss.y - 4, boss.target_x, boss.target_y);
            bs_shot_at(SF_BOLT, boss.x - 20, boss.y - 4, a, 2.7f);
        }
        return 0;
    }
    // Conviction Window (2x damage) after shattering a Mercy Seal, or Wrath 1.2x vulnerability
    if (boss.aux[AUX_ARB_CONVICT] > 0.5f) return damage * 2;
    if (boss.aux[AUX_ARB_SPLIT] < 0.5f && unsigned(boss.aux[AUX_ARB_FACE]) == 0u) {
        return max(damage + 1u, (damage * 6u) / 5u);
    }
    return damage;
}

static void bs_arbiter_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    if (p.kind == PK_STAR) {
        // Absolution Seal: breaking it shatters Mercy early, clears Contempt, opens 3 s 2x Conviction Window!
        if (laser || p.hp <= int(damage)) {
            p.hp = 0;
            p.exists = false;
            bs_particles(p.x, p.y);
            bs_arb_clear_seals();
            boss.aux[AUX_ARB_CONTEMPT] = 0.0f;
            boss.aux[AUX_ARB_FACE] = 0.0f; // snaps to Wrath
            boss.aux[AUX_ARB_CONVICT] = 1.0f;
            boss.aux[AUX_ARB_CONVICT_MS] = 3000.0f;
            boss.stamp[4] = game_ms + 7000UL;
            bs_damage(owner, bs_ops().k * 3);
        } else {
            p.hp -= int8_t(damage);
            boss.flash_until = game_ms + 60;
        }
        return;
    }
    if (p.kind == PK_ORB) {
        // Mercy Censer construct: shootable to clear the spiral curtain
        if (laser || p.hp <= int(damage)) {
            p.hp = 0;
            p.exists = false;
            bs_particles(p.x, p.y);
        } else {
            p.hp -= int8_t(damage);
            boss.flash_until = game_ms + 50;
        }
        return;
    }
    // Phase 3 floating head
    unsigned sub = laser ? damage * bs_ops().k : damage;
    unsigned deal = min(sub, unsigned(max(0.0f, p.u)));
    p.u = max(0.0f, p.u - float(sub));
    p.hp = int8_t(min(127u, unsigned(p.u + 0.999f)));
    if (p.u <= 0.5f) {
        p.exists = false;
        bs_particles(p.x, p.y);
        BossHazard *hz = bs_hazard(HK_RING, p.x, p.y, BOSS_PI, 18, 0.85f, 750, 900);
        if (hz) hz->d = 2.8f;
        if (!boss.parts[0].exists && !boss.parts[1].exists && !boss.parts[2].exists) {
            bs_damage(owner, boss.health);
            return;
        }
    }
    bs_damage(owner, deal ? deal : sub);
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

static const BossOps OPS_ARBITER = {
    364, 146, 5, 3, {65, 35}, {720, 540, 400},
    bs_arbiter_begin, bs_arbiter_update, bs_arbiter_pick, bs_arbiter_run,
    bs_arbiter_circles, bs_arbiter_body, bs_arbiter_phase, bs_arbiter_soak, bs_arbiter_hit,
};
static const BossOps OPS_BAILIFF = {
    370, 136, 4, 1, {0, 0}, {1000, 880, 880},
    bs_bailiff_begin, bs_bailiff_update, bs_bailiff_pick, bs_arbiter_run,
    bs_bailiff_circles, bs_bailiff_body, nullptr, nullptr, nullptr,
};
