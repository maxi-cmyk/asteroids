#pragma once
// C2 Endless prestige laps, 8 new rock types, deterministic non-repeating
// patterns, and prestige / P1-region intro cards. Web-HD layer only: the shared
// engine/src/asteroid.cpp stays untouched for the ESP32 handheld build.

enum RockKind : uint8_t {
    RK_NORMAL = 0,
    RK_COMET = 1,
    RK_MISSILE = 2,
    RK_CLUSTER = 3,
    RK_IRON = 4,
    RK_MINE = 5,
    RK_MAGNET = 6,
    RK_SWARM = 7,
    RK_PHASE = 8,
    RK_SHARD = 9,
    RK_MINE_SHOT = 10,
};
static_assert(RK_MAGNET == ARB_MAGNET_ROCK, "the Arbiter's pans drop magnet rocks");

enum RockEventKind : uint8_t {
    RE_NONE = 0,
    RE_COMET = 1,
    RE_MISSILE = 2,
    RE_CLUSTER = 3,
    RE_IRON = 4,
    RE_MINE = 5,
    RE_MAGNET = 6,
    RE_SWARM = 7,
    RE_PHASE = 8,
    RE_SHARD = 9,
    RE_MINE_BURST = 10,
    RE_IRON_CLANG = 11,
};

struct RockMeta {
    uint8_t kind = RK_NORMAL;
    uint8_t hp = 1;
    uint8_t state = 0;
    uint8_t wave_mode = 0; // swarm formation / phase seed
    unsigned long timer_ms = 0;
    unsigned long flash_ms = 0;
    float base_y = 0;
    float speed = 0;
};

struct RockWarn {
    bool active = false;
    uint8_t kind = RK_NORMAL;
    float y = 0;
    unsigned long ms_left = 0;
    float speed = 0;
};

static const unsigned ROCK_WARN_MAX = 4;
static const unsigned long COMET_WARN_MS = 800;
static const unsigned long MISSILE_WARN_MS = 700;
static const unsigned long MISSILE_SPUTTER_MS = 3400;
static const unsigned long MISSILE_BURNOUT_MS = 4000;
static const unsigned long MINE_IDLE_MS = 900;
static const unsigned long MINE_PULSE1_MS = 1700;
static const unsigned long MINE_PULSE2_MS = 2400;
static const unsigned long MINE_DETONATE_MS = 3100;
static const unsigned long MINE_SHOT_LIFE_MS = 720;
static const unsigned long PHASE_SOLID_MS = 2000;
static const unsigned long PHASE_OUT_MS = 2500;
static const unsigned long PHASE_GHOST_MS = 4000;
static const unsigned long PHASE_CYCLE_MS = 4800; // 800ms phase-in warning
static const unsigned long PRESTIGE_TITLE_MS = 5000;
static const unsigned long PRESTIGE_INTRO_MS = 2500;

static RockMeta rock_meta[ASTEROID_MAX] = {};
static RockWarn rock_warns[ROCK_WARN_MAX] = {};
static uint32_t rock_run_seed = 1;
static unsigned run_start_prestige = 0;
static uint16_t prestige_last_wave = 0;
static uint16_t prestige_spawn_index = 0;
static unsigned long prestige_card_ms = 0;
static unsigned long prestige_card_duration = 0;
static uint8_t prestige_card_kind = 0;
static unsigned prestige_card_num = 0;
static uint32_t rock_event_seq = 0;
static uint8_t rock_event_kind = 0;
static float rock_event_x = 0;
static float rock_event_y = 0;
static uint8_t practice_rock_kind = 0; // 1..8 when practising a single rock type

static void rock_emit_event(uint8_t kind, float x, float y) {
    rock_event_seq++;
    rock_event_kind = kind;
    rock_event_x = x;
    rock_event_y = y;
}

static void rocks_clear_meta() {
    memset(rock_meta, 0, sizeof(rock_meta));
    memset(rock_warns, 0, sizeof(rock_warns));
}

static void rocks_reset_run(unsigned start_prestige = 0) {
    rocks_clear_meta();
    run_start_prestige = start_prestige;
    prestige_last_wave = 0;
    prestige_spawn_index = 0;
    prestige_card_ms = 0;
    prestige_card_duration = 0;
    prestige_card_kind = 0;
    prestige_card_num = 0;
    rock_event_seq = 0;
    rock_event_kind = 0;
    rock_event_x = 0;
    rock_event_y = 0;
    // Defer drawing rock_run_seed until Prestige >= 1 so Prestige 0 / Act 1 /
    // boss practice keep the exact same PRNG sequence bit-for-bit.
    rock_run_seed = 0;
}

static uint32_t rock_ensure_seed() {
    if (!rock_run_seed) {
        rock_run_seed = rock_random_bounded(0x7FFFFFFFu) ^ 0x5A3C91E7u;
        if (!rock_run_seed) {
            rock_run_seed = 1;
        }
    }
    return rock_run_seed;
}

