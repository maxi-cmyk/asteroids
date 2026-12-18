#pragma once
// Phase 3, the split (nextSteps.md C3.2.4; the storyboard's "The split" and
// "Final verdict" tiles). At 35% the three masks lift out of the titan as
// heads, each in its own halo with its own attacks: Wrath charges down a
// warned lane and throws flame lanes, Law frames your row in a beam cell and
// sweeps a beam, Mercy fires curtains and heals the other two until the wax
// seal circling it is broken. The titan fades to a ghost (no contact, no
// skin). The last head standing, or under 15%, brings the final verdict: the
// chest singularity becomes a gavel-shaped void that pulls gently (off under
// calm forces) and swallows shots, while wax seals stamp down at warned
// squares.
//
// The heads are parts 0..2 (PK_HEAD, slot 0 Wrath, 1 Law, 2 Mercy): `u` the
// health it has left, `v` its most, `sx, sy` its home.

// Homes: x from the head, y absolute. Law sits above the middle so the
// verdict's void (y 135) never hides a head from a level shot.
static const float ARB_HEAD_HOME[3][2] = {{-70, 50}, {-20, 92}, {-70, 205}};
static const unsigned long ARB_LIFT_MS = 1200, ARB_HEAL_MS = 1200;
static const float ARB_CHARGE_LEN = 180; // its snout stays right of x 120, as the Zodiarch's lunge
static const float ARB_STYLE_STAMP = 28;
static const float ARB_VOID_PULL = .5f, ARB_VOID_R = 18, ARB_SWALLOW_R = 28;

static bool bs_arb_split() {
    return boss.aux[AUX_ARB_SPLIT] > .5f;
}
static bool bs_arb_head_alive(unsigned k) {
    const BossPart& h = boss.parts[k];
    return h.exists && h.kind == PK_HEAD && h.state == 0;
}
static unsigned bs_arb_heads_alive() {
    return bs_arb_head_alive(0) + bs_arb_head_alive(1) + bs_arb_head_alive(2);
}

// The masks lift out (bs_arbiter_phase).
static void bs_arb_begin_split() {
    boss.aux[AUX_ARB_SPLIT] = 1.0f;
    boss.aux[AUX_ARB_CONVICT] = 0.0f;
    boss.aux[AUX_ARB_PULL] = 0.0f;
    boss.arb.weak_open = boss.arb.weak_shut = 0;
    boss.aux[AUX_ARB_WEAK] = 0;
    boss.arb.split_at = game_ms;
    boss.arb.mercy_sealed = true;
    bs_arb_clear_seals();
    unsigned each = max(1u, boss.health / 3);
    unsigned rem = boss.health > each * 2 ? boss.health - each * 2 : 1u;
    unsigned hps[3] = {each, each, rem};
    float hx, hy;
    bs_arb_point(ARB_HEAD, hx, hy);
    for (unsigned i = 0; i < 3; i++) {
        BossPart& h = boss.parts[i];
        h = {};
        h.exists = true;
        h.kind = PK_HEAD;
        h.slot = i;
        h.r = 17;
        h.x = hx;
        h.y = hy;
        h.sx = bs_clamp(hx + ARB_HEAD_HOME[i][0], 250, float(SCREEN_W - 26));
        h.sy = ARB_HEAD_HOME[i][1];
        h.u = h.v = float(hps[i]);
        h.hp = int8_t(min(127u, hps[i]));
        h.hp_max = h.hp;
    }
    // Mercy's seal (part 6): while it holds, Mercy heals the others.
    BossPart& s = boss.parts[6];
    s = {};
    s.exists = true;
    s.kind = PK_STAR;
    s.slot = 2;
    s.r = 12;
    s.hp = s.hp_max = 3;
    BossHazard *ring = bs_hazard(HK_RING, hx, hy, BOSS_PI, 24, .85f, 750, 1000);
    if (ring) {
        ring->d = 3.0f;
    }
}

