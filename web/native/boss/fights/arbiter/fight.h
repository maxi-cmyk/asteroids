#pragma once
// The Arbiter's fight: the per-tick update (walk, head, weak point, seals,
// pull), picking and running attacks, hit circles, contact and damage.

static void bs_arbiter_begin() {
    boss.arb = {};
    boss.arb.theta = bs_rand(0, TWO_PI);
    boss.arb.target = boss.arb.theta;
    boss.arb.summon_at = game_ms + 3200;
    boss.arb.support_at = game_ms + 2600;
    boss.aux[AUX_ARB_FACE] = float(bs_arb_front());
    boss.aux[AUX_ARB_YAW] = boss.arb.theta;
}

static void bs_arbiter_phase(unsigned phase) {
    if (phase >= 3 && !bs_arb_split()) {
        bs_arb_begin_split();
    }
}

// ---------------------------------------------------------------- weak point
// An attack has begun: the singularity will surface where it comes from.
static void bs_arb_expose(int id) {
    for (const ArbWeak& w : ARB_WEAK) {
        if (w.atk == id) {
            boss.arb.weak_at = w.where;
            boss.arb.weak_open = game_ms + w.at;
            boss.arb.weak_shut = game_ms + w.at + w.open;
            return;
        }
    }
}
static void bs_arb_weak_tick() {
    BossArb& a = boss.arb;
    float x, y;
    bool open = bs_arb_weak_open();
    if (!open && game_ms >= a.weak_shut) {
        a.weak_at = ARB_AT_CHEST; // back under the chest's skin
    }
    bs_arb_weak_point(a.weak_at, x, y);
    boss.aux[AUX_ARB_WEAK_X] = x;
    boss.aux[AUX_ARB_WEAK_Y] = y;
    boss.aux[AUX_ARB_WEAK_AT] = a.weak_at;
    if (open) {
        boss.aux[AUX_ARB_WEAK] = (a.weak_shut - game_ms) / float(a.weak_shut - a.weak_open);
    } else if (game_ms < a.weak_open && game_ms + ARB_TELL_MS >= a.weak_open) {
        boss.aux[AUX_ARB_WEAK] = -(1 - (a.weak_open - game_ms) / float(ARB_TELL_MS));
    } else {
        boss.aux[AUX_ARB_WEAK] = 0;
    }
}

// ---------------------------------------------------------------- summons
// When a juror is due and there is room: between attacks the titan rises
// first (a step up out of the top), then the Law mask's beam wakes a seat.
static void bs_arb_summon_tick(bool split) {
    BossArb& a = boss.arb;
    if (a.rising) {
        if (!bs_arb_stepping()) {
            a.rising = false;
            bs_arb_wake_juror();
        }
        return;
    }
    if (game_ms < a.summon_at) {
        return;
    }
    if (bs_arb_jurors_out() >= bs_arb_juror_limit()) {
        a.summon_at = game_ms + 500;
        return;
    }
    a.summon_at = game_ms + (boss.phase >= 2 ? 4200 : 5600);
    if (!split && !boss.atk && !bs_arb_stepping()) {
        bs_arb_rise();
        a.rising = true;
    } else {
        bs_arb_wake_juror();
    }
}

// ---------------------------------------------------------------- update
static void bs_arb_joined_head() {
    // In phases 1 and 2 the floating head is one target (parts[0]); only the
    // mask in front can be hurt (bs_arbiter_hit).
    BossPart& h = boss.parts[0];
    if (!h.exists) {
        h = {};
        h.exists = true;
        h.kind = PK_HEAD;
        h.state = 1; // joined: still on the titan
        h.slot = 3;
        h.r = 17;
    }
    bs_arb_point(ARB_HEAD, h.x, h.y);
}
static void bs_arb_seals_tick() {
    float st = bs_since(boss.born) * 0.0032f, cx, cy;
    bs_arb_point(ARB_CHEST, cx, cy);
    for (unsigned i = 0; i < 2; i++) {
        BossPart& s = boss.parts[6 + i];
        if (!s.exists) {
            continue;
        }
        float a = st + i * BOSS_PI;
        s.x = bs_clamp(cx - 24.0f + cosf(a) * 50.0f, 240.0f, float(SCREEN_W - 24));
        s.y = bs_clamp(cy + sinf(a) * 62.0f, 32.0f, float(SCREEN_H - 32));
    }
}
static void bs_arbiter_update() {
    bool split = boss.aux[AUX_ARB_SPLIT] > 0.5f;
    if (!boss.phase) {
        boss.arb.placed = false; // the entrance places the body
    } else if (!split) {
        bs_arb_walk();
    }
    bs_arb_turn();
    if (!boss.phase) {
        return;
    }
    if (bs_arb_is_verdict()) {
        boss.aux[AUX_ARB_VERDICT] = 1.0f;
    }
    boss.aux[AUX_ARB_CONVICT] = game_ms < boss.arb.convict_until ? 1.0f : 0.0f;
    bs_arb_weak_tick();
    bs_arb_words_tick();
    bs_arb_jurors_tick();
    bs_arb_summon_tick(split);
    if (split) {
        bs_arb_split_tick();
    } else {
        bs_arb_joined_head();
        bs_arb_seals_tick();
    }
    // The scales pull (off under calm forces).
    if (boss.aux[AUX_ARB_PULL] > 0.5f && !boss_assist_calm) {
        float dir = boss.aux[AUX_ARB_TILT] >= 0 ? 1.0f : -1.0f;
        float strength = 0.55f + min(0.65f, boss.aux[AUX_ARB_CONTEMPT] * 0.14f);
        for (unsigned p = 0; p < boss_hull_n; p++) {
            if (!bs_alive(p)) {
                continue;
            }
            boss_hulls[p]->position_y = bs_clamp(
                    boss_hulls[p]->position_y + dir * strength, 14.0f, float(SCREEN_H - 14));
        }
    }
}

