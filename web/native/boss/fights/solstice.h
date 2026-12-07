#pragma once
// Solstice (Wave 28 The Rift mini-boss, S10.3): a Dyson Sphere megastructure
// enclosing a supermassive Quasi-Star. Two orbiting Key-Star siphon nodes
// shield the Dyson shell; breaking either cracks the petals open for 3.0 s of
// direct Quasi-Star core damage.

enum {
    AUX_SOL_PHASE = 0,   // continuous shell rotation
    AUX_SOL_CRACKED = 1, // 0..1 Dyson petals open / core exposed
};
enum {
    STAMP_SOL_OPEN_UNTIL = 0,
};

static const BossRow SEQ_SOLSTICE[] = {{2, SA_SWEEP, SA_BURST}};

static void bs_sol_spawn_keys() {
    for (unsigned i = 0; i < 2; i++) {
        BossPart& p = boss.parts[i];
        p = {};
        p.exists = true;
        p.kind = PK_STAR;
        p.slot = i;
        p.r = 10;
        p.hp = 4;
        p.hp_max = 4;
    }
}

static void bs_sol_begin() {
    bs_sol_spawn_keys();
    boss.aux[AUX_SOL_PHASE] = 0;
    boss.aux[AUX_SOL_CRACKED] = 0;
}

static void bs_sol_update() {
    boss.aux[AUX_SOL_PHASE] += FRAME_TIME_MS * 0.0018f;
    bool open = game_ms < boss.stamp[STAMP_SOL_OPEN_UNTIL];
    if (!open && (!boss.parts[0].exists || !boss.parts[1].exists)) {
        // Window finished: Dyson shell closes and Key-Star nodes reform.
        bs_sol_spawn_keys();
    }
    float target = open ? 1.0f : 0.0f;
    boss.aux[AUX_SOL_CRACKED] += (target - boss.aux[AUX_SOL_CRACKED]) * 0.2f;
    float ang = -boss.aux[AUX_SOL_PHASE] * 1.3f;
    for (unsigned i = 0; i < 2; i++) {
        if (!boss.parts[i].exists) {
            continue;
        }
        float a = ang + i * BOSS_PI;
        boss.parts[i].x = boss.x + cosf(a) * 53.0f;
        boss.parts[i].y = boss.y + sinf(a) * 38.0f;
    }
}

static int bs_sol_pick() {
    return bs_seq_pick(SEQ_SOLSTICE, 1);
}

static bool bs_sol_run(int id, unsigned long t) {
    if (id == SA_SWEEP) {
        if (bs_at(t, 0)) {
            float a = bs_angle_to(boss.x, boss.y, boss.target_x, boss.target_y);
            float sweep = (boss.cycle % 2 ? 1.0f : -1.0f) * 0.0085f;
            BossHazard *h = bs_hazard(
                    HK_BEAM, boss.x, boss.y, a - sweep * 25.0f, 0, a, 900, 950);
            if (h) {
                h->d = sweep;
            }
        }
        return t >= 1900;
    }
    if (id == SA_BURST) {
        if (bs_at(t, 0)) {
            float tx = bs_clamp(boss.x - 120.0f, 140.0f, 300.0f);
            float ty = bs_clamp(boss.target_y, 64.0f, 206.0f);
            BossShot *s = bs_shot(SF_NOVA, boss.x - 24, boss.y, 0, 0, 2, 1150);
            if (s) {
                s->bx = tx;
                s->by = ty;
                s->amp = 8;
                s->turn = 1.65f;
                s->phase = bs_angle_to(tx, ty, boss.target_x, boss.target_y);
            }
        }
        return t >= 1300;
    }
    return true;
}

static void bs_sol_circles() {
    bool open = boss.aux[AUX_SOL_CRACKED] > 0.45f;
    bs_circle(boss.x, boss.y, 26, BC_CORE, 0, open ? 3 : 2);
    if (!open) {
        bs_circle(boss.x, boss.y, 38, BC_BLOCK, 0, 1);
        for (unsigned i = 0; i < 2; i++) {
            if (boss.parts[i].exists) {
                bs_circle(boss.parts[i].x,
                          boss.parts[i].y,
                          boss.parts[i].r + 2,
                          BC_PART,
                          i,
                          3);
            }
        }
    }
}

static unsigned bs_sol_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 34);
    return n;
}

static void
bs_sol_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    if (p.kind != PK_STAR) {
        return;
    }
    unsigned hurt = laser ? p.hp : damage;
    p.hp = hurt >= (unsigned)p.hp ? 0 : p.hp - hurt;
    if (p.hp <= 0) {
        p.exists = false;
        bs_particles(p.x, p.y);
        // Breaking either Key-Star cracks the Dyson Sphere open for 3.0 s!
        boss.parts[0].exists = false;
        boss.parts[1].exists = false;
        boss.stamp[STAMP_SOL_OPEN_UNTIL] = game_ms + 3000;
        bs_damage(owner, bs_ops().k);
        display_shake(1);
    }
}

static const BossOps OPS_SOLSTICE = {368,
                                     135,
                                     5,
                                     1,
                                     {0, 0},
                                     {900, 900, 900},
                                     bs_sol_begin,
                                     bs_sol_update,
                                     bs_sol_pick,
                                     bs_sol_run,
                                     bs_sol_circles,
                                     bs_sol_body,
                                     nullptr,
                                     nullptr,
                                     bs_sol_hit};