// ---------------------------------------------------------------- the verdict
// The void sits where the chest was; it is made once and lasts the fight.
static void bs_arb_begin_verdict() {
    if (boss.arb.void_made) {
        return;
    }
    boss.arb.void_made = true;
    float x = bs_clamp(boss.x - 100, 240, 320), y = 135;
    boss.arb.void_x = x;
    boss.arb.void_y = y;
    // The pull is off under calm forces; the void still swallows shots.
    BossHazard *pull = bs_hazard(HK_PULL, x, y, 0, boss_assist_calm ? 0 : ARB_VOID_PULL, 0, 900,
                                 600000);
    bs_arb_styled(pull, 1);
    bs_arb_styled(bs_hazard(HK_POOL, x, y, 0, 0, ARB_VOID_R, 900, 600000), 1);
}
static bool bs_arb_stamp(unsigned long t) {
    // Wax seals stamp down one after another at warned squares near you.
    static const float OFF[4][2] = {{0, 0}, {-50, 40}, {40, -40}, {-30, -50}};
    for (unsigned k = 0; k < 4; k++) {
        if (bs_at(t, k * 1100)) {
            float x = bs_clamp(boss.target_x + OFF[k][0], 24, 220),
                  y = bs_clamp(boss.target_y + OFF[k][1], 24, float(SCREEN_H - 24));
            bs_arb_styled(bs_hazard(HK_POOL, x, y, 0, 0, 13, 900, 2000), ARB_STYLE_STAMP);
        }
    }
    return t >= 3 * 1100 + 900;
}

// ---------------------------------------------------------------- the heads' attacks
static void bs_arb_head_pos(unsigned k, float& x, float& y) {
    x = boss.parts[k].x;
    y = boss.parts[k].y;
}
static bool bs_arb_charge(unsigned long t) {
    // Wrath: a warned lane toward you, then it dashes down it and back.
    float x, y;
    bs_arb_head_pos(0, x, y);
    if (bs_at(t, 0)) {
        boss.arb.dash_a = bs_angle_to(boss.parts[0].sx, boss.parts[0].sy, boss.target_x,
                                      boss.target_y);
        bs_hazard(HK_LANE, boss.parts[0].sx, boss.parts[0].sy, boss.arb.dash_a,
                  ARB_CHARGE_LEN + 30, 9, 900, 900);
    }
    boss.arb.dash = t >= 900 && t < 1800 ? sinf(bs_arb_span(t, 900, 1800) * BOSS_PI) : 0;
    return t >= 1900;
}
static bool bs_arb_flames(unsigned long t) {
    // Wrath: three flame lanes from the right edge, one after another, above,
    // on and below your row.
    static const float ROWS[3] = {-56, 0, 56};
    for (unsigned k = 0; k < 3; k++) {
        if (bs_at(t, k * 350)) {
            float y = bs_clamp(boss.target_y + ROWS[(k + boss.seq_total) % 3], 20,
                               float(SCREEN_H - 20));
            bs_hazard(HK_LANE, float(SCREEN_W), y, BOSS_PI, float(SCREEN_W), 8, 900, 700);
        }
    }
    return t >= 2 * 350 + 1700;
}
static bool bs_arb_lawcell(unsigned long t) {
    // Law: two beams framing your row (stay level between them), then bolts down it.
    float x, y;
    bs_arb_head_pos(1, x, y);
    if (bs_at(t, 0)) {
        boss.scratch[0] = bs_clamp(boss.target_y, 40, float(SCREEN_H - 40));
        for (int s = -1; s <= 1; s += 2) {
            bs_hazard(HK_LANE, x - 20, boss.scratch[0] + s * 22, BOSS_PI, x - 20, 4, 900, 1400);
        }
    }
    if (bs_at(t, 1300) || bs_at(t, 1700)) {
        bs_shot_at(SF_BOLT, x - 20, boss.scratch[0] + (t < 1500 ? -30 : 30), BOSS_PI, 2.4f);
    }
    return t >= 2400;
}
static bool bs_arb_lawbeam(unsigned long t) {
    // Law: a beam from its halo that sweeps across you (the wedge is warned).
    if (bs_at(t, 0)) {
        float x, y;
        bs_arb_head_pos(1, x, y);
        float to = bs_angle_to(x, y, boss.target_x, boss.target_y);
        float dir = boss.seq_total & 1 ? 1.0f : -1.0f, sweep = .6f;
        float a0 = to - dir * sweep / 2;
        BossHazard *h = bs_hazard(HK_BEAM, x - 20, y, a0, 0, a0, 900, 1500);
        if (h) {
            h->d = dir * sweep / (1500.0f / FRAME_TIME_MS);
            h->c = a0;
            h->e = a0 + dir * sweep;
        }
    }
    return t >= 2500;
}
static bool bs_arb_curtain(unsigned long t) {
    // Mercy: two slow curtains, each with a gap (the second shifted).
    float x, y;
    bs_arb_head_pos(2, x, y);
    for (unsigned row = 0; row < 2; row++) {
        if (bs_at(t, 300 + row * 700)) {
            float to = bs_angle_to(x, y, boss.target_x, boss.target_y);
            int skip = int(bs_clamp(bs_arb_round(bs_wrap(to - BOSS_PI) / .17f + 3.5f), 0, 7))
                       + (row ? 1 : 0);
            for (int e = 0; e < 6; e++) {
                if (e != skip) {
                    bs_shot_at(SF_PELLET, x, y, BOSS_PI + (e - 2.5f) * .22f, 1.2f);
                }
            }
        }
    }
    return t >= 1800;
}