static uint32_t rock_hash(uint32_t a, uint32_t b, uint32_t c, uint32_t d) {
    uint32_t h = a * 0x9E3779B1u ^ b * 0x85EBCA77u ^ c * 0xC2B2AE3Du ^ d * 0x27D4EB2Fu;
    h ^= h >> 16;
    h *= 0x7FEB352Du;
    h ^= h >> 15;
    h *= 0x846CA68Bu;
    h ^= h >> 16;
    return h;
}

static bool rock_is_intangible(int idx) {
    if (idx < 0 || idx >= ASTEROID_MAX || !rocks[idx].active) {
        return true;
    }
    return rock_meta[idx].kind == RK_PHASE
           && (rock_meta[idx].state == 2 || rock_meta[idx].state == 3);
}

static bool rock_is_shootable(int idx) {
    if (idx < 0 || idx >= ASTEROID_MAX || !rocks[idx].active) {
        return false;
    }
    if (rock_meta[idx].kind == RK_MINE_SHOT) {
        return false;
    }
    return !rock_is_intangible(idx);
}

static uint32_t rock_points_at(int idx) {
    if (idx < 0 || idx >= ASTEROID_MAX) {
        return 0;
    }
    switch (rock_meta[idx].kind) {
    case RK_COMET:
        return SCORE_SMALL * 2U;
    case RK_MISSILE:
        return SCORE_SMALL * 3U;
    case RK_CLUSTER:
        return SCORE_SMALL * 2U;
    case RK_IRON:
        return SCORE_SMALL * 4U;
    case RK_MINE:
        return SCORE_SMALL * 2U;
    case RK_MAGNET:
        return SCORE_SMALL * 2U;
    case RK_SWARM:
        return SCORE_SMALL;
    case RK_PHASE:
        return SCORE_SMALL * 2U;
    case RK_SHARD:
        return SCORE_SMALL;
    case RK_MINE_SHOT:
        return 0U;
    default:
        return asteroid_points(rocks[idx].size);
    }
}

static int rock_alloc_slot() {
    for (int i = 0; i < ASTEROID_MAX; i++) {
        if (!rocks[i].active) {
            return i;
        }
    }
    return -1;
}

static float rock_prestige_speed_scale(unsigned prestige) {
    unsigned capped = min(prestige, 8u);
    return 1.0f + 0.08f * float(capped);
}

static void rock_sync_scoring_base() {
    unsigned prestige = prestige_for_wave(wave_number);
    uint8_t base = prestige + 1u > SCORE_MAX_BASE_MULTIPLIER
                           ? SCORE_MAX_BASE_MULTIPLIER
                           : uint8_t(prestige + 1u);
    scoring_set_base(base);
    if (run_best_multiplier < scoring_multiplier()) {
        run_best_multiplier = scoring_multiplier();
    }
}

static void rock_trigger_prestige_card(unsigned prestige) {
    if (prestige == 0 || practice_mode || level_run.active) {
        return;
    }
    prestige_card_ms = FRAME_TIME_MS;
    prestige_card_num = prestige;
    if (prestige == 1) {
        prestige_card_kind = RK_COMET;
        prestige_card_duration = PRESTIGE_TITLE_MS + PRESTIGE_INTRO_MS;
    } else if (prestige == 2) {
        prestige_card_kind = 9; // Swarm & Phase rock together
        prestige_card_duration = PRESTIGE_TITLE_MS + PRESTIGE_INTRO_MS;
    } else {
        prestige_card_kind = 10; // Title only (5s)
        prestige_card_duration = PRESTIGE_TITLE_MS;
    }
}

static void rock_trigger_region_card(uint8_t kind) {
    if (practice_mode || level_run.active || kind < RK_COMET || kind > RK_PHASE) {
        return;
    }
    prestige_card_ms = FRAME_TIME_MS;
    prestige_card_num = 0;
    prestige_card_kind = kind;
    prestige_card_duration = PRESTIGE_INTRO_MS;
}

static bool rock_card_active() {
    return prestige_card_ms > 0 && prestige_card_ms <= prestige_card_duration;
}

static void rock_card_tick(bool fire_pressed) {
    if (!rock_card_active()) {
        prestige_card_ms = 0;
        return;
    }
    // Any fire press skips the explanation panel, never the 5 s PRESTIGE N title.
    bool in_explanation = prestige_card_num > 0
                                  ? prestige_card_ms >= PRESTIGE_TITLE_MS
                                  : prestige_card_ms >= 240;
    if (fire_pressed && in_explanation) {
        prestige_card_ms = 0;
        prestige_card_duration = 0;
        prestige_card_kind = 0;
        prestige_card_num = 0;
        next_spawn_ms = game_ms + SPAWN_WARNING_MS;
        return;
    }
    prestige_card_ms += FRAME_TIME_MS;
    if (prestige_card_ms > prestige_card_duration) {
        prestige_card_ms = 0;
        prestige_card_duration = 0;
        prestige_card_kind = 0;
        prestige_card_num = 0;
        next_spawn_ms = game_ms + SPAWN_WARNING_MS;
    }
}

