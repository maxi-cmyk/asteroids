#pragma once
// Endless special run upgrades (nextSteps.md S7): Wingman, Overclock, Anchor.
// Web engine only, Endless mode only (never Campaign, Practice, or Demo).
// Recorded in replays bit-for-bit via deterministic game_ms ticks.

enum UpgradeId : uint8_t {
    UPG_WINGMAN = 0,
    UPG_OVERCLOCK = 1,
    UPG_ANCHOR = 2,
    UPG_COUNT = 3,
};

enum UpgradeTrigger : uint8_t {
    UTRIG_BOSS = 0,
    UTRIG_MINI = 1,
    UTRIG_REGION_FLAWLESS = 2,
};

enum UpgradeEventKind : uint8_t {
    UEV_NONE = 0,
    UEV_COLLECT_WINGMAN = 1,
    UEV_COLLECT_OVERCLOCK = 2,
    UEV_COLLECT_ANCHOR = 3,
    UEV_WINGMAN_LOST = 4,
    UEV_OVERFLOW = 5,
};

static const unsigned UPGRADE_DROP_MAX = 4;
static const unsigned WINGMAN_CAP = 2;
static const unsigned OVERCLOCK_CAP = 5;
static const unsigned ANCHOR_CAP = 1;
static const float WINGMAN_RADIUS = 5.0f;
static const float WINGMAN_OFFSET_Y = 28.0f;
static const float WINGMAN_OFFSET_X = -10.0f;
static const unsigned long UPGRADE_AUTO_HOME_MS = 8000;
static const unsigned long UPGRADE_CARD_MS = 2800;
static const float UPGRADE_DROP_RADIUS = 11.0f;

struct WingmanSlot {
    bool active = false;
    float x = 0;
    float y = 0;
    float angle = 0;
};

static const unsigned BAY_TRACK_COUNT = 8;
static const unsigned BAY_MOD_COUNT = 13;
static const unsigned BAY_DRAFT_SLOTS = 3;
static const uint8_t BAY_MAX_RANK[BAY_MOD_COUNT] = {
    4, // 0: Damage (+25% primary)
    5, // 1: Fire rate (-8% interval)
    3, // 2: Shot speed (+10% bolt speed)
    5, // 3: Secondary CD (Overclock)
    3, // 4: Engines (+5% speed & accel)
    3, // 5: Combo window (+0.4s chain)
    3, // 6: Power-up time (+20% duration)
    2, // 7: Magnet (+40% pickup radius)
    3, // 8: Extra life (cost 3/5/7, lives <= 5)
    2, // 9: Wingman (cost 4)
    1, // 10: Anchor (cost 3)
    1, // 11: Shield reserve (cost 2)
    1, // 12: Piercing (cost 4)
};

struct UpgradePilotState {
    uint8_t wingmen = 0;
    uint8_t overclock = 0;
    uint8_t anchor = 0;
    uint8_t wingmen_earned = 0;
    uint8_t wingmen_lost = 0;
    uint8_t overclock_earned = 0;
    uint8_t overclock_lost = 0;
    uint8_t anchor_earned = 0;
    uint8_t seen_card_mask = 0;
    bool fire_parity = false;
    WingmanSlot wing[WINGMAN_CAP] = {};
    uint32_t event_seq = 0;
    uint8_t event_kind = UEV_NONE;
    float event_x = 0;
    float event_y = 0;
    unsigned long card_ms = 0;
    uint8_t card_kind = 0;
    // S9 Endless Upgrade Bay state
    uint16_t points = 0;
    uint8_t bay_pending = 0;
    uint8_t bay_last_earned = 0;
    uint8_t bay_last_flawless = 0;
    uint16_t bay_last_wave = 0;
    uint16_t bay_rerolls = 0;
    int8_t draft[BAY_DRAFT_SLOTS] = {-1, -1, -1};
    uint8_t draft_bought[BAY_DRAFT_SLOTS] = {0, 0, 0};
    uint8_t ranks[BAY_TRACK_COUNT] = {};
    uint8_t extra_lives_bought = 0;
    uint8_t shield_reserve = 0;
    uint8_t piercing = 0;
    uint8_t dmg_acc = 0;
};

struct UpgradeDrop {
    bool active = false;
    uint8_t kind = 0;
    uint8_t owner_pref = 0; // preferred pilot in co-op (0 or 1); ignored if dead
    float x = 0;
    float y = 0;
    unsigned long born_ms = 0;
};

