#pragma once
// Act 2 Boss 2: Puppeteer (FNAF Pierrot marionette & dual independent hands)
// & Mini 2: Music Box (Veil filament, missile)

enum {
    AUX_PUP_PHASE2 = 0,  // 0 strings phase, 1 hands phase
    AUX_PUP_STRINGS = 1, // bitmask of intact strings (0..4: L-arm, L-leg, Head, R-leg, R-arm)
    AUX_PUP_COLLAPSE = 2,// 1 while puppet lies collapsed
    AUX_PUP_ONEHAND = 3, // 1 when only one hand remains
    AUX_MBOX_WOUND = 4,  // 0..1 tune remaining (Music Box / Puppeteer wind-down)
    AUX_MBOX_OPEN = 5    // 1 while Music Box jack is out and hurtable
};

static void bs_puppeteer_begin() {
    // 5 glowing strings (slots 0..4) share first 50% of health; 2 hands (slots 5..6) share second 50%
    unsigned str_hp = max(1u, boss.maximum / 10);
    for (unsigned i = 0; i < 5; i++) {
        BossPart& p = boss.parts[i];
        p = {};
        p.exists = true;
        p.kind = PK_STRING;
        p.slot = i;
        p.r = 12;
        p.u = float(str_hp);
        p.hp = int8_t(min(127u, str_hp));
        p.hp_max = p.hp;
    }
    unsigned hand_rem = boss.maximum - str_hp * 5;
    unsigned hand_hp0 = max(1u, hand_rem / 2);
    unsigned hand_hp1 = max(1u, hand_rem - hand_hp0);
    unsigned hand_hps[2] = {hand_hp0, hand_hp1};
    for (unsigned i = 0; i < 2; i++) {
        BossPart& p = boss.parts[5 + i];
        p = {};
        p.exists = true;
        p.kind = PK_HAND;
        p.slot = i;
        p.r = 26;
        p.u = float(hand_hps[i]);
        p.hp = int8_t(min(127u, hand_hps[i]));
        p.hp_max = p.hp;
    }
    boss.aux[AUX_PUP_STRINGS] = 31.0f;
    boss.aux[AUX_MBOX_WOUND] = 1.0f;
    boss.stamp[4] = game_ms + 9500UL; // Music-box ceiling missile wind-down
}

static void bs_musicbox_begin() {
    BossPart& crank = boss.parts[0];
    crank = {};
    crank.exists = true;
    crank.kind = PK_CRANK;
    crank.slot = 0;
    crank.r = 14;
    boss.aux[AUX_MBOX_WOUND] = 0.65f;
    boss.aux[AUX_MBOX_OPEN] = 0.0f;
}

static unsigned bs_pup_string_mask() {
    unsigned m = 0;
    for (unsigned i = 0; i < 5; i++) {
        if (boss.parts[i].exists && boss.parts[i].kind == PK_STRING) m |= (1u << i);
    }
    boss.aux[AUX_PUP_STRINGS] = float(m);
    return m;
}

