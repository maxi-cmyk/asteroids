#pragma once
// Act 2 Boss 3: Reckoner (Egyptian time-god & hourglass — active time-rewind, flips & echo volleys)
// & Mini 3: Scarab (Mystic pillar, cluster)

enum {
    AUX_RECK_GHOST = 0,   // buffered ghost damage waiting to be locked in at the neck
    AUX_RECK_SAND = 1,    // 0..1 sand remaining in top bulb
    AUX_RECK_FLIP = 2,    // 0..1 flip animation progress (neck takes 2x)
    AUX_RECK_CRACKED = 3, // 1 in phase 3 (cracked glass, 1.6s rewind)
    AUX_RECK_SLOW = 4,    // 1 while slow field is live
    AUX_SCARAB_OPEN = 5   // 1 while Scarab wings are open (hurtable)
};

static void bs_reckoner_begin() {
    boss.aux[AUX_RECK_SAND] = 1.0f;
    BossPart& neck = boss.parts[0];
    neck = {};
    neck.exists = true;
    neck.kind = PK_ORB;
    neck.slot = 0;
    neck.r = 16;
}
static void bs_scarab_begin() {
    boss.aux[AUX_SCARAB_OPEN] = 0.0f;
}

static void bs_reckoner_update() {
    boss.parts[0].x = boss.x - 58.0f;
    boss.parts[0].y = boss.y + 8.0f;
    if (boss.phase == 0) return;
    boss.aux[AUX_RECK_CRACKED] = boss.phase >= 3 ? 1.0f : 0.0f;
    // Drain ghost damage rewind timer: if not locked in, heal it back AND fire a reverse chrono burst!
    if (boss.aux[AUX_RECK_GHOST] > 0.5f && boss.stamp[4] && game_ms >= boss.stamp[4]) {
        unsigned rewind = unsigned(boss.aux[AUX_RECK_GHOST]);
        boss.health = min(boss.maximum, boss.health + rewind);
        boss.aux[AUX_RECK_GHOST] = 0;
        boss.stamp[4] = 0;
        bs_burst(boss.parts[0].x, boss.parts[0].y, 6, 2.2f, 0.25f);
    }
    // Sand cycle -> Hourglass Flip bursts temporal shards & opens 2x neck window
    float rate = boss.phase >= 3 ? 0.0022f : (boss.phase >= 2 ? 0.0017f : 0.0013f);
    boss.aux[AUX_RECK_SAND] -= rate;
    if (boss.aux[AUX_RECK_SAND] <= 0.0f) {
        boss.aux[AUX_RECK_SAND] = 1.0f;
        boss.aux[AUX_RECK_FLIP] = 1.0f;
        boss.stamp[5] = game_ms + 1800UL;
        bs_burst(boss.parts[0].x, boss.parts[0].y, 8, 2.1f, 0.12f);
    }
    if (boss.aux[AUX_RECK_FLIP] > 0.0f && game_ms >= boss.stamp[5]) {
        boss.aux[AUX_RECK_FLIP] = 0.0f;
    }
}

static void bs_scarab_update() {
    if (boss.phase == 0) return;
    boss.aux[AUX_SCARAB_OPEN] = (boss.atk == RE_WINGSPREAD || ((bs_since(boss.born) / 2800) % 2 == 1)) ? 1.0f : 0.0f;
}

static int bs_reckoner_pick() {
    static const int seq[4] = {RE_RAIN, RE_PENDULUM, RE_ECHO, RE_SLOW};
    return seq[boss.seq++ % 4];
}
static int bs_scarab_pick() {
    return (boss.seq++ & 1) ? RE_WINGSPREAD : RE_SUNBALL;
}