static UpgradePilotState upgrade_pilots[2] = {};
static UpgradeDrop upgrade_drops[UPGRADE_DROP_MAX] = {};
static uint16_t upgrade_region_wave = 1;
static bool upgrade_region_life_lost = false;

// Hooks implemented by coop.h when co-op is active (solo defaults to direct calls).
static void (*upgrade_award_hook)(unsigned owner, uint32_t points, float x, float y, bool count_kill) = nullptr;
static const Ship *(*upgrade_hull_hook)(unsigned owner) = nullptr;
static unsigned (*upgrade_pilot_count_hook)() = nullptr;
static void (*upgrade_grant_life_hook)(unsigned owner) = nullptr;
static void (*upgrade_grant_shield_hook)(unsigned owner) = nullptr;

static void upgrade_clear_hooks() {
    upgrade_award_hook = nullptr;
    upgrade_hull_hook = nullptr;
    upgrade_pilot_count_hook = nullptr;
    upgrade_grant_life_hook = nullptr;
    upgrade_grant_shield_hook = nullptr;
}

static bool upgrade_endless_active() {
    return !practice_mode && !boss.practice && !level_run.active && !demo_running;
}

static unsigned upgrade_pilot_count() {
    return upgrade_pilot_count_hook ? upgrade_pilot_count_hook() : 1u;
}

static const Ship *upgrade_pilot_hull(unsigned owner) {
    if (upgrade_hull_hook) {
        return upgrade_hull_hook(owner);
    }
    return owner == 0 ? &ship : nullptr;
}

static void upgrade_emit_event(unsigned owner, uint8_t kind, float x, float y) {
    auto& u = upgrade_pilots[owner & 1];
    u.event_seq++;
    u.event_kind = kind;
    u.event_x = x;
    u.event_y = y;
}

static void upgrade_maybe_card(unsigned owner, UpgradeId id) {
    auto& u = upgrade_pilots[owner & 1];
    uint8_t bit = uint8_t(1u << id);
    if (u.seen_card_mask & bit) {
        return;
    }
    u.seen_card_mask |= bit;
    u.card_kind = uint8_t(id + 1);
    u.card_ms = UPGRADE_CARD_MS;
}

static void upgrade_pay_points(unsigned owner, uint32_t points, float x, float y, bool count_kill) {
    if (upgrade_award_hook) {
        upgrade_award_hook(owner, points, x, y, count_kill);
        return;
    }
    combat_award_ex(points, count_kill, count_kill ? 1 : 0, x, y, count_kill);
}

// ---------------------------------------------------------------- upgrade table (S7.4)
struct UpgradeDef {
    UpgradeId id;
    UpgradeTrigger trigger;
    uint8_t cap;
    uint32_t overflow_score;
    bool (*apply)(unsigned owner, float x, float y);
    void (*lose)(unsigned owner, int slot);
};

static bool upgrade_apply_wingman(unsigned owner, float x, float y) {
    auto& u = upgrade_pilots[owner & 1];
    if (u.wingmen >= WINGMAN_CAP) {
        return false;
    }
    const Ship *hull = upgrade_pilot_hull(owner);
    float sx = hull ? hull->position_x : x;
    float sy = hull ? hull->position_y : y;
    for (unsigned i = 0; i < WINGMAN_CAP; i++) {
        if (!u.wing[i].active) {
            u.wing[i].active = true;
            u.wing[i].x = constrain(x, float(SHIP_MIN_X), float(SHIP_MAX_X));
            u.wing[i].y = constrain(y, float(SHIP_MIN_Y), float(SHIP_MAX_Y));
            if (x == 0 && y == 0) {
                u.wing[i].x = sx + WINGMAN_OFFSET_X;
                u.wing[i].y = sy + (i == 0 ? -WINGMAN_OFFSET_Y : WINGMAN_OFFSET_Y);
            }
            u.wing[i].angle = 0;
            u.wingmen++;
            u.wingmen_earned++;
            return true;
        }
    }
    return false;
}

static void upgrade_lose_wingman(unsigned owner, int slot) {
    auto& u = upgrade_pilots[owner & 1];
    if (slot < 0 || slot >= int(WINGMAN_CAP) || !u.wing[slot].active) {
        return;
    }
    float wx = u.wing[slot].x;
    float wy = u.wing[slot].y;
    u.wing[slot].active = false;
    if (u.wingmen > 0) {
        u.wingmen--;
    }
    u.wingmen_lost++;
    particles_spawn(wx, wy);
    sound_play(SFX_ASTEROID_SMALL);
    upgrade_emit_event(owner, UEV_WINGMAN_LOST, wx, wy);
}