static int rock_spawn_special(uint8_t kind,
                              float x,
                              float y,
                              float vx,
                              float vy,
                              float speed_hint = 0.0f) {
    int slot = rock_alloc_slot();
    if (slot < 0) {
        return -1;
    }
    Asteroid& r = rocks[slot];
    r = {};
    r.active = true;
    r.position_x = x;
    r.position_y = y;
    r.velocity_x = vx;
    r.velocity_y = vy;
    r.angle = 0;
    r.rotation_speed = 0.04f;

    RockMeta& m = rock_meta[slot];
    m = {};
    m.kind = kind;
    m.hp = 1;
    m.state = 0;
    m.base_y = y;
    m.speed = speed_hint > 0 ? speed_hint : sqrtf(vx * vx + vy * vy);

    switch (kind) {
    case RK_COMET:
        r.size = AST_SMALL;
        r.radius = 8;
        r.rotation_speed = 0;
        rock_emit_event(RE_COMET, x, y);
        break;
    case RK_MISSILE:
        r.size = AST_SMALL;
        r.radius = 9;
        r.angle = 3.14159265f; // flying left
        r.rotation_speed = 0;
        rock_emit_event(RE_MISSILE, x, y);
        break;
    case RK_CLUSTER:
        r.size = AST_LARGE;
        r.radius = 16;
        r.rotation_speed = 0.035f;
        break;
    case RK_IRON:
        r.size = AST_LARGE;
        r.radius = 16;
        r.rotation_speed = 0.025f;
        m.hp = 3;
        break;
    case RK_MINE:
        r.size = AST_MEDIUM;
        r.radius = 12;
        r.rotation_speed = 0.02f;
        break;
    case RK_MAGNET:
        r.size = AST_MEDIUM;
        r.radius = 14;
        r.rotation_speed = 0.03f;
        m.state = boss_assist_calm ? 1 : 0;
        break;
    case RK_SWARM:
        r.size = AST_SMALL;
        r.radius = 6;
        r.rotation_speed = 0;
        break;
    case RK_PHASE:
        r.size = AST_MEDIUM;
        r.radius = 13;
        r.rotation_speed = 0.03f;
        break;
    case RK_SHARD:
        r.size = AST_SMALL;
        r.radius = 5;
        r.rotation_speed = 0.08f;
        break;
    case RK_MINE_SHOT:
        r.size = AST_SMALL;
        r.radius = 3;
        r.rotation_speed = 0;
        break;
    default:
        r.size = AST_LARGE;
        r.radius = ASTEROID_LARGE_R;
        break;
    }
    return slot;
}

static bool rock_queue_warn(uint8_t kind, float y, unsigned long ms, float speed) {
    for (unsigned i = 0; i < ROCK_WARN_MAX; i++) {
        if (!rock_warns[i].active) {
            rock_warns[i] = {true, kind, y, ms, speed};
            return true;
        }
    }
    return false;
}

static void rock_spawn_swarm(float base_y, float base_speed, uint8_t formation) {
    int count = formation == 1 ? 5 : 6;
    if (free_slots() < count) {
        count = max(1, free_slots());
    }
    float sx = SCREEN_W + 18.0f;
    float vx = -max(2.6f, base_speed * 1.15f);
    rock_emit_event(RE_SWARM, SCREEN_W - 10.0f, base_y);
    for (int i = 0; i < count; i++) {
        float x = sx + float(i) * 18.0f;
        float y = base_y;
        if (formation == 1) {
            // V-wedge pointing left
            int rank = (i + 1) / 2;
            int side = (i % 2 == 1) ? -1 : 1;
            x = sx + float(rank) * 18.0f;
            y = constrain(base_y + float(side * rank) * 16.0f,
                          float(HUD_HEIGHT + 16),
                          float(SCREEN_H - 16));
        } else if (formation == 2) {
            // Sine wave formation
            x = sx + float(i) * 16.0f;
            y = constrain(base_y + sinf(float(i) * 0.9f) * 26.0f,
                          float(HUD_HEIGHT + 18),
                          float(SCREEN_H - 18));
        }
        int slot = rock_spawn_special(RK_SWARM, x, y, vx, 0.0f);
        if (slot >= 0) {
            rock_meta[slot].wave_mode = formation;
            rock_meta[slot].base_y = y;
            rock_meta[slot].timer_ms = unsigned(i) * 180u;
        }
    }
}

static void rock_spawn_cluster_shards(float x, float y, float base_angle) {
    rock_emit_event(RE_CLUSTER, x, y);
    const float shard_speed = 3.1f;
    for (int k = 0; k < 6; k++) {
        float a = base_angle + float(k) * (6.2831853f / 6.0f);
        rock_spawn_special(RK_SHARD,
                           x + cosf(a) * 10.0f,
                           y + sinf(a) * 10.0f,
                           cosf(a) * shard_speed,
                           sinf(a) * shard_speed,
                           shard_speed);
    }
}