// ---------------------------------------------------------------- attacks
static int bs_arbiter_pick() {
    if (bs_arb_split()) {
        return bs_arb_split_pick();
    }
    // Its own attacks (own.h): three in phase 1, five from phase 2. A rotation,
    // so never the same one twice running.
    static const int P1[] = {AR_STRIKE, AR_VOLLEY, AR_WEIGH};
    static const int P2[] = {AR_STRIKE, AR_SPOKES, AR_VOLLEY, AR_LINES, AR_WEIGH};
    return boss.phase >= 2 ? P2[boss.seq_total % 5] : P1[boss.seq_total % 3];
}
// Before an attack it finishes its step (the attack's clock starts once it
// stands), turns the firing mask to you, and its weak point is set to surface.
static bool bs_arbiter_run(int id, unsigned long t) {
    bool split = boss.aux[AUX_ARB_SPLIT] > 0.5f;
    if (!split && bs_arb_stepping()) {
        boss.atk_t0 = game_ms + FRAME_TIME_MS;
        return false;
    }
    if (bs_at(t, 0)) {
        if (!split) {
            bs_arb_expose(id);
        }
        boss.arb.forced = -1; // the volley and the lanes turn their own mask
    }
    if (id >= AR_JUROR && id < AR_JUROR + JR_COUNT) {
        // A juror called by name: woken now, and the attack is done.
        bs_arb_wake_juror(id - AR_JUROR);
        return true;
    }
    bool done = split ? bs_arb_split_attack(id, t) : bs_arb_own(id, t);
    if (done) {
        boss.arb.forced = -1;
        boss.aux[AUX_ARB_GATHER] = 0;
    }
    return done;
}