static bool upgrade_apply_overclock(unsigned owner, float, float) {
    auto& u = upgrade_pilots[owner & 1];
    if (u.overclock >= OVERCLOCK_CAP) {
        return false;
    }
    u.overclock++;
    u.overclock_earned++;
    return true;
}

static void upgrade_lose_overclock(unsigned owner, int) {
    auto& u = upgrade_pilots[owner & 1];
    if (u.overclock > 0) {
        u.overclock--;
        u.overclock_lost++;
    }
}

static bool upgrade_apply_anchor(unsigned owner, float, float) {
    auto& u = upgrade_pilots[owner & 1];
    if (u.anchor >= ANCHOR_CAP) {
        return false;
    }
    u.anchor = 1;
    u.anchor_earned++;
    return true;
}

static void upgrade_lose_anchor(unsigned, int) {
    // Anchor is never lost once earned.
}

static const UpgradeDef UPGRADE_TABLE[UPG_COUNT] = {
    {UPG_WINGMAN, UTRIG_BOSS, WINGMAN_CAP, 1500, upgrade_apply_wingman, upgrade_lose_wingman},
    {UPG_OVERCLOCK, UTRIG_MINI, OVERCLOCK_CAP, 750, upgrade_apply_overclock, upgrade_lose_overclock},
    {UPG_ANCHOR, UTRIG_REGION_FLAWLESS, ANCHOR_CAP, 1500, upgrade_apply_anchor, upgrade_lose_anchor},
};

static void upgrade_reset() {
    memset(upgrade_pilots, 0, sizeof(upgrade_pilots));
    memset(upgrade_drops, 0, sizeof(upgrade_drops));
    upgrade_region_wave = wave_number ? wave_number : 1;
    upgrade_region_life_lost = false;
}

static void upgrade_grant(unsigned owner, UpgradeId id, float x, float y) {
    if (id >= UPG_COUNT) {
        return;
    }
    const UpgradeDef& def = UPGRADE_TABLE[id];
    if (def.apply(owner, x, y)) {
        upgrade_emit_event(owner, uint8_t(id + 1), x, y);
        upgrade_maybe_card(owner, id);
        sound_play(SFX_HIGHSCORE);
    } else {
        // At cap: pay overflow score bonus instead.
        upgrade_pay_points(owner, def.overflow_score, x, y, false);
        upgrade_emit_event(owner, UEV_OVERFLOW, x, y);
        sound_play(SFX_HIGHSCORE);
    }
}

static void upgrade_spawn_drop_force(UpgradeId id, unsigned owner_pref, float x, float y) {
    int slot = -1;
    unsigned long oldest = 0;
    for (unsigned i = 0; i < UPGRADE_DROP_MAX; i++) {
        if (!upgrade_drops[i].active) {
            slot = int(i);
            break;
        }
        if (slot < 0 || upgrade_drops[i].born_ms < oldest) {
            oldest = upgrade_drops[i].born_ms;
            slot = int(i);
        }
    }
    if (slot < 0) {
        return;
    }
    upgrade_drops[slot] = {
        true,
        uint8_t(id),
        uint8_t(owner_pref & 1),
        constrain(x, float(SHIP_MIN_X + 16), float(SCREEN_W - 24)),
        constrain(y, 44.0f, float(SCREEN_H - 44)),
        game_ms,
    };
}

static void upgrade_spawn_drop(UpgradeId id, unsigned owner_pref, float x, float y) {
    if (!upgrade_endless_active()) {
        return;
    }
    upgrade_spawn_drop_force(id, owner_pref, x, y);
}

static uint8_t upgrade_bay_rank(const UpgradePilotState& u, unsigned mod) {
    if (mod < BAY_TRACK_COUNT) {
        return mod == 3 ? u.overclock : u.ranks[mod];
    }
    if (mod == 8) return u.extra_lives_bought;
    if (mod == 9) return u.wingmen;
    if (mod == 10) return u.anchor;
    if (mod == 11) return u.shield_reserve;
    if (mod == 12) return u.piercing;
    return 0;
}

static uint8_t upgrade_bay_cost(const UpgradePilotState& u, unsigned mod) {
    uint8_t r = upgrade_bay_rank(u, mod);
    if (mod < BAY_TRACK_COUNT) {
        return uint8_t(r + 1); // 1 / 2 / 3 / 4 / 5 pts
    }
    if (mod == 8) return uint8_t(3 + r * 2); // 3, 5, 7 pts
    if (mod == 9) return 4;
    if (mod == 10) return 3;
    if (mod == 11) return 2;
    if (mod == 12) return 4;
    return 99;
}