static void rock_spawn_mine_burst(float x, float y) {
    rock_emit_event(RE_MINE_BURST, x, y);
    particles_spawn(x, y);
    const float shot_speed = 2.65f;
    for (int k = 0; k < 8; k++) {
        float a = float(k) * (6.2831853f / 8.0f);
        rock_spawn_special(RK_MINE_SHOT,
                           x + cosf(a) * 8.0f,
                           y + sinf(a) * 8.0f,
                           cosf(a) * shot_speed,
                           sinf(a) * shot_speed,
                           shot_speed);
    }
}

// Applies damage to rock[idx]. Returns true if destroyed, false if it survived
// (e.g. Iron rock taking 1 of 3 hits). Handles Cluster burst & Beam 1-hit Iron!
static bool rock_apply_hit(int idx, uint8_t damage, bool is_laser, bool allow_split) {
    if (idx < 0 || idx >= ASTEROID_MAX || !rocks[idx].active) {
        return false;
    }
    RockMeta& m = rock_meta[idx];
    if (m.kind == RK_IRON && !is_laser && m.hp > damage) {
        m.hp -= damage;
        m.flash_ms = 160;
        m.state = 1;
        rock_emit_event(RE_IRON_CLANG, rocks[idx].position_x, rocks[idx].position_y);
        sound_play(SFX_ASTEROID_SMALL);
        return false;
    }

    Asteroid parent = rocks[idx];
    uint8_t kind = m.kind;
    rocks[idx].active = false;
    m = {};
    particles_spawn(parent.position_x, parent.position_y);

    if (kind == RK_CLUSTER) {
        rock_spawn_cluster_shards(parent.position_x, parent.position_y, parent.angle);
    } else if (kind == RK_NORMAL && allow_split && parent.size != AST_SMALL) {
        // Record which slots were inactive before split so their metadata stays RK_NORMAL.
        split_asteroid(parent);
        for (int i = 0; i < ASTEROID_MAX; i++) {
            if (rocks[i].active && rock_meta[i].kind != RK_NORMAL && rock_meta[i].hp == 0) {
                rock_meta[i] = {};
            }
        }
    } else if (kind >= RK_COMET && kind <= RK_PHASE) {
        rock_emit_event(kind, parent.position_x, parent.position_y);
    }
    return true;
}

static bool rock_any_active_or_warn() {
    if (asteroid_active_count() > 0) {
        return true;
    }
    for (unsigned i = 0; i < ROCK_WARN_MAX; i++) {
        if (rock_warns[i].active) {
            return true;
        }
    }
    return false;
}

// Picks the next rock kind for a Prestige >= 1 wave deterministically from
// (rock_run_seed, prestige, lap_wave, spawn_index).
static uint8_t rock_pick_prestige_kind(unsigned prestige,
                                       unsigned lap_wave,
                                       uint16_t spawn_idx) {
    uint32_t h = rock_hash(rock_ensure_seed(), prestige, lap_wave, spawn_idx);
    uint32_t roll = h % 100u;

    if (prestige == 1) {
        // Prestige 1 introduces the 6 Campaign 2 rocks, 1 per 5-wave region:
        // R0 (W1-5): Comet; R1 (W6-10): Missile; R2 (W11-15): Cluster;
        // R3 (W16-20): Iron; R4 (W21-25): Mine; R5 (W26-30): Magnet.
        unsigned region = (lap_wave - 1u) / 5u; // 0..5
        uint8_t newest = uint8_t(RK_COMET + min(region, 5u));
        if (spawn_idx == 0) {
            return newest; // guarantee the region's new rock appears right away
        }
        if (roll < 45u) {
            return newest;
        }
        if (region > 0 && roll < 80u) {
            return uint8_t(RK_COMET + ((h >> 8) % region));
        }
        return RK_NORMAL;
    }

    if (prestige == 2) {
        // Prestige 2: all 6 Campaign 2 rocks + Swarm & Phase rock (Endless-only).
        if (spawn_idx == 0) {
            return (lap_wave % 2 == 1) ? RK_SWARM : RK_PHASE;
        }
        if (roll < 36u) {
            return ((h >> 8) % 2 == 0) ? RK_SWARM : RK_PHASE;
        }
        if (roll < 86u) {
            return uint8_t(RK_COMET + ((h >> 12) % 6u));
        }
        return RK_NORMAL;
    }

    // Prestige 3+: full remix of all 8 rock types, heavier share of specials.
    if (roll < 90u) {
        return uint8_t(RK_COMET + ((h >> 8) % 8u));
    }
    return RK_NORMAL;
}