static bool bs_reckoner_run(int id, unsigned long t) {
    bool hard = !boss.mini && boss.phase >= 2;
    if (id == RE_RAIN) {
        // 3 falling cluster fireballs from ceiling SIMULTANEOUSLY with a sweeping lower pendulum beam!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            boss.scratch[0] = bs_clamp(boss.target_x - 48.0f, 36.0f, 210.0f);
            boss.scratch[1] = bs_clamp(boss.target_x + 12.0f, 96.0f, 270.0f);
            boss.scratch[2] = bs_clamp(boss.target_x + 76.0f, 150.0f, 330.0f);
            bs_hazard(HK_AIM, boss.scratch[0], 0, BOSS_PI * 0.5f, float(SCREEN_H), 0, 700, 0);
            bs_hazard(HK_AIM, boss.scratch[1], 0, BOSS_PI * 0.5f, float(SCREEN_H), 0, 700, 0);
            bs_hazard(HK_AIM, boss.scratch[2], 0, BOSS_PI * 0.5f, float(SCREEN_H), 0, 700, 0);
            float a = BOSS_PI - 0.34f;
            bs_hazard(HK_BEAM, boss.x - 58, boss.y + 42, a, 0.009f, a + 0.68f, 900, 900);
        }
        if (t >= 700 && bs_once(2)) {
            bs_shot_at(SF_FIREBALL, boss.scratch[0], 10, BOSS_PI * 0.5f, 2.0f, 0, 1300);
            bs_shot_at(SF_FIREBALL, boss.scratch[1], 10, BOSS_PI * 0.5f, 2.2f, 0, 1350);
            if (hard) bs_shot_at(SF_FIREBALL, boss.scratch[2], 10, BOSS_PI * 0.5f, 2.1f, 0, 1400);
        }
        return t >= 1850;
    }
    if (id == RE_PENDULUM) {
        // Double-pendulum scissor sweep in P2/P3 + aimed Ankh needles!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = BOSS_PI - 0.42f;
            bs_hazard(HK_BEAM, boss.x - 58, boss.y + 42, a, 0.009f, a + 0.84f, 900, 950);
            if (hard) {
                float b = BOSS_PI + 0.42f;
                bs_hazard(HK_BEAM, boss.x - 58, boss.y - 34, b, -0.009f, b - 0.84f, 900, 950);
            }
        }
        if (t >= 950 && boss.stamp[1] < 2 && t >= 950 + boss.stamp[1] * 360) {
            boss.stamp[1]++;
            float aim = bs_angle_to(boss.x - 58, boss.y + 8, boss.target_x, boss.target_y);
            bs_shot_at(SF_NEEDLE, boss.x - 58, boss.y + 8, aim - 0.14f, 3.0f);
            bs_shot_at(SF_NEEDLE, boss.x - 58, boss.y + 8, aim + 0.14f, 3.0f);
        }
        return t >= 1950;
    }
    if (id == RE_ECHO) {
        // Ankh Volley + 600 ms Temporal Echo repeating along your previous trajectory!
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            boss.scratch[0] = bs_angle_to(boss.x - 58, boss.y + 8, boss.target_x, boss.target_y);
            bs_hazard(HK_ARC, boss.x - 58, boss.y + 8, BOSS_PI, 1.4f, 30, 650, 0);
        }
        if (t >= 650 && bs_once(2)) {
            for (int k = -2; k <= 2; k++) {
                bs_shot_at(SF_BOLT, boss.x - 58, boss.y + 8, boss.scratch[0] + k * 0.16f, 2.75f);
            }
        }
        if (t >= 1220 && bs_once(3)) {
            float live = bs_angle_to(boss.x - 58, boss.y + 8, boss.target_x, boss.target_y);
            for (int k = -2; k <= 2; k++) {
                bs_shot_at(SF_SHARD, boss.x - 58, boss.y + 8, boss.scratch[0] + k * 0.14f, 2.4f);
            }
            if (hard) bs_shot_at(SF_NEEDLE, boss.x - 58, boss.y + 8, live, 3.2f);
        }
        return t >= 1700;
    }
    if (id == RE_SLOW) {
        // Dual Chrono Pools + expanding radial burst
        boss.aux[AUX_RECK_SLOW] = 1.0f;
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_POOL, bs_clamp(boss.target_x, 36.0f, 240.0f), bs_clamp(boss.target_y, 38.0f, 232.0f), 0, 0, 28, 900, 750);
            if (hard) {
                bs_hazard(HK_POOL, bs_clamp(boss.target_x + 70.0f, 96.0f, 280.0f), bs_clamp(SCREEN_H - boss.target_y, 38.0f, 232.0f), 0, 0, 26, 900, 750);
            }
        }
        if (t >= 800 && bs_once(2)) {
            bs_burst(boss.x - 58, boss.y + 8, hard ? 12 : 8, 2.0f, 0.25f);
        }
        if (t >= 1750) {
            boss.aux[AUX_RECK_SLOW] = 0;
            return true;
        }
        return false;
    }
    if (id == RE_SUNBALL) {
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            float a = bs_angle_to(boss.x - 10, boss.y - 26, boss.target_x, boss.target_y);
            boss.scratch[0] = a;
            bs_hazard(HK_ARC, boss.x - 10, boss.y - 26, a, 0.6f, 22, 650, 0);
        }
        if (t >= 650 && bs_once(2)) {
            bs_shot_at(SF_FIREBALL, boss.x - 10, boss.y - 26, boss.scratch[0], 2.3f, 0, 1350);
        }
        return t >= 1350;
    }
    if (id == RE_WINGSPREAD) {
        if (bs_once(0)) {
            boss.stamp[1] = 0;
            bs_hazard(HK_ARC, boss.x - 20, boss.y, BOSS_PI, 1.1f, 24, 650, 0);
        }
        if (t >= 650 && bs_once(2)) {
            for (int i = -2; i <= 2; i++) bs_shot_at(SF_SHARD, boss.x - 20, boss.y, BOSS_PI + i * 0.24f, 2.4f);
        }
        return t >= 1300;
    }
    return true;
}