static bool upgrade_bay_can_offer(unsigned owner, const UpgradePilotState& u, unsigned mod) {
    if (mod >= BAY_MOD_COUNT) return false;
    if (upgrade_bay_rank(u, mod) >= BAY_MAX_RANK[mod]) return false;
    if (mod == 8) {
        const Ship *h = upgrade_pilot_hull(owner);
        if (h && h->lives >= 5) return false;
    }
    return true;
}

static void upgrade_bay_roll(unsigned owner) {
    auto& u = upgrade_pilots[owner & 1];
    uint8_t pool[BAY_MOD_COUNT];
    unsigned n = 0;
    for (unsigned m = 0; m < BAY_MOD_COUNT; m++) {
        if (upgrade_bay_can_offer(owner, u, m)) {
            pool[n++] = uint8_t(m);
        }
    }
    // Deterministic seeded shuffle from game_ms + wave + pilot + reroll count (never touches sim RNG)
    uint32_t seed = uint32_t(game_ms) ^ (uint32_t(wave_number) * 2654435761u)
                    ^ (uint32_t(owner) * 131u) ^ (uint32_t(u.bay_rerolls) * 2246822519u) ^ 0x9e3779b9u;
    for (unsigned i = n; i > 1; i--) {
        seed = seed * 1664525u + 1013904223u;
        unsigned j = (seed >> 16) % i;
        uint8_t tmp = pool[i - 1];
        pool[i - 1] = pool[j];
        pool[j] = tmp;
    }
    for (unsigned s = 0; s < BAY_DRAFT_SLOTS; s++) {
        u.draft[s] = s < n ? int8_t(pool[s]) : -1;
        u.draft_bought[s] = 0;
    }
}

static bool upgrade_bay_buy(unsigned owner, int slot) {
    if (!upgrade_endless_active() || slot < 0 || slot >= int(BAY_DRAFT_SLOTS)) {
        return false;
    }
    auto& u = upgrade_pilots[owner & 1];
    int mod = u.draft[slot];
    if (mod < 0 || mod >= int(BAY_MOD_COUNT) || u.draft_bought[slot]) {
        return false;
    }
    if (!upgrade_bay_can_offer(owner, u, unsigned(mod))) {
        return false;
    }
    uint8_t cost = upgrade_bay_cost(u, unsigned(mod));
    if (u.points < cost) {
        return false;
    }
    u.points = uint16_t(u.points - cost);
    u.draft_bought[slot] = 1;
    const Ship *h = upgrade_pilot_hull(owner);
    float hx = h ? h->position_x : SCREEN_W * 0.25f;
    float hy = h ? h->position_y : SCREEN_H * 0.5f;
    if (mod < int(BAY_TRACK_COUNT)) {
        if (mod == 3) {
            upgrade_apply_overclock(owner, hx, hy);
            u.ranks[3] = u.overclock;
        } else {
            u.ranks[mod]++;
        }
    } else if (mod == 8) {
        u.extra_lives_bought++;
        if (upgrade_grant_life_hook) {
            upgrade_grant_life_hook(owner);
        } else if (owner == 0 && ship.lives < 5) {
            ship.lives++;
        }
    } else if (mod == 9) {
        upgrade_apply_wingman(owner, hx, hy);
    } else if (mod == 10) {
        upgrade_apply_anchor(owner, hx, hy);
    } else if (mod == 11) {
        u.shield_reserve = 1;
        if (upgrade_grant_shield_hook) {
            upgrade_grant_shield_hook(owner);
        } else if (owner == 0) {
            combat.shield_stored = true;
        }
    } else if (mod == 12) {
        u.piercing = 1;
    }
    sound_play(SFX_HIGHSCORE);
    return true;
}

static bool upgrade_bay_reroll(unsigned owner) {
    if (!upgrade_endless_active()) {
        return false;
    }
    auto& u = upgrade_pilots[owner & 1];
    if (u.points < 1) {
        return false;
    }
    u.points = uint16_t(u.points - 1);
    u.bay_rerolls++;
    upgrade_bay_roll(owner);
    sound_play(SFX_SHOOT);
    return true;
}

static void upgrade_bay_close() {
    upgrade_pilots[0].bay_pending = 0;
    upgrade_pilots[1].bay_pending = 0;
}