static void rock_spawn_one_kind(uint8_t kind,
                                float y,
                                float base_speed,
                                uint32_t seed_bits) {
    float clamped_y = constrain(y, float(HUD_HEIGHT + 22), float(SCREEN_H - 22));
    switch (kind) {
    case RK_COMET: {
        float spd = max(5.6f, base_speed * 2.15f);
        if (!rock_queue_warn(RK_COMET, clamped_y, COMET_WARN_MS, spd)) {
            rock_spawn_special(RK_COMET, SCREEN_W + 14.0f, clamped_y, -spd, 0.0f, spd);
        }
        break;
    }
    case RK_MISSILE: {
        float spd = max(3.1f, base_speed * 1.25f);
        if (!rock_queue_warn(RK_MISSILE, clamped_y, MISSILE_WARN_MS, spd)) {
            rock_spawn_special(RK_MISSILE, SCREEN_W + 12.0f, clamped_y, -spd, 0.0f, spd);
        }
        break;
    }
    case RK_CLUSTER: {
        float spd = max(1.6f, base_speed * 0.78f);
        float vy = (float(int(seed_bits % 11) - 5)) * 0.08f;
        rock_spawn_special(RK_CLUSTER, SCREEN_W + 18.0f, clamped_y, -spd, vy, spd);
        break;
    }
    case RK_IRON: {
        float spd = max(1.45f, base_speed * 0.72f);
        float vy = (float(int(seed_bits % 9) - 4)) * 0.06f;
        rock_spawn_special(RK_IRON, SCREEN_W + 18.0f, clamped_y, -spd, vy, spd);
        break;
    }
    case RK_MINE: {
        float spd = max(1.05f, base_speed * 0.52f);
        rock_spawn_special(RK_MINE, SCREEN_W + 14.0f, clamped_y, -spd, 0.0f, spd);
        break;
    }
    case RK_MAGNET: {
        float spd = max(1.35f, base_speed * 0.65f);
        float vy = (float(int(seed_bits % 7) - 3)) * 0.07f;
        rock_spawn_special(RK_MAGNET, SCREEN_W + 16.0f, clamped_y, -spd, vy, spd);
        break;
    }
    case RK_SWARM: {
        uint8_t formation = uint8_t(seed_bits % 3u);
        rock_spawn_swarm(clamped_y, base_speed, formation);
        break;
    }
    case RK_PHASE: {
        float spd = max(1.7f, base_speed * 0.85f);
        float vy = (float(int(seed_bits % 11) - 5)) * 0.08f;
        int slot = rock_spawn_special(RK_PHASE, SCREEN_W + 16.0f, clamped_y, -spd, vy, spd);
        if (slot >= 0) {
            // Start solid for at least 1.4s so entrance is always fair & readable.
            rock_meta[slot].timer_ms = (seed_bits % 600u);
        }
        break;
    }
    default: {
        float spd = max(1.8f, base_speed);
        float vy = (float(int(seed_bits % 13) - 6)) * 0.10f;
        int before[ASTEROID_MAX] = {};
        for (int i = 0; i < ASTEROID_MAX; i++) {
            before[i] = rocks[i].active ? 1 : 0;
        }
        AsteroidSize sz = AsteroidSize(seed_bits % 3u);
        spawn_asteroid(SCREEN_W + 16.0f, clamped_y, sz, -spd, vy);
        for (int i = 0; i < ASTEROID_MAX; i++) {
            if (!before[i] && rocks[i].active) {
                rock_meta[i] = {};
                rock_meta[i].kind = RK_NORMAL;
                rock_meta[i].hp = 1;
            }
        }
        break;
    }
    }
}

static void rock_update_warns() {
    for (unsigned i = 0; i < ROCK_WARN_MAX; i++) {
        RockWarn& w = rock_warns[i];
        if (!w.active) {
            continue;
        }
        if (w.ms_left > FRAME_TIME_MS) {
            w.ms_left -= FRAME_TIME_MS;
        } else {
            w.active = false;
            rock_spawn_special(w.kind,
                               SCREEN_W + 14.0f,
                               w.y,
                               -w.speed,
                               0.0f,
                               w.speed);
        }
    }
}