static void bs_reckoner_circles() {
    // Narrow hourglass neck (locks in all ghost health + takes 2x during flip!)
    bs_circle(boss.parts[0].x, boss.parts[0].y, 16, BC_PART, 0, 3);
    // Main deity body: deals ghost health (or locks directly on laser)
    bs_circle(boss.x + 6, boss.y, 42, BC_CORE, 0, 3);
}
static unsigned bs_reckoner_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x + 6, boss.y, 36);
    bs_guard_body(out, n, boss.parts[0].x, boss.parts[0].y, 14);
    return n;
}
static unsigned bs_reckoner_soak(unsigned damage, bool laser) {
    if (laser) {
        boss.aux[AUX_RECK_GHOST] = 0;
        boss.stamp[4] = 0;
        return damage;
    }
    boss.aux[AUX_RECK_GHOST] += float(damage);
    unsigned long win = boss.phase >= 3 ? 1600UL : (boss.phase >= 2 ? 2200UL : 3000UL);
    boss.stamp[4] = game_ms + win;
    return damage;
}
static void bs_reckoner_hit(BossPart&, unsigned owner, unsigned damage, bool laser) {
    boss.aux[AUX_RECK_GHOST] = 0;
    boss.stamp[4] = 0;
    unsigned sub = laser ? damage * bs_ops().k : damage;
    if (boss.aux[AUX_RECK_FLIP] > 0.5f) sub *= 2;
    bs_damage(owner, sub);
}

static void bs_scarab_circles() {
    if (boss.aux[AUX_SCARAB_OPEN] > 0.5f) {
        bs_circle(boss.x, boss.y, 26, BC_CORE, 0, 3);
    } else {
        bs_circle(boss.x, boss.y, 26, BC_BLOCK, 0, 1);
        bs_circle(boss.x, boss.y, 22, BC_CORE, 0, 2); // Beam pierces shell
    }
}
static unsigned bs_scarab_body(float *out) {
    unsigned n = 0;
    bs_guard_body(out, n, boss.x, boss.y, 24);
    return n;
}

static const BossOps OPS_RECKONER = {
    370, 136, 5, 3, {65, 34}, {780, 600, 460},
    bs_reckoner_begin, bs_reckoner_update, bs_reckoner_pick, bs_reckoner_run,
    bs_reckoner_circles, bs_reckoner_body, nullptr, bs_reckoner_soak, bs_reckoner_hit,
};
static const BossOps OPS_SCARAB = {
    360, 140, 4, 1, {0, 0}, {1000, 880, 880},
    bs_scarab_begin, bs_scarab_update, bs_scarab_pick, bs_reckoner_run,
    bs_scarab_circles, bs_scarab_body, nullptr, nullptr, nullptr,
};