// ---------------------------------------------------------------- triggers
static void upgrade_on_boss_defeated(unsigned owner, bool mini, float bx, float by) {
    if (!upgrade_endless_active()) {
        return;
    }
    UpgradeId id = mini ? UPG_OVERCLOCK : UPG_WINGMAN;
    // Offset vertically from the health drop so both pickups are clearly visible side by side.
    float dy = by > SCREEN_H * 0.5f ? -24.0f : 24.0f;
    upgrade_spawn_drop(id, owner, bx, by + dy);

    // S9: award upgrade points to every living pilot and prepare 3-card draft.
    bool flawless = (boss.hits_taken == 0);
    uint8_t pts = uint8_t((mini ? 1u : 2u) + (flawless ? 1u : 0u));
    unsigned count = upgrade_pilot_count();
    for (unsigned p = 0; p < count && p < 2; p++) {
        const Ship *h = upgrade_pilot_hull(p);
        if (count == 1 || (h && h->alive)) {
            auto& u = upgrade_pilots[p];
            u.points = uint16_t(u.points + pts);
            u.bay_last_earned = pts;
            u.bay_last_flawless = flawless ? 1 : 0;
            u.bay_last_wave = wave_number;
            u.bay_pending = u.points > 0 ? 1 : 0;
            upgrade_bay_roll(p);
        }
    }
}

static void upgrade_check_region_clear() {
    if (!upgrade_endless_active()) {
        upgrade_region_wave = wave_number;
        return;
    }
    uint16_t cur = wave_number ? wave_number : 1;
    uint16_t prev = upgrade_region_wave ? upgrade_region_wave : 1;
    unsigned prev_region = (prev - 1) / 5;
    unsigned cur_region = (cur - 1) / 5;
    if (cur_region > prev_region) {
        if (!upgrade_region_life_lost) {
            unsigned pilots = upgrade_pilot_count();
            if (pilots >= 2) {
                const Ship *h0 = upgrade_pilot_hull(0);
                const Ship *h1 = upgrade_pilot_hull(1);
                if (h0 && h0->alive && h1 && h1->alive) {
                    upgrade_spawn_drop(UPG_ANCHOR, 0, SCREEN_W * 0.55f, SCREEN_H * 0.5f - 22.0f);
                    upgrade_spawn_drop(UPG_ANCHOR, 1, SCREEN_W * 0.55f, SCREEN_H * 0.5f + 22.0f);
                }
            } else {
                upgrade_spawn_drop(UPG_ANCHOR, 0, SCREEN_W * 0.55f, SCREEN_H * 0.5f);
            }
        }
        upgrade_region_life_lost = false;
        // S9: Shield reserve grants a stored shield at the start of each new region.
        unsigned count = upgrade_pilot_count();
        for (unsigned p = 0; p < count && p < 2; p++) {
            if (upgrade_pilots[p].shield_reserve > 0) {
                if (upgrade_grant_shield_hook) {
                    upgrade_grant_shield_hook(p);
                } else if (p == 0 && !combat.shield_stored) {
                    combat.shield_stored = true;
                }
            }
        }
    }
    upgrade_region_wave = cur;
}

// ---------------------------------------------------------------- S9 stat scalers
static uint8_t upgrade_scale_damage(unsigned owner, uint8_t base_damage) {
    auto& u = upgrade_pilots[owner & 1];
    uint8_t r = u.ranks[0];
    if (!r) {
        return base_damage;
    }
    // Exact +25% primary damage per rank via deterministic remainder accumulator (even on 1-dmg shots).
    unsigned quarters = unsigned(base_damage) * r + u.dmg_acc;
    u.dmg_acc = uint8_t(quarters & 3u);
    unsigned scaled = unsigned(base_damage) + (quarters >> 2);
    return uint8_t(scaled > 255u ? 255u : scaled);
}

static unsigned long upgrade_scale_fire_interval(unsigned owner, unsigned long base_ms) {
    uint8_t r = upgrade_pilots[owner & 1].ranks[1];
    if (!r) {
        return base_ms;
    }
    // -8% shot interval per rank (floor 60 ms).
    unsigned long scaled = (base_ms * (100u - r * 8u)) / 100u;
    return scaled < 60UL ? 60UL : scaled;
}

static float upgrade_scale_shot_speed(unsigned owner, float base_speed) {
    uint8_t r = upgrade_pilots[owner & 1].ranks[2];
    return r ? base_speed * (1.0f + 0.10f * float(r)) : base_speed;
}

static uint8_t upgrade_extra_pierce(unsigned owner) {
    return upgrade_pilots[owner & 1].piercing;
}