static void bs_puppeteer_update() {
    float t = bs_since(boss.born) * 0.0021f;
    boss.x = boss.home_x + sinf(t * 0.9f) * 26.0f;
    boss.y = boss.home_y + sinf(t * 1.6f) * 24.0f;
    unsigned sm = bs_pup_string_mask();
    if (sm == 0 && boss.aux[AUX_PUP_PHASE2] < 0.5f) {
        boss.aux[AUX_PUP_PHASE2] = 1.0f;
        boss.aux[AUX_PUP_COLLAPSE] = 1.0f;
    }
    bool p2 = boss.aux[AUX_PUP_PHASE2] > 0.5f;
    static const float sx_off[5] = {-46, -22, 0, 22, 46};
    for (unsigned i = 0; i < 5; i++) {
        BossPart& s = boss.parts[i];
        if (!s.exists) continue;
        s.x = boss.x + sx_off[i] + sinf(t * 1.4f + i) * 5.0f;
        s.y = boss.y - 24.0f + sinf(t + i) * 6.0f;
    }
    // Phase 1 Music Box Wind-Down: if no string is severed for 9.5 s, launch ceiling homing missiles
    if (!p2 && boss.phase > 0 && game_ms >= boss.stamp[4]) {
        boss.stamp[4] = game_ms + 9500UL;
        for (int i = 0; i < 3; i++) {
            float sx = 240.0f + float(i) * 70.0f;
            float a = bs_angle_to(sx, 20.0f, boss.target_x, boss.target_y);
            BossShot *m = bs_shot_at(SF_MISSILE, sx, 20.0f, a, 2.2f, 1, 4000);
            if (m) m->turn = 0.048f;
        }
    }
    // Two hands: hovering at top in Phase 1, sweeping dynamically across arena in Phase 2
    unsigned alive_hands = 0;
    for (unsigned i = 0; i < 2; i++) {
        BossPart& h = boss.parts[5 + i];
        if (!h.exists) continue;
        alive_hands++;
        if (!p2) {
            h.x = boss.x + (i == 0 ? -42.0f : 42.0f);
            h.y = 26.0f + sinf(t * 1.6f + i * 2.0f) * 5.0f;
        } else {
            float spd = boss.aux[AUX_PUP_ONEHAND] > 0.5f ? 1.45f : 1.15f;
            h.x = bs_clamp(285.0f + (i == 0 ? -58.0f : 56.0f) + cosf(t * spd + i * 2.2f) * 64.0f, 185.0f, float(SCREEN_W - 28));
            h.y = bs_clamp(124.0f + (i == 0 ? -36.0f : 36.0f) + sinf(t * 1.4f * spd + i) * 56.0f, 34.0f, float(SCREEN_H - 34));
        }
    }
    boss.aux[AUX_PUP_ONEHAND] = (p2 && alive_hands == 1) ? 1.0f : 0.0f;
}

static void bs_musicbox_update() {
    boss.parts[0].x = boss.x + 28.0f;
    boss.parts[0].y = boss.y - 2.0f;
    if (boss.phase == 0) return;
    if (boss.aux[AUX_MBOX_OPEN] < 0.5f) {
        boss.aux[AUX_MBOX_WOUND] = max(0.0f, boss.aux[AUX_MBOX_WOUND] - 0.0045f);
        if (boss.aux[AUX_MBOX_WOUND] <= 0.001f) {
            boss.aux[AUX_MBOX_OPEN] = 1.0f;
            boss.stamp[5] = game_ms + 3600;
        }
    } else if (game_ms >= boss.stamp[5]) {
        boss.aux[AUX_MBOX_OPEN] = 0.0f;
        boss.aux[AUX_MBOX_WOUND] = 0.8f;
    }
}

static int bs_puppeteer_pick() {
    if (boss.aux[AUX_PUP_PHASE2] < 0.5f) {
        unsigned m = bs_pup_string_mask();
        int opts[4];
        int n = 0;
        if (m & 17) { opts[n++] = PU_MISSILES; opts[n++] = PU_BLADE; }
        if (m & 10) opts[n++] = PU_KICK;
        if (m & 4) opts[n++] = PU_SPIN;
        return n ? opts[boss.seq++ % n] : PU_MISSILES;
    }
    if (boss.aux[AUX_PUP_ONEHAND] > 0.5f && (boss.seq % 2 == 1)) {
        boss.seq++;
        return PU_FLAIL;
    }
    static const int p2seq[4] = {PU_GRAB, PU_FLICK, PU_SLAM, PU_SNAP};
    return p2seq[boss.seq++ % 4];
}
static int bs_musicbox_pick() {
    return PU_JACK;
}