// ---------------------------------------------------------------- hits
// The armoured skin stops shots (a gold spark); the laser passes through.
static void bs_arb_skin(bool chest_open) {
    if (!chest_open) {
        bs_circle(boss.x - 2, boss.y - 42, 22, BC_BLOCK, 0, 1); // torso
    }
    bs_circle(boss.x, boss.y - 4, 17, BC_BLOCK, 0, 1);       // hips
    bs_circle(boss.x - 6, boss.y + 34, 14, BC_BLOCK, 0, 1);  // thighs
    bs_circle(boss.x - 8, boss.y + 64, 10, BC_BLOCK, 0, 1);  // shins
    bs_circle(boss.x - 44, boss.y - 30, 9, BC_BLOCK, 0, 1);  // scales arm
}
static void bs_arbiter_circles() {
    for (unsigned i = 3; i < 6; i++) {
        const BossPart& j = boss.parts[i];
        if (j.exists && j.kind == PK_JUROR && j.state < 2) {
            bs_circle(j.x + JUROR_KEY_DX, j.y + JUROR_KEY_DY, JUROR_KEY_R + 2, BC_PART, i, 3);
        }
    }
    if (bs_arb_split()) {
        for (unsigned i = 0; i < 3; i++) {
            if (bs_arb_head_alive(i)) {
                const BossPart& h = boss.parts[i];
                bs_circle(h.x, h.y, h.r, BC_PART, i, 3);
            }
        }
        const BossPart& seal = boss.parts[6];
        if (seal.exists && seal.kind == PK_STAR) {
            bs_circle(seal.x, seal.y, seal.r, BC_PART, 6, 3);
        }
        // The verdict's void swallows shots (the laser goes by).
        for (const BossHazard& h : boss.hz) {
            if (h.active && h.kind == HK_PULL && h.e == 1 && !h.warn_left) {
                bs_circle(h.x, h.y, ARB_SWALLOW_R, BC_BLOCK, 0, 1);
            }
        }
        return;
    }
    for (unsigned i = 6; i < 8; i++) {
        const BossPart& s = boss.parts[i];
        if (s.exists && s.kind == PK_STAR) {
            bs_circle(s.x, s.y, s.r, BC_PART, i, 3);
        }
    }
    // The singularity: open, it takes shots; shut, only the laser reaches it.
    bool open = bs_arb_weak_open();
    float wx = boss.aux[AUX_ARB_WEAK_X], wy = boss.aux[AUX_ARB_WEAK_Y];
    bs_circle(wx, wy, 10, BC_CORE, 0, open ? 3 : 2);
    // The head: the mask in front (bs_arbiter_hit decides what it takes).
    const BossPart& h = boss.parts[0];
    if (h.exists) {
        bs_circle(h.x, h.y, h.r, BC_PART, 0, 3);
    }
    bs_arb_skin(open && boss.arb.weak_at == ARB_AT_CHEST);
}
// Contact: the head, the torso and limbs.
static unsigned bs_arbiter_body(float *out) {
    unsigned n = 0;
    if (boss.aux[AUX_ARB_SPLIT] > 0.5f) {
        for (unsigned i = 0; i < 3; i++) {
            if (boss.parts[i].exists) {
                bs_guard_body(out, n, boss.parts[i].x, boss.parts[i].y, 18);
            }
        }
        return n;
    }
    static const float BODY[][3] = {{0, -90, 16},  {-2, -42, 24}, {0, -4, 18},
                                    {-10, 34, 12}, {10, 34, 12},  {-10, 64, 9},
                                    {10, 64, 9},   {-44, -30, 9}, {-52, -10, 8},
                                    {40, -66, 9}};
    for (const float *c : BODY) {
        bs_guard_body(out, n, boss.x + c[0], boss.y + c[1], c[2]);
    }
    float wx, wy;
    bs_arb_wrist(wx, wy);
    bs_guard_body(out, n, wx, wy, 7);
    return n;
}
// The singularity (core): 1.5x weak-point bonus, doubled during the Conviction window.
static unsigned bs_arbiter_soak(unsigned damage, bool) {
    unsigned hit = max(damage + 1u, damage * 3u / 2u);
    return boss.aux[AUX_ARB_CONVICT] > 0.5f ? hit * 2 : hit;
}
static void bs_arb_add_contempt() {
    float c = boss.aux[AUX_ARB_CONTEMPT];
    if (c >= ARB_CONTEMPT_FULL) {
        return;
    }
    boss.aux[AUX_ARB_CONTEMPT] = c + 1;
    if (c + 1 >= ARB_CONTEMPT_FULL) {
        bs_arb_spawn_seals(); // full contempt: two wax seals circle the titan
    }
}
static void bs_arbiter_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    unsigned sub = laser ? damage * bs_ops().k : damage;
    if (p.kind == PK_STAR && bs_arb_split()) {
        bs_arb_mercy_seal_hit(p, owner, damage, laser);
        return;
    }
    if (p.kind == PK_STAR) {
        // A wax seal: breaking it clears contempt and opens a 3 s 2x
        // Conviction window.
        if (laser || p.hp <= int(damage)) {
            p.hp = 0;
            p.exists = false;
            bs_particles(p.x, p.y);
            bs_arb_clear_seals();
            boss.aux[AUX_ARB_CONTEMPT] = 0.0f;
            boss.arb.convict_until = game_ms + ARB_CONVICT_MS;
            boss.aux[AUX_ARB_CONVICT] = 1;
            bs_damage(owner, bs_ops().k * 3);
        } else {
            p.hp -= int8_t(damage);
            boss.flash_until = game_ms + 60;
        }
        return;
    }
    if (p.kind == PK_JUROR) {
        bs_arb_juror_hit(p, owner, damage, laser);
        return;
    }
    if (p.kind == PK_HEAD && p.state == 1) {
        // The joined head: only the mask in front takes the hit.
        bool convict = boss.aux[AUX_ARB_CONVICT] > 0.5f;
        switch (unsigned(boss.aux[AUX_ARB_FACE])) {
        case 0: // Wrath: 1.2x
            bs_damage(owner, (convict ? 2 : 1) * max(sub + 1u, sub * 6u / 5u));
            return;
        case 2: // Mercy: nothing, and contempt
            bs_arb_add_contempt();
            return;
        default: // Law
            bs_damage(owner, convict ? sub * 2 : sub);
            return;
        }
    }
    // A phase 3 head.
    bs_arb_head_hit(p, owner, sub);
}