static float upgrade_engine_scale(unsigned owner) {
    uint8_t r = upgrade_pilots[owner & 1].ranks[4];
    return r ? (1.0f + 0.05f * float(r)) : 1.0f;
}

static unsigned long upgrade_chain_window(unsigned owner, unsigned long base_ms) {
    uint8_t r = upgrade_pilots[owner & 1].ranks[5];
    return r ? base_ms + (unsigned long)(r) * 400UL : base_ms;
}

static unsigned long upgrade_pickup_duration(unsigned owner, unsigned long base_ms) {
    uint8_t r = upgrade_pilots[owner & 1].ranks[6];
    return r ? (base_ms * (10u + r * 2u)) / 10u : base_ms;
}

static float upgrade_pickup_radius_scale(unsigned owner) {
    uint8_t r = upgrade_pilots[owner & 1].ranks[7];
    return r ? (1.0f + 0.40f * float(r)) : 1.0f;
}

// ---------------------------------------------------------------- Overclock & Anchor rules
static unsigned long upgrade_scale_cooldown(unsigned owner, unsigned long base_ms) {
    uint8_t stacks = upgrade_pilots[owner & 1].overclock;
    if (!stacks) {
        return base_ms;
    }
    return (base_ms * (10u - stacks)) / 10u;
}

static unsigned long upgrade_scale_windup(unsigned owner, unsigned long base_ms) {
    uint8_t stacks = upgrade_pilots[owner & 1].overclock;
    if (!stacks) {
        return base_ms;
    }
    // +10% charge speed per stack: duration = base / (1 + 0.1 * stacks).
    return (base_ms * 10u) / (10u + stacks);
}

static void upgrade_on_pilot_death(unsigned owner, ScoringState *chain) {
    upgrade_region_life_lost = true;
    auto& u = upgrade_pilots[owner & 1];
    UPGRADE_TABLE[UPG_OVERCLOCK].lose(owner, 0);
    if (u.anchor > 0 && chain) {
        uint8_t prev = chain->multiplier;
        uint8_t base = chain->base_multiplier ? chain->base_multiplier : 1;
        uint8_t halved = prev / 2;
        score_reset(chain);
        chain->multiplier = halved > base ? halved : base;
    } else if (chain) {
        score_reset(chain);
    }
}

// ---------------------------------------------------------------- Wingman firing & formation
static bool upgrade_wingmen_retreated() {
    return boss.active && boss.phase == 0;
}

static void upgrade_on_primary_fired(unsigned owner, bool) {
    auto& u = upgrade_pilots[owner & 1];
    if (!u.wingmen || upgrade_wingmen_retreated()) {
        return;
    }
    u.fire_parity = !u.fire_parity;
    if (!u.fire_parity) {
        return; // half the pilot's primary fire rate
    }
    for (unsigned i = 0; i < WINGMAN_CAP; i++) {
        if (!u.wing[i].active) {
            continue;
        }
        const WingmanSlot& w = u.wing[i];
        if (loadouts[owner].enabled) {
            Ship wing_hull = ship;
            wing_hull.position_x = w.x;
            wing_hull.position_y = w.y;
            LoadoutEmitter emitter = {owner, &wing_hull, &combat, false};
            loadout::WeaponContext c = {&emitter, loadout_spawn};
            loadout::PRIMARIES[loadouts[owner].primary].fire(c);
            if (ship.effects.multishot_left_ms) {
                loadout::ShotSpec a;
                a.angle = 0.15056827f;
                c.emit(a);
                a.angle = -0.15056827f;
                c.emit(a);
            }
        } else {
            bool free_before[BULLET_MAX] = {};
            for (int b = 0; b < BULLET_MAX; b++) {
                free_before[b] = !bullets[b].active;
            }
            bullets_fire(w.x + combat.aim_x * 6.0f,
                         w.y + combat.aim_y * 6.0f,
                         ship.effects.multishot_left_ms > 0);
            for (int b = 0; b < BULLET_MAX; b++) {
                if (free_before[b] && bullets[b].active) {
                    combat.spawned++;
                    float old_x = bullets[b].velocity_x;
                    float old_y = bullets[b].velocity_y;
                    bullets[b].velocity_x = old_x * combat.aim_x - old_y * combat.aim_y;
                    bullets[b].velocity_y = old_x * combat.aim_y + old_y * combat.aim_x;
                }
            }
        }
    }
}