static bool bs_puppeteer_run(int id, unsigned long t) {
    if (id == PU_MISSILES) {
        // Homing missile salvo + flanking shard fan
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_TELL, boss.target_x, boss.target_y, 0, 0, 18, 650, 0);
        }
        if (t >= 650 && boss.stamp[1] < 4 && t >= 650 + boss.stamp[1] * 200) {
            unsigned k = boss.stamp[1]++;
            float a = bs_angle_to(boss.x - 24, boss.y, boss.target_x, boss.target_y) + (float(k) - 1.5f) * 0.24f;
            BossShot *s = bs_shot_at(SF_MISSILE, boss.x - 24, boss.y, a, 2.2f, 1, 4000);
            if (s) s->turn = 0.048f;
        }
        if (t >= 950 && bs_once(2)) {
            for (int i = -2; i <= 2; i++) bs_shot_at(SF_SHARD, boss.x - 24, boss.y, BOSS_PI + i * 0.28f, 2.4f);
        }
        return t >= 1500;
    }
    if (id == PU_BLADE) {
        // Double staggered 5-shard scythe sweeps + aimed needle
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, boss.x - 26, boss.y, BOSS_PI, 1.6f, 34, 600, 0);
        }
        if (t >= 600 && boss.stamp[1] < 2 && t >= 600 + boss.stamp[1] * 340) {
            unsigned k = boss.stamp[1]++;
            for (int i = -2; i <= 2; i++) {
                bs_shot_at(SF_SHARD, boss.x - 26, boss.y, BOSS_PI + i * 0.26f + (k ? 0.13f : 0.0f), 2.55f);
            }
            float a = bs_angle_to(boss.x - 26, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_NEEDLE, boss.x - 26, boss.y, a, 3.2f);
        }
        return t >= 1300;
    }
    if (id == PU_KICK) {
        // Double staggered Scissor-Kick lanes + aimed bolts
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float y = bs_clamp(boss.target_y, 48.0f, float(SCREEN_H - 48));
            boss.scratch[0] = y;
            bs_hazard(HK_LANE, float(SCREEN_W - 10), y - 22, BOSS_PI, float(SCREEN_W), 14, 900, 700);
        }
        if (t >= 420 && bs_once(2)) {
            bs_hazard(HK_LANE, float(SCREEN_W - 10), boss.scratch[0] + 28, BOSS_PI, float(SCREEN_W), 14, 900, 700);
            float a = bs_angle_to(boss.x - 24, boss.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a - 0.18f, 2.5f);
            bs_shot_at(SF_BOLT, boss.x - 24, boss.y, a + 0.18f, 2.5f);
        }
        return t >= 2050;
    }
    if (id == PU_SPIN) {
        // 2-beat rotating 12-shot Pierrot spiral + aimed needle burst
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, boss.x, boss.y - 18, BOSS_PI, TWO_PI, 28, 650, 0);
        }
        if (t >= 650 && boss.stamp[1] < 2 && t >= 650 + boss.stamp[1] * 380) {
            unsigned k = boss.stamp[1]++;
            bs_burst(boss.x, boss.y - 18, 12, 2.1f, 0.2f + k * 0.26f);
        }
        return t >= 1450;
    }
    if (id == PU_GRAB) {
        // Dual-hand: Left hand drops 2 staggered tracking dark pools WHILE Right hand sweeps a 7-bolt fan!
        const BossPart& h2 = boss.parts[6].exists ? boss.parts[6] : boss.parts[5];
        if (bs_once(0)) boss.stamp[1] = 0;
        if (boss.stamp[1] < 2 && t >= boss.stamp[1] * 460) {
            boss.stamp[1]++;
            bs_hazard(HK_POOL, bs_clamp(boss.target_x, 32.0f, 250.0f), bs_clamp(boss.target_y, 34.0f, 236.0f), 0, 0, 26, 900, 650);
        }
        if (t >= 800 && bs_once(2)) {
            for (int i = -3; i <= 3; i++) bs_shot_at(SF_BOLT, h2.x, h2.y, BOSS_PI + i * 0.22f, 2.4f);
        }
        return t >= 1950;
    }
    if (id == PU_FLICK) {
        // Cross-Flick: one hand launches 3 homing missiles WHILE the other slams a vertical shock-lane!
        const BossPart& h = boss.parts[5].exists ? boss.parts[5] : boss.parts[6];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(h.x, h.y, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_AIM, h.x, h.y, a, 460, 0, 650, 0);
            float lx = bs_clamp(boss.target_x, 44.0f, 260.0f);
            bs_hazard(HK_LANE, lx, 0, BOSS_PI * 0.5f, float(SCREEN_H), 16, 900, 650);
        }
        if (t >= 650 && bs_once(2)) {
            for (int i = -1; i <= 1; i++) {
                BossShot *s = bs_shot_at(SF_MISSILE, h.x, h.y, boss.scratch[0] + i * 0.24f, 2.3f, 1, 4000);
                if (s) s->turn = 0.048f;
            }
        }
        return t >= 1650;
    }
    if (id == PU_SLAM) {
        // Clap Trap: dual vertical + horizontal pinch lanes framing your position + shard ring
        const BossPart& h = boss.parts[5].exists ? boss.parts[5] : boss.parts[6];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float x = bs_clamp(boss.target_x, 46.0f, 280.0f);
            float y = bs_clamp(boss.target_y, 44.0f, float(SCREEN_H - 44));
            bs_hazard(HK_LANE, x, 0, BOSS_PI * 0.5f, float(SCREEN_H), 16, 900, 650);
            bs_hazard(HK_LANE, float(SCREEN_W - 10), y, BOSS_PI, float(SCREEN_W), 14, 900, 650);
        }
        if (t >= 900 && bs_once(2)) {
            bs_burst(h.x, h.y, 10, 2.2f, 0.15f);
        }
        return t >= 1650;
    }
    if (id == PU_SNAP) {
        // Expanding shock-ring + dual bursts from BOTH living hands!
        const BossPart& h0 = boss.parts[5].exists ? boss.parts[5] : boss.parts[6];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            BossHazard *hz = bs_hazard(HK_RING, h0.x, h0.y, BOSS_PI, 20, 0.82f, 750, 1000);
            if (hz) hz->d = 3.2f;
        }
        if (t >= 750 && bs_once(2)) {
            if (boss.parts[5].exists) bs_burst(boss.parts[5].x, boss.parts[5].y, 8, 2.2f, 0.1f);
            if (boss.parts[6].exists) bs_burst(boss.parts[6].x, boss.parts[6].y, 8, 2.2f, 0.45f);
        }
        return t >= 1550;
    }
    if (id == PU_FLAIL) {
        // Enraged last hand: 8-bolt sweeping fan + tracking grab pool!
        const BossPart& h = boss.parts[5].exists ? boss.parts[5] : boss.parts[6];
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, h.x, h.y, BOSS_PI, 2.4f, 54, 650, 0);
            bs_hazard(HK_POOL, bs_clamp(boss.target_x, 34.0f, 250.0f), bs_clamp(boss.target_y, 34.0f, 236.0f), 0, 0, 26, 900, 650);
        }
        if (t >= 650 && boss.stamp[1] < 8 && t >= 650 + boss.stamp[1] * 100) {
            unsigned k = boss.stamp[1]++;
            float a = BOSS_PI - 1.15f + float(k) * 0.33f;
            bs_shot_at(SF_BOLT, h.x, h.y, a, 2.65f);
        }
        return t >= 1600;
    }
    if (id == PU_JACK) {
        if (boss.aux[AUX_MBOX_OPEN] < 0.5f) {
            if (bs_once(0)) {
                boss.stamp[1] = 0;
                BossShot *s = bs_shot_at(SF_SINE, boss.x - 16, boss.y - 12, BOSS_PI, 1.9f);
                if (s) s->amp = 12.0f;
            }
            return t >= 850;
        }
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_TELL, boss.target_x, boss.target_y, 0, 0, 16, 700, 0);
        }
        if (t >= 700 && bs_once(2)) {
            float a = bs_angle_to(boss.x, boss.y - 34, boss.target_x, boss.target_y);
            BossShot *s0 = bs_shot_at(SF_MISSILE, boss.x, boss.y - 34, a - 0.2f, 2.1f, 1, 4000);
            if (s0) s0->turn = 0.045f;
            BossShot *s1 = bs_shot_at(SF_MISSILE, boss.x, boss.y - 34, a + 0.2f, 2.1f, 1, 4000);
            if (s1) s1->turn = 0.045f;
        }
        return t >= 1350;
    }
    return true;
}