// ---------------------------------------------------------------- the tick
static void bs_arb_split_tick() {
    BossArb& a = boss.arb;
    float lift = bs_arb_span(bs_since(a.split_at), 0, ARB_LIFT_MS);
    lift = lift * lift * (3 - 2 * lift);
    float hx, hy;
    bs_arb_point(ARB_HEAD, hx, hy);
    float bob = bs_since(boss.born) * .0024f;
    for (unsigned k = 0; k < 3; k++) {
        BossPart& h = boss.parts[k];
        if (!bs_arb_head_alive(k)) {
            continue;
        }
        float x = h.sx + sinf(bob + k * 2.1f) * 6, y = h.sy + cosf(bob * 1.3f + k) * 5;
        if (k == 0 && a.dash > 0) {
            x = h.sx + cosf(a.dash_a) * ARB_CHARGE_LEN * a.dash;
            y = h.sy + sinf(a.dash_a) * ARB_CHARGE_LEN * a.dash;
        }
        h.x = hx + (x - hx) * lift;
        h.y = hy + (y - hy) * lift;
    }
    // Mercy's seal circles it; while the seal holds, Mercy heals the others.
    BossPart& seal = boss.parts[6];
    if (bs_arb_head_alive(2) && a.mercy_sealed) {
        const BossPart& m = boss.parts[2];
        float s = bs_since(boss.born) * .004f;
        seal.x = m.x + cosf(s) * 24;
        seal.y = m.y + sinf(s) * 24;
        if (game_ms >= a.heal_at) {
            a.heal_at = game_ms + ARB_HEAL_MS;
            for (unsigned k = 0; k < 2; k++) {
                BossPart& h = boss.parts[k];
                if (bs_arb_head_alive(k) && h.u < h.v && boss.health < boss.maximum) {
                    h.u += 1;
                    h.hp = int8_t(min(127u, unsigned(h.u + .999f)));
                    boss.health += 1;
                }
            }
        }
    } else if (seal.exists && seal.kind == PK_STAR) {
        seal.exists = false; // Mercy has fallen: its seal goes with it
    }
    // Support fire: a head that is not attacking throws a pair of needles.
    unsigned alive = bs_arb_heads_alive();
    if (alive >= 2 && game_ms >= a.support_at) {
        a.support_at = game_ms + 2400;
        for (unsigned j = 0; j < 3; j++) {
            unsigned k = (boss.seq + 1 + j) % 3;
            if (!bs_arb_head_alive(k)) {
                continue;
            }
            const BossPart& h = boss.parts[k];
            float to = bs_angle_to(h.x, h.y, boss.target_x, boss.target_y);
            bs_shot_at(SF_NEEDLE, h.x, h.y, to - .14f, 2.6f);
            bs_shot_at(SF_NEEDLE, h.x, h.y, to + .14f, 2.6f);
            break;
        }
    }
    if (alive <= 1 || bs_arb_is_verdict()) {
        boss.aux[AUX_ARB_VERDICT] = 1.0f;
        bs_arb_begin_verdict();
    }
}
// What the heads may do next: each living head's pair, plus the stamps in the
// verdict. A rotation, so never the same attack twice running.
static int bs_arb_split_pick() {
    int opts[8], n = 0;
    if (bs_arb_head_alive(0)) {
        opts[n++] = AR_CHARGE;
        opts[n++] = AR_FLAMES;
    }
    if (bs_arb_head_alive(1)) {
        opts[n++] = AR_LAWCELL;
        opts[n++] = AR_LAWBEAM;
    }
    if (bs_arb_head_alive(2)) {
        opts[n++] = AR_CURTAIN;
    }
    if (boss.aux[AUX_ARB_VERDICT] > .5f) {
        opts[n++] = AR_STAMP;
    }
    if (!n) {
        return AR_STAMP;
    }
    int pick = opts[boss.seq++ % n];
    if (pick == boss.arb.last_atk && n > 1) {
        pick = opts[boss.seq++ % n];
    }
    boss.arb.last_atk = pick;
    return pick;
}
static bool bs_arb_split_attack(int id, unsigned long t) {
    switch (id) {
    case AR_CHARGE:
        return !bs_arb_head_alive(0) || bs_arb_charge(t);
    case AR_FLAMES:
        return bs_arb_flames(t);
    case AR_LAWCELL:
        return !bs_arb_head_alive(1) || bs_arb_lawcell(t);
    case AR_LAWBEAM:
        return !bs_arb_head_alive(1) || bs_arb_lawbeam(t);
    case AR_CURTAIN:
        return !bs_arb_head_alive(2) || bs_arb_curtain(t);
    case AR_STAMP:
        return bs_arb_stamp(t);
    }
    return true;
}
// A head is hit: it loses health; when it falls, a ring bursts from it.
static void bs_arb_head_hit(BossPart& p, unsigned owner, unsigned sub) {
    unsigned deal = min(sub, unsigned(max(0.0f, p.u)));
    p.u = max(0.0f, p.u - float(sub));
    p.hp = int8_t(min(127u, unsigned(p.u + 0.999f)));
    if (p.u <= 0.5f) {
        p.exists = false;
        if (p.slot == 0) {
            boss.arb.dash = 0;
        }
        bs_particles(p.x, p.y);
        BossHazard *hz = bs_hazard(HK_RING, p.x, p.y, BOSS_PI, 18, 0.85f, 750, 900);
        if (hz) {
            hz->d = 2.8f;
        }
        if (!bs_arb_heads_alive()) {
            bs_damage(owner, boss.health);
            return;
        }
    }
    bs_damage(owner, deal ? deal : sub);
}
// Mercy's seal, in phase 3: breaking it stops the healing.
static void bs_arb_mercy_seal_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    if (!laser && p.hp > int(damage)) {
        p.hp -= int8_t(damage);
        boss.flash_until = game_ms + 60;
        return;
    }
    p.exists = false;
    boss.arb.mercy_sealed = false;
    bs_particles(p.x, p.y);
    bs_damage(owner, JUROR_BREAK_DAMAGE);
}