static void upgrade_update_wingmen(unsigned owner, const Ship& hull, float aim_x, float aim_y) {
    auto& u = upgrade_pilots[owner & 1];
    if (u.card_ms) {
        u.card_ms -= min(u.card_ms, (unsigned long)FRAME_TIME_MS);
        if (!u.card_ms) {
            u.card_kind = 0;
        }
    }
    if (!u.wingmen) {
        return;
    }
    bool retreat = upgrade_wingmen_retreated();
    float aim_ang = bs_atan2(aim_y, aim_x);
    for (unsigned i = 0; i < WINGMAN_CAP; i++) {
        WingmanSlot& w = u.wing[i];
        if (!w.active) {
            continue;
        }
        w.angle = aim_ang;
        if (retreat) {
            w.x += (-24.0f - w.x) * 0.22f;
            continue;
        }
        if (!hull.alive) {
            continue; // hold position while pilot is dead/respawning
        }
        float side = (i == 0) ? -1.0f : 1.0f;
        float tx = constrain(hull.position_x + WINGMAN_OFFSET_X,
                             float(SHIP_MIN_X),
                             float(SHIP_MAX_X));
        float ty = constrain(hull.position_y + side * WINGMAN_OFFSET_Y,
                             float(SHIP_MIN_Y),
                             float(SHIP_MAX_Y));
        w.x += (tx - w.x) * 0.18f;
        w.y += (ty - w.y) * 0.18f;
    }
}

static void upgrade_wingmen_hit_rocks(unsigned owner) {
    auto& u = upgrade_pilots[owner & 1];
    if (!u.wingmen || upgrade_wingmen_retreated()) {
        return;
    }
    for (unsigned i = 0; i < WINGMAN_CAP; i++) {
        WingmanSlot& w = u.wing[i];
        if (!w.active) {
            continue;
        }
        for (int r = 0; r < ASTEROID_MAX; r++) {
            if (!rock_is_shootable(r)) {
                continue;
            }
            float dx = w.x - rocks[r].position_x;
            float dy = w.y - rocks[r].position_y;
            float reach = WINGMAN_RADIUS + rocks[r].radius;
            if (dx * dx + dy * dy <= reach * reach) {
                float px = rocks[r].position_x;
                float py = rocks[r].position_y;
                uint32_t pts = rock_points_at(r);
                rock_apply_hit(r, 99, false, false);
                upgrade_pay_points(owner, pts, px, py, true);
                combat_drop(px, py);
                UPGRADE_TABLE[UPG_WINGMAN].lose(owner, int(i));
                break;
            }
        }
    }
}

// ---------------------------------------------------------------- Boss interactions
static bool upgrade_boss_shot_hit(BossShot& s) {
    if (upgrade_wingmen_retreated()) {
        return false;
    }
    unsigned pilots = upgrade_pilot_count();
    float sr = bs_shot_radius(s.family);
    for (unsigned p = 0; p < pilots; p++) {
        auto& u = upgrade_pilots[p];
        if (!u.wingmen) {
            continue;
        }
        for (unsigned i = 0; i < WINGMAN_CAP; i++) {
            if (!u.wing[i].active) {
                continue;
            }
            float dx = u.wing[i].x - s.x;
            float dy = u.wing[i].y - s.y;
            float reach = WINGMAN_RADIUS + sr;
            if (dx * dx + dy * dy <= reach * reach) {
                if (s.family == SF_SPORE || s.family == SF_MINE) {
                    bs_shot_end(s, false);
                } else {
                    s.active = false;
                }
                UPGRADE_TABLE[UPG_WINGMAN].lose(p, int(i));
                return true;
            }
        }
    }
    return false;
}

static void upgrade_boss_hazard_step(const BossHazard& h) {
    if (upgrade_wingmen_retreated()) {
        return;
    }
    unsigned pilots = upgrade_pilot_count();
    if (h.kind == HK_PULL && !boss_assist_calm) {
        for (unsigned p = 0; p < pilots; p++) {
            auto& u = upgrade_pilots[p];
            for (unsigned i = 0; i < WINGMAN_CAP; i++) {
                WingmanSlot& w = u.wing[i];
                if (!w.active) {
                    continue;
                }
                float dx = h.x - w.x, dy = h.y - w.y;
                float len = bs_max(1.0f, sqrtf(dx * dx + dy * dy));
                w.x = bs_clamp(w.x + dx / len * h.b, SHIP_MIN_X, SHIP_MAX_X);
                w.y = bs_clamp(w.y + dy / len * h.b, SHIP_MIN_Y, SHIP_MAX_Y);
            }
        }
        return;
    }
    if (!bs_lethal_kind(h.kind) && h.kind != HK_BURN) {
        return;
    }
    for (unsigned p = 0; p < pilots; p++) {
        auto& u = upgrade_pilots[p];
        if (!u.wingmen) {
            continue;
        }
        for (unsigned i = 0; i < WINGMAN_CAP; i++) {
            WingmanSlot& w = u.wing[i];
            if (!w.active) {
                continue;
            }
            bool hit = false;
            if (h.kind == HK_BURN) {
                float reach = h.c + WINGMAN_RADIUS;
                float dx = w.x - h.x, dy = w.y - h.y;
                hit = (dx * dx + dy * dy < reach * reach);
            } else {
                hit = bs_hazard_hits(h, w.x, w.y, WINGMAN_RADIUS);
            }
            if (hit) {
                UPGRADE_TABLE[UPG_WINGMAN].lose(p, int(i));
            }
        }
    }
}