static void bs_puppeteer_circles() {
    if (boss.aux[AUX_PUP_PHASE2] < 0.5f) {
        for (unsigned i = 0; i < 5; i++) {
            const BossPart& s = boss.parts[i];
            if (s.exists) bs_circle(s.x, s.y, 16, BC_PART, i, 3);
        }
        // Puppet body flinches but takes no damage
        bs_circle(boss.x, boss.y + 18, 22, BC_BLOCK, 0, 1);
    } else {
        for (unsigned i = 5; i < 7; i++) {
            const BossPart& h = boss.parts[i];
            if (h.exists) bs_circle(h.x, h.y, h.r, BC_PART, i, 3);
        }
    }
}
static unsigned bs_puppeteer_body(float *out) {
    unsigned n = 0;
    if (boss.aux[AUX_PUP_PHASE2] < 0.5f) {
        bs_guard_body(out, n, boss.x, boss.y + 10, 24);
    } else {
        for (unsigned i = 5; i < 7; i++) {
            if (boss.parts[i].exists) bs_guard_body(out, n, boss.parts[i].x, boss.parts[i].y, 20);
        }
    }
    return n;
}
static void bs_puppeteer_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    unsigned sub = laser ? damage * bs_ops().k : damage;
    unsigned deal = min(sub, unsigned(max(0.0f, p.u)));
    p.u = max(0.0f, p.u - float(sub));
    p.hp = int8_t(min(127u, unsigned(p.u + 0.999f)));
    if (p.u <= 0.5f) {
        p.exists = false;
        bs_particles(p.x, p.y);
        if (p.kind == PK_STRING) {
            // Severing a string resets the Music Box wind-down AND triggers a Tangle Lash!
            boss.stamp[4] = game_ms + 9500UL;
            float a = bs_angle_to(p.x, p.y, boss.target_x, boss.target_y);
            BossShot *m = bs_shot_at(SF_MISSILE, p.x, p.y, a, 2.2f, 1, 3800);
            if (m) m->turn = 0.045f;
            bs_burst(p.x, p.y, 6, 2.0f, a);
        }
        if (p.kind == PK_HAND && !boss.parts[5].exists && !boss.parts[6].exists) {
            bs_damage(owner, boss.health);
            return;
        }
    }
    bs_damage(owner, deal ? deal : sub);
}