// Updates per-kind behaviours (homing missiles, mine pulse/burst, magnet pull,
// swarm wave oscillation, phase blinking, iron hit-flash, shard/shot lifetime).
static void rocks_tick_specials(bool move_normal_too) {
    rock_update_warns();

    for (int i = 0; i < ASTEROID_MAX; i++) {
        Asteroid& r = rocks[i];
        if (!r.active) {
            rock_meta[i] = {};
            continue;
        }
        RockMeta& m = rock_meta[i];
        if (m.kind == RK_NORMAL) {
            if (move_normal_too) {
                r.position_x += r.velocity_x;
                r.position_y += r.velocity_y;
                r.angle += r.rotation_speed;
                if (r.position_y < HUD_HEIGHT + r.radius) {
                    r.position_y = HUD_HEIGHT + r.radius;
                    r.velocity_y = fabsf(r.velocity_y);
                } else if (r.position_y > SCREEN_H - r.radius) {
                    r.position_y = SCREEN_H - r.radius;
                    r.velocity_y = -fabsf(r.velocity_y);
                }
                if (r.position_x < -r.radius - 8) {
                    r.active = false;
                    m = {};
                }
            }
            continue;
        }

        m.timer_ms += FRAME_TIME_MS;

        if (m.kind == RK_IRON) {
            if (m.flash_ms > 0) {
                m.flash_ms -= min(m.flash_ms, (unsigned long)FRAME_TIME_MS);
                m.state = m.flash_ms > 0 ? 1 : 0;
            }
        } else if (m.kind == RK_MISSILE) {
            if (m.timer_ms >= MISSILE_BURNOUT_MS) {
                particles_spawn(r.position_x, r.position_y);
                r.active = false;
                m = {};
                continue;
            }
            m.state = m.timer_ms >= MISSILE_SPUTTER_MS ? 1 : 0;
            // Home toward nearest alive ship at a limited turn rate (1.55 rad/s).
            float tx = ship.position_x, ty = ship.position_y;
            bool has_target = false;
            float best_d2 = 1e12f;
            for (unsigned p = 0; p < boss_hull_n; p++) {
                if (boss_hulls[p] && boss_hulls[p]->alive) {
                    float dx = boss_hulls[p]->position_x - r.position_x;
                    float dy = boss_hulls[p]->position_y - r.position_y;
                    float d2 = dx * dx + dy * dy;
                    if (d2 < best_d2) {
                        best_d2 = d2;
                        tx = boss_hulls[p]->position_x;
                        ty = boss_hulls[p]->position_y;
                        has_target = true;
                    }
                }
            }
            if (has_target) {
                float desired = bs_atan2(ty - r.position_y, tx - r.position_x);
                float diff = desired - r.angle;
                while (diff > 3.14159265f) {
                    diff -= 6.2831853f;
                }
                while (diff < -3.14159265f) {
                    diff += 6.2831853f;
                }
                const float max_turn = 0.031f; // ~1.55 rad/s at 50 Hz
                r.angle += constrain(diff, -max_turn, max_turn);
                float spd = m.speed > 0 ? m.speed : 3.2f;
                r.velocity_x = cosf(r.angle) * spd;
                r.velocity_y = sinf(r.angle) * spd;
            }
        } else if (m.kind == RK_MINE) {
            if (r.position_x > SCREEN_W - 14.0f) {
                m.timer_ms = 0;
                m.state = 0;
            } else if (m.timer_ms >= MINE_DETONATE_MS) {
                float mx = r.position_x, my = r.position_y;
                r.active = false;
                m = {};
                rock_spawn_mine_burst(mx, my);
                continue;
            } else if (m.timer_ms >= MINE_PULSE2_MS) {
                m.state = 3; // imminent
            } else if (m.timer_ms >= MINE_PULSE1_MS) {
                m.state = 2; // pulse 2
            } else if (m.timer_ms >= MINE_IDLE_MS) {
                m.state = 1; // pulse 1
            } else {
                m.state = 0; // idle
            }
        } else if (m.kind == RK_MAGNET) {
            m.state = boss_assist_calm ? 1 : 0;
            if (!boss_assist_calm && r.position_x < SCREEN_W + 10.0f
                && r.position_x > -10.0f) {
                const float pull_radius = 150.0f;
                for (unsigned p = 0; p < boss_hull_n; p++) {
                    Ship *hull = boss_hulls[p];
                    if (!hull || !hull->alive) {
                        continue;
                    }
                    float dx = r.position_x - hull->position_x;
                    float dy = r.position_y - hull->position_y;
                    float d = sqrtf(dx * dx + dy * dy);
                    if (d > 14.0f && d < pull_radius) {
                        float strength = 0.55f * (1.0f - d / pull_radius);
                        hull->position_x = constrain(
                                hull->position_x + (dx / d) * strength,
                                float(SHIP_MIN_X),
                                float(SHIP_MAX_X));
                        hull->position_y = constrain(
                                hull->position_y + (dy / d) * strength,
                                float(SHIP_MIN_Y),
                                float(SHIP_MAX_Y));
                    }
                }
            }
        } else if (m.kind == RK_SWARM) {
            if (m.wave_mode == 2) {
                float vy = cosf(float(m.timer_ms) * 0.0065f) * 1.45f;
                r.velocity_y = vy;
                m.state = vy < -0.35f ? 1 : vy > 0.35f ? 2 : 0;
            } else {
                m.state = 0;
            }
        } else if (m.kind == RK_PHASE) {
            unsigned long phase = m.timer_ms % PHASE_CYCLE_MS;
            if (phase < PHASE_SOLID_MS) {
                m.state = 0; // solid
            } else if (phase < PHASE_OUT_MS) {
                m.state = 1; // phase-out flicker (still solid)
            } else if (phase < PHASE_GHOST_MS) {
                m.state = 2; // ghost (intangible)
            } else {
                m.state = 3; // phase-in warning (800ms intangible telegraph)
            }
        } else if (m.kind == RK_MINE_SHOT) {
            if (m.timer_ms >= MINE_SHOT_LIFE_MS) {
                r.active = false;
                m = {};
                continue;
            }
        }

        if (move_normal_too) {
            r.position_x += r.velocity_x;
            r.position_y += r.velocity_y;
            r.angle += r.rotation_speed;
            if (m.kind != RK_COMET && m.kind != RK_MISSILE && m.kind != RK_SHARD
                && m.kind != RK_MINE_SHOT) {
                if (r.position_y < HUD_HEIGHT + r.radius) {
                    r.position_y = HUD_HEIGHT + r.radius;
                    r.velocity_y = fabsf(r.velocity_y);
                } else if (r.position_y > SCREEN_H - r.radius) {
                    r.position_y = SCREEN_H - r.radius;
                    r.velocity_y = -fabsf(r.velocity_y);
                }
            }
            if (r.position_x < -r.radius - 28 || r.position_x > SCREEN_W + 160
                || r.position_y < -32 || r.position_y > SCREEN_H + 32) {
                r.active = false;
                m = {};
            }
        }
    }
}