static void upgrade_boss_body_contact(const float *body, unsigned n) {
    if (upgrade_wingmen_retreated()) {
        return;
    }
    unsigned pilots = upgrade_pilot_count();
    for (unsigned p = 0; p < pilots; p++) {
        auto& u = upgrade_pilots[p];
        if (!u.wingmen) {
            continue;
        }
        for (unsigned i = 0; i < WINGMAN_CAP; i++) {
            WingmanSlot& w = u.wing[i];
            if (!w.active) {
                continue;
            }
            for (unsigned b = 0; b < n; b++) {
                float dx = w.x - body[b * 3];
                float dy = w.y - body[b * 3 + 1];
                float reach = WINGMAN_RADIUS + body[b * 3 + 2];
                if (dx * dx + dy * dy <= reach * reach) {
                    UPGRADE_TABLE[UPG_WINGMAN].lose(p, int(i));
                    break;
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Drop pool update
static void upgrade_update_drops() {
    unsigned pilots = upgrade_pilot_count();
    for (unsigned i = 0; i < UPGRADE_DROP_MAX; i++) {
        UpgradeDrop& d = upgrade_drops[i];
        if (!d.active) {
            continue;
        }
        unsigned long age = game_ms >= d.born_ms ? game_ms - d.born_ms : 0;
        // Find target pilot: in co-op prefer owner_pref if alive, else nearest alive pilot.
        int target = -1;
        float best_d2 = 1e12f;
        if (pilots >= 2) {
            const Ship *pref = upgrade_pilot_hull(d.owner_pref);
            if (pref && pref->alive) {
                target = int(d.owner_pref);
            } else {
                for (unsigned p = 0; p < pilots; p++) {
                    const Ship *h = upgrade_pilot_hull(p);
                    if (!h || !h->alive) {
                        continue;
                    }
                    float dx = h->position_x - d.x;
                    float dy = h->position_y - d.y;
                    float d2 = dx * dx + dy * dy;
                    if (d2 < best_d2) {
                        best_d2 = d2;
                        target = int(p);
                    }
                }
            }
        } else {
            const Ship *h = upgrade_pilot_hull(0);
            if (h && h->alive) {
                target = 0;
            }
        }

        if (age >= UPGRADE_AUTO_HOME_MS && target >= 0) {
            const Ship *h = upgrade_pilot_hull(unsigned(target));
            float dx = h->position_x - d.x;
            float dy = h->position_y - d.y;
            float dist = sqrtf(dx * dx + dy * dy);
            float step = 4.5f;
            if (dist <= step) {
                d.x = h->position_x;
                d.y = h->position_y;
            } else {
                d.x += (dx / dist) * step;
                d.y += (dy / dist) * step;
            }
        } else {
            // Gentle drift leftward, stopping safely inside the playfield so it is never lost.
            d.x = max(float(SHIP_MIN_X + 18), d.x - 0.25f);
        }

        // Collection check: in co-op, owner_pref collects if alive; otherwise any alive pilot.
        int collector = -1;
        float reach = (UPGRADE_DROP_RADIUS + SHIP_RADIUS)
                      * upgrade_pickup_radius_scale(target >= 0 ? unsigned(target) : 0u);
        float reach2 = reach * reach;
        if (target >= 0) {
            const Ship *h = upgrade_pilot_hull(unsigned(target));
            float dx = h->position_x - d.x;
            float dy = h->position_y - d.y;
            if (dx * dx + dy * dy <= reach2) {
                collector = target;
            }
        }
        if (collector >= 0) {
            UpgradeId id = UpgradeId(d.kind);
            float cx = d.x, cy = d.y;
            d.active = false;
            upgrade_grant(unsigned(collector), id, cx, cy);
        }
    }
}