static void bs_musicbox_circles() {
    if (boss.aux[AUX_MBOX_OPEN] > 0.5f) {
        bs_circle(boss.x, boss.y - 26, 22, BC_CORE, 0, 3);
        bs_circle(boss.x, boss.y, 22, BC_CORE, 0, 3);
    } else {
        bs_circle(boss.parts[0].x, boss.parts[0].y, 12, BC_PART, 0, 1);
        bs_circle(boss.x, boss.y, 24, BC_BLOCK, 0, 1);
        bs_circle(boss.x, boss.y, 20, BC_CORE, 0, 2); // Beam pierces closed box
    }
}
static unsigned bs_musicbox_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 22);
    return n;
}
static void bs_musicbox_hit(BossPart&, unsigned, unsigned, bool) {
    // Shooting the crank rewinds the tune
    boss.aux[AUX_MBOX_WOUND] = min(1.0f, boss.aux[AUX_MBOX_WOUND] + 0.18f);
    boss.aux[AUX_MBOX_OPEN] = 0.0f;
}

static const BossOps OPS_PUPPETEER = {
    350, 142, 4, 2, {50, 0}, {780, 600, 460},
    bs_puppeteer_begin, bs_puppeteer_update, bs_puppeteer_pick, bs_puppeteer_run,
    bs_puppeteer_circles, bs_puppeteer_body, nullptr, nullptr, bs_puppeteer_hit,
};
static const BossOps OPS_MUSICBOX = {
    364, 152, 4, 1, {0, 0}, {1000, 880, 880},
    bs_musicbox_begin, bs_musicbox_update, bs_musicbox_pick, bs_puppeteer_run,
    bs_musicbox_circles, bs_musicbox_body, nullptr, nullptr, bs_musicbox_hit,
};