// Updates waves on Prestige >= 1 (wave_number >= 31) with deterministic
// non-repeating patterns and the 8 new rock types.
static void rocks_update_prestige_wave() {
    unsigned prestige = prestige_for_wave(wave_number);
    unsigned lap_wave = lap_wave_for(wave_number);

    if (prestige_last_wave != wave_number) {
        uint16_t prev = prestige_last_wave;
        prestige_last_wave = wave_number;
        prestige_spawn_index = 0;
        rock_sync_scoring_base();

        // Detect crossing into a new prestige lap (e.g. wave 30 -> 31, 60 -> 61)
        // or into regions 2-6 of Prestige 1 (waves 36, 41, 46, 51, 56).
        if (!practice_mode && !level_run.active && prev > 0) {
            unsigned prev_prestige = prestige_for_wave(prev);
            if (prestige > prev_prestige) {
                rock_trigger_prestige_card(prestige);
            } else if (prestige == 1 && lap_wave > 1 && (lap_wave - 1u) % 5u == 0) {
                unsigned region = (lap_wave - 1u) / 5u;
                if (region >= 1 && region <= 5) {
                    rock_trigger_region_card(uint8_t(RK_COMET + region));
                }
            }
        }
    }

    // Hold off rocks while the prestige / region intro card is on screen.
    if (rock_card_active()) {
        rocks_tick_specials(true);
        return;
    }

    // Move all active rocks and run per-kind behaviours.
    rocks_tick_specials(true);

    // Spawn next prestige rock when due.
    float speed_scale = rock_prestige_speed_scale(prestige);
    float base_speed = wave_difficulty.speed * speed_scale;
    unsigned long interval = max(460UL,
                                 (unsigned long)(wave_difficulty.spawn_interval_ms
                                                 / speed_scale));

    if (pending_asteroids > 0 && game_ms >= next_spawn_ms) {
        if (free_slots() >= 3) {
            uint8_t kind = rock_pick_prestige_kind(
                    prestige, lap_wave, prestige_spawn_index);
            uint32_t h = rock_hash(
                    rock_ensure_seed(), prestige, lap_wave, prestige_spawn_index + 101u);

            // Prestige 3+ remix formations: occasional comet-escorted iron rock or wall with a gap.
            if (prestige >= 3 && (h % 7u == 0) && free_slots() >= 5 && pending_asteroids >= 2) {
                if ((h >> 4) % 2 == 0) {
                    // Escort of 2 comets flanking an iron rock
                    float mid_y = constrain(pending_spawn_y, 70.0f, float(SCREEN_H - 70));
                    rock_spawn_one_kind(RK_IRON, mid_y, base_speed, h);
                    rock_spawn_one_kind(RK_COMET, mid_y - 38.0f, base_speed, h + 1u);
                    rock_spawn_one_kind(RK_COMET, mid_y + 38.0f, base_speed, h + 2u);
                    pending_asteroids = pending_asteroids > 2 ? pending_asteroids - 2 : 0;
                } else {
                    // Wall of 3 rocks with a generous safe gap
                    int gap_slot = int((h >> 8) % 4u);
                    for (int lane = 0; lane < 4; lane++) {
                        if (lane == gap_slot) {
                            continue;
                        }
                        float ly = float(HUD_HEIGHT + 28)
                                   + float(lane) * ((SCREEN_H - HUD_HEIGHT - 56.0f) / 3.0f);
                        uint8_t wk = (lane % 2 == 0) ? kind : RK_NORMAL;
                        rock_spawn_one_kind(wk, ly, base_speed, h + unsigned(lane));
                    }
                    pending_asteroids = pending_asteroids > 2 ? pending_asteroids - 2 : 0;
                }
            } else {
                rock_spawn_one_kind(kind, pending_spawn_y, base_speed, h);
                pending_asteroids--;
            }
            prestige_spawn_index++;
            pending_spawn_y = float(
                    HUD_HEIGHT + 24
                    + rock_hash(rock_ensure_seed(), prestige, lap_wave, prestige_spawn_index * 7u)
                              % unsigned(SCREEN_H - HUD_HEIGHT - 48));
            next_spawn_ms = game_ms + interval;
        } else {
            next_spawn_ms = game_ms + SPAWN_RETRY_MS;
        }
    }

    // Advance wave when all rocks & warnings are cleared.
    if (!pending_asteroids && !rock_any_active_or_warn()) {
        if (!waiting_for_next_wave) {
            waiting_for_next_wave = true;
            wave_cleared_ms = game_ms;
        } else if (game_ms - wave_cleared_ms >= WAVE_CUE_MS) {
            if (wave_number < WAVE_NUMBER_MAX) {
                wave_number++;
            }
            prepare_wave(game_ms);
            // Scale wave population gently with prestige (capped for fairness).
            unsigned extra = min(prestige, 6u) * 2u;
            pending_asteroids = uint8_t(min(unsigned(pending_asteroids) + extra, 36u));
            prestige_spawn_index = 0;
            rock_sync_scoring_base();
        }
    }
}

// Single-rock practice mode ("Rocks" drill): continuously spawns one chosen rock kind.
static void rocks_update_practice_single() {
    rocks_tick_specials(true);
    uint8_t kind = constrain(practice_rock_kind, uint8_t(RK_COMET), uint8_t(RK_PHASE));
    if (game_ms >= next_spawn_ms && free_slots() >= 4) {
        if (kind == RK_SWARM && asteroid_active_count() > 2) {
            next_spawn_ms = game_ms + 300;
            return;
        }
        float y = float(rock_random_range(HUD_HEIGHT + 28, SCREEN_H - 28));
        float spd = 2.0f * (practice_speed_pct / 100.0f);
        rock_spawn_one_kind(kind, y, spd, rock_random_bounded(10000));
        next_spawn_ms = game_ms + (kind == RK_SWARM ? 2600UL : 1600UL);
    }
}

static bool rocks_hit_ship(const Ship& hull) {
    if (!hull.alive || hull.invincible_left) {
        return false;
    }
    for (int i = 0; i < ASTEROID_MAX; i++) {
        if (!rocks[i].active || rock_is_intangible(i)) {
            continue;
        }
        if (ship_touches(hull, rocks[i].position_x, rocks[i].position_y, rocks[i].radius)) {
            return true;
        }
    }
    return false;
}

// Solo bullet vs rock check that honours Iron 3 HP, Cluster 6-shard burst,
// Phase ghost intangibility, and special rock scoring.
static void rocks_check_bullets_solo(void (*on_hit)(uint32_t),
                                     void (*on_drop)(float, float)) {
    for (int b = 0; b < BULLET_MAX; b++) {
        if (!bullets[b].active) {
            continue;
        }
        for (int r = 0; r < ASTEROID_MAX; r++) {
            if (!rock_is_shootable(r)) {
                continue;
            }
            float dx = bullets[b].position_x - rocks[r].position_x;
            float dy = bullets[b].position_y - rocks[r].position_y;
            float hit_r = rocks[r].radius + 2.0f;
            if (dx * dx + dy * dy > hit_r * hit_r) {
                // Also check segment midpoint for fast bullets.
                float mx = 0.5f * (bullets[b].previous_x + bullets[b].position_x)
                           - rocks[r].position_x;
                float my = 0.5f * (bullets[b].previous_y + bullets[b].position_y)
                           - rocks[r].position_y;
                if (mx * mx + my * my > hit_r * hit_r) {
                    continue;
                }
            }
            bullets[b].active = false;
            float rx = rocks[r].position_x, ry = rocks[r].position_y;
            uint32_t pts = rock_points_at(r);
            bool killed = rock_apply_hit(r, 1, false, true);
            if (killed) {
                on_hit(pts);
                on_drop(rx, ry);
            } else {
                combat.hits++;
            }
            break;
        }
    }
}

static bool rocks_has_special() {
    for (int i = 0; i < ASTEROID_MAX; i++) {
        if (rocks[i].active && rock_meta[i].kind != RK_NORMAL) {
            return true;
        }
    }
    return false;
}

static void rocks_start_at_prestige(unsigned start_prestige) {
    unsigned clamped = min(start_prestige, 99u);
    rocks_reset_run(clamped);
    if (clamped > 0) {
        wave_number = uint16_t(clamped * 30u + 1u);
        prestige_last_wave = wave_number;
        prepare_wave(0);
        rock_sync_scoring_base();
        rock_trigger_prestige_card(clamped);
    } else {
        scoring_set_base(1);
    }
}

static void rocks_update_world() {
    unsigned prestige = prestige_for_wave(wave_number);
    if (prestige >= 1) {
        rocks_update_prestige_wave();
    } else {
        // Prestige 0: preserve exact Act 1 wave engine, while syncing scoring base
        // and checking if wave 30 just wrapped into wave 31 (Prestige 1)!
        uint16_t before = wave_number;
        asteroids_update(game_ms);
        if (rocks_has_special()) {
            rocks_tick_specials(false);
        }
        // Ensure any freshly spawned Act 1 rock has clean RK_NORMAL metadata.
        for (int i = 0; i < ASTEROID_MAX; i++) {
            if (!rocks[i].active) {
                rock_meta[i] = {};
            }
        }
        if (wave_number != before && prestige_for_wave(wave_number) >= 1) {
            // Just crossed wave 30 -> wave 31 (Prestige 1)!
            prestige_last_wave = wave_number;
            prestige_spawn_index = 0;
            rock_sync_scoring_base();
            rock_trigger_prestige_card(prestige_for_wave(wave_number));
        }
    }
}
