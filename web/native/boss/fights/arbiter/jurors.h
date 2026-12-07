#pragma once
// The ten jurors of the halo (nextSteps.md C3.2.3; the storyboard's juror
// tiles). A beam from the Law mask wakes a seat on the halo; the juror arcs
// down to a marked spot (900 ms in all: the warning), attacks, and goes back.
// Each carries a seal key: three hits or the laser break it, which takes its
// walls with it and costs the Arbiter three sub-hits. One juror out in phase 1,
// two from phase 2, and never more than one wall-maker, one charger, one field
// effect or two ranged at once.
//
// A juror is a part (PK_JUROR, slot = juror) in parts 3..5:
//   sx, sy  the seat it left       u, v  its marked spot
//   x, y    where it is now        fire_at  when it was woken
//   state   0 arriving, 1 attacking, 2 going back
//   hp      its key's hits left    hz0, hz1  the walls it holds
//   ang     the lantern's cone, the quill's line
//   r       ms since it was woken (the scene's `r`: the renderer draws by it;
//           the key's hit circle is JUROR_KEY_R)

enum {
    JR_CHAIN,
    JR_LEDGER,
    JR_QUILL,
    JR_BELL,
    JR_BLINDFOLD,
    JR_PURSE,
    JR_SWORD,
    JR_KEY,
    JR_LANTERN,
    JR_BOOK,
    JR_COUNT
};
enum { JC_WALL, JC_RANGED, JC_FIELD, JC_CHARGER };
static const uint8_t JUROR_CLASS[JR_COUNT] = {JC_WALL,    JC_RANGED, JC_RANGED, JC_FIELD,
                                              JC_FIELD,   JC_RANGED, JC_CHARGER, JC_WALL,
                                              JC_RANGED,  JC_RANGED};
static const uint8_t JUROR_CAP[4] = {1, 2, 1, 1};
// Where each lands (x; y < 0 means your row).
static const float JUROR_SPOT[JR_COUNT][2] = {{250, -1}, {250, 135}, {270, 110}, {250, -1},
                                              {260, 60}, {260, 135}, {300, -1},  {230, 60},
                                              {280, 135}, {260, 135}};
static const unsigned long JUROR_ARRIVE_MS = 900, JUROR_WAKE_MS = 300, JUROR_ATTACK_MS = 3100,
                           JUROR_BACK_MS = 500;
static const float JUROR_HALO_R = 30, JUROR_KEY_DX = 12, JUROR_KEY_DY = -12, JUROR_KEY_R = 6;
static const unsigned JUROR_BREAK_DAMAGE = 3; // sub-hits a broken key costs (as the Zodiarch)
// Hazard styles for the renderer (`e`).
enum { ARB_STYLE_CHAIN = 26, ARB_STYLE_BARS = 27, ARB_STYLE_CRESCENT = 25, ARB_STYLE_MARK = 29 };
static const float ARB_CRESCENT_HALF = 44, ARB_CRESCENT_SPEED = 4.5f;

static void bs_arb_seat(unsigned seat, float& x, float& y) {
    bs_arb_point(ARB_HEAD, x, y);
    float a = -BOSS_PI / 2 + seat * TWO_PI / JR_COUNT;
    x += cosf(a) * JUROR_HALO_R;
    y += sinf(a) * JUROR_HALO_R;
}
static unsigned bs_arb_juror_limit() {
    if (bs_arb_is_verdict()) {
        return 0; // the final verdict stands alone
    }
    return boss.phase >= 2 ? 2u : 1u;
}
static unsigned bs_arb_jurors_out() {
    unsigned n = 0;
    for (unsigned i = 3; i < 6; i++) {
        n += boss.parts[i].exists && boss.parts[i].kind == PK_JUROR;
    }
    return n;
}
static BossHazard *bs_arb_held(int8_t index, uint8_t kind) {
    if (index < 0) {
        return nullptr;
    }
    BossHazard& h = boss.hz[index];
    return h.active && h.kind == kind ? &h : nullptr;
}
static int8_t bs_arb_index(const BossHazard *h) {
    return h ? int8_t(h - boss.hz) : int8_t(-1);
}
// A juror goes (back to its seat, or broken): its walls go with it.
static void bs_arb_juror_release(BossPart& p) {
    int8_t held[2] = {p.hz0, p.hz1};
    for (int8_t index : held) {
        BossHazard *h = bs_arb_held(index, HK_LANE);
        if (h) {
            h->active = false;
        }
    }
    p.hz0 = p.hz1 = -1;
}

// Which juror to call: one the caps allow, not the last one called.
static int bs_arb_juror_pick() {
    unsigned out[4] = {};
    bool busy[JR_COUNT] = {};
    for (unsigned i = 3; i < 6; i++) {
        const BossPart& p = boss.parts[i];
        if (p.exists && p.kind == PK_JUROR) {
            out[JUROR_CLASS[p.slot]]++;
            busy[p.slot] = true;
        }
    }
    int pool[JR_COUNT], n = 0;
    for (int j = 0; j < JR_COUNT; j++) {
        if (!busy[j] && j != boss.arb.last_juror && out[JUROR_CLASS[j]] < JUROR_CAP[JUROR_CLASS[j]]) {
            pool[n++] = j;
        }
    }
    return n ? pool[rock_random_bounded(unsigned(n))] : -1;
}
static bool bs_arb_wake_juror(int named = -1) {
    int juror = named >= 0 ? named : bs_arb_juror_pick();
    int slot = -1;
    for (unsigned i = 3; i < 6 && slot < 0; i++) {
        if (!boss.parts[i].exists) {
            slot = int(i);
        }
    }
    if (juror < 0 || slot < 0) {
        return false;
    }
    BossPart& p = boss.parts[slot];
    p = {};
    p.exists = true;
    p.kind = PK_JUROR;
    p.slot = uint8_t(juror);
    p.hp = p.hp_max = 3;
    p.r = 0;
    p.fire_at = game_ms;
    p.hz0 = p.hz1 = -1;
    bs_arb_seat(unsigned(juror), p.sx, p.sy);
    p.x = p.sx;
    p.y = p.sy;
    float row = bs_clamp(boss.target_y, 44, float(SCREEN_H - 44));
    p.u = bs_min(JUROR_SPOT[juror][0], boss.x - 100);
    p.v = JUROR_SPOT[juror][1] < 0 ? row : JUROR_SPOT[juror][1];
    boss.arb.row[slot - 3] = row;
    boss.arb.dwell[slot - 3] = 0;
    boss.arb.last_juror = juror;
    // Its marked spot, shown while it arcs down.
    BossHazard *mark = bs_hazard(HK_TELL, p.u, p.v, 0, 12, 0, JUROR_ARRIVE_MS, 0);
    if (mark) {
        mark->e = ARB_STYLE_MARK;
    }
    return true;
}

// ---------------------------------------------------------------- the attacks
// `a` is ms since it landed; `i` its index in arb.row / arb.dwell.
static void bs_juror_chain(BossPart& p, unsigned long a, unsigned i) {
    // A chain above and below your row (warned), then both snap in toward you.
    float row = boss.arb.row[i];
    if (bs_at(a, 0)) {
        BossHazard *top = bs_hazard(HK_LANE, p.x - 10, row - 34, BOSS_PI, p.x - 10, 4, 900, 1900);
        BossHazard *bottom = bs_hazard(HK_LANE, p.x - 10, row + 34, BOSS_PI, p.x - 10, 4, 900, 1900);
        bs_arb_styled(top, ARB_STYLE_CHAIN);
        bs_arb_styled(bottom, ARB_STYLE_CHAIN);
        p.hz0 = bs_arb_index(top);
        p.hz1 = bs_arb_index(bottom);
    }
    float gap = 34 - 16 * bs_arb_span(a, 1500, 1900);
    if (BossHazard *h = bs_arb_held(p.hz0, HK_LANE)) {
        h->y = row - gap;
    }
    if (BossHazard *h = bs_arb_held(p.hz1, HK_LANE)) {
        h->y = row + gap;
    }
}
static void bs_juror_page(unsigned k, const BossPart& p, float& x, float& y) {
    // Page k flies out in one of two columns (the renderer draws the same).
    unsigned col = k & 1;
    float sign = (col ? 1.0f : -1.0f) * (k < 3 ? 1.0f : -1.0f);
    x = p.x - 20 - col * 26;
    y = bs_clamp(p.y + sign * 90, 12, float(SCREEN_H - 12));
}
static void bs_juror_ledger(BossPart& p, unsigned long a) {
    for (unsigned k = 0; k < 6; k++) {
        float x, y;
        if (bs_at(a, 700 + k * 150)) {
            bs_juror_page(k, p, x, y);
            bs_hazard(HK_AIM, x, y, bs_angle_to(x, y, boss.target_x, boss.target_y), 300, 0, 300, 0);
        }
        if (bs_at(a, 900 + k * 150)) {
            bs_juror_page(k, p, x, y);
            bs_shot_at(SF_NEEDLE, x, y, bs_angle_to(x, y, boss.target_x, boss.target_y), 3.2f);
        }
    }
}
static void bs_juror_quill(BossPart& p, unsigned long a) {
    // A line of ink written through where you are (warned), then drops fire out
    // from both sides of it.
    float x0 = p.x - 10, y0 = p.y - 50;
    if (bs_at(a, 0)) {
        p.ang = bs_angle_to(x0, y0, boss.target_x, boss.target_y);
        bs_hazard(HK_AIM, x0, y0, p.ang, 420, 0, 1100, 0);
    }
    for (unsigned k = 1; k < 8; k++) {
        if (bs_at(a, 1100 + k * 60)) {
            float d = 420 * k / 8.0f;
            float bx = x0 + cosf(p.ang) * d, by = y0 + sinf(p.ang) * d;
            float n = p.ang - BOSS_PI / 2;
            bs_shot_at(SF_INK, bx, by, n, 1.6f);
            bs_shot_at(SF_INK, bx, by, n + BOSS_PI, 1.6f);
        }
    }
}
static void bs_juror_bell(BossPart& p, unsigned long a) {
    // Three tolls; each sends a ring with one gap, the gap moving between them.
    for (unsigned k = 0; k < 3; k++) {
        if (bs_at(a, 300 + k * 900)) {
            float gap = bs_angle_to(p.x, p.y, boss.target_x, boss.target_y) + (float(k) - 1) * .6f;
            BossHazard *h = bs_hazard(HK_RING, p.x, p.y, gap, 8, .34f, 700, 3600);
            if (h) {
                h->d = 1.6f;
            }
        }
    }
}
static void bs_juror_blindfold(BossPart&, unsigned long a) {
    // The dark (drawn from the juror's age) and needles crossing it.
    for (unsigned k = 0; k < 5; k++) {
        if (bs_at(a, 600 + k * 450)) {
            bs_shot_at(SF_NEEDLE, float(SCREEN_W + 8), 40 + k * 45.0f, BOSS_PI, 4.0f);
        }
    }
}
static void bs_juror_purse(BossPart& p, unsigned long a) {
    for (unsigned k = 0; k < 4; k++) {
        if (bs_at(a, 200 + k * 300)) {
            float vy = (k % 2 ? 1.0f : -1.0f) * 1.8f;
            BossShot *s = bs_shot(SF_COIN, p.x, p.y, -2.2f, vy);
            if (s) {
                s->amp = 2; // two bounces
            }
        }
    }
}
static void bs_juror_sword(BossPart& p, unsigned long a, unsigned i) {
    // Two slashes: at your row, then at your new row. The band each crescent
    // will sweep is warned along the row; then the crescent slides left.
    for (unsigned k = 0; k < 2; k++) {
        if (bs_at(a, k * 1600)) {
            float row = k ? bs_clamp(boss.target_y, 50, float(SCREEN_H - 50)) : boss.arb.row[i];
            boss.arb.row[i] = row;
            float x = p.x - 70;
            unsigned long live = (unsigned long)((x + 30) / ARB_CRESCENT_SPEED * FRAME_TIME_MS);
            BossHazard *h = bs_hazard(HK_LANE, x, row - ARB_CRESCENT_HALF, BOSS_PI / 2,
                                      2 * ARB_CRESCENT_HALF, 7, 900, live);
            if (h) {
                h->e = ARB_STYLE_CRESCENT;
                h->d = ARB_CRESCENT_SPEED;
            }
        }
    }
    // The sword follows to the next row before its second slash.
    if (a >= 1200 && a < 1600) {
        p.y = bs_step_toward(p.y, bs_clamp(boss.target_y, 50, float(SCREEN_H - 50)), 2.5f);
    }
}
static void bs_juror_key(BossPart& p, unsigned long a, unsigned i) {
    // Bars lock two lanes shut at x 160, leaving a gap at your row that closes.
    const float x = bs_min(160, p.x - 70);
    float row = boss.arb.row[i];
    float gap = 36 - 18 * bs_arb_span(a, 1200, 3100);
    if (bs_at(a, 0)) {
        BossHazard *top = bs_hazard(HK_LANE, x, 0, BOSS_PI / 2, row - gap, 4.5f, 900, 2200);
        BossHazard *bottom = bs_hazard(HK_LANE, x, row + gap, BOSS_PI / 2,
                                       float(SCREEN_H) - row - gap, 4.5f, 900, 2200);
        bs_arb_styled(top, ARB_STYLE_BARS);
        bs_arb_styled(bottom, ARB_STYLE_BARS);
        p.hz0 = bs_arb_index(top);
        p.hz1 = bs_arb_index(bottom);
    }
    if (BossHazard *h = bs_arb_held(p.hz0, HK_LANE)) {
        h->b = row - gap;
    }
    if (BossHazard *h = bs_arb_held(p.hz1, HK_LANE)) {
        h->y = row + gap;
        h->b = float(SCREEN_H) - row - gap;
    }
}
static const float JUROR_CONE = .18f;
static void bs_juror_lantern(BossPart& p, unsigned long a, unsigned i) {
    // A light cone sweeps; stay in it half a second and the lantern fires.
    p.ang = BOSS_PI + sinf(a / 700.0f) * .45f;
    float to = bs_angle_to(p.x, p.y, boss.target_x, boss.target_y);
    unsigned& dwell = boss.arb.dwell[i];
    if (a >= 300 && fabsf(bs_wrap(to - p.ang)) < JUROR_CONE) {
        dwell += FRAME_TIME_MS;
        if (dwell >= 500) {
            dwell = 0;
            bs_shot_at(SF_NEEDLE, p.x, p.y, to, 3.0f);
        }
    } else {
        dwell = 0;
    }
}
static void bs_juror_book(BossPart& p, unsigned long a) {
    // A spiral of letters.
    for (unsigned k = 0; k < 18; k++) {
        if (bs_at(a, 200 + k * 120)) {
            BossShot *s = bs_shot(SF_LETTER, p.x, p.y, 0, 0, 1, 4200);
            if (s) {
                s->bx = p.x;
                s->by = p.y;
                s->phase = BOSS_PI + k * .45f;
                s->amp = 1.4f;
                s->turn = .03f;
            }
        }
    }
}

// ---------------------------------------------------------------- the tick
static void bs_arb_jurors_tick() {
    for (unsigned n = 3; n < 6; n++) {
        BossPart& p = boss.parts[n];
        if (!p.exists || p.kind != PK_JUROR) {
            continue;
        }
        unsigned i = n - 3;
        unsigned long age = bs_since(p.fire_at);
        p.r = float(age);
        if (age < JUROR_ARRIVE_MS) {
            // Woken (300 ms), then it arcs down to its spot.
            float u = bs_arb_span(age, JUROR_WAKE_MS, JUROR_ARRIVE_MS);
            u = u * u * (3 - 2 * u);
            float mx = (p.sx + p.u) / 2, my = bs_min(p.sy, p.v) - 40;
            p.x = (1 - u) * (1 - u) * p.sx + 2 * (1 - u) * u * mx + u * u * p.u;
            p.y = (1 - u) * (1 - u) * p.sy + 2 * (1 - u) * u * my + u * u * p.v;
            p.state = 0;
            continue;
        }
        unsigned long a = age - JUROR_ARRIVE_MS;
        if (a < JUROR_ATTACK_MS) {
            if (p.state == 0) {
                p.x = p.u; // landed
                p.y = p.v;
            }
            p.state = 1;
            switch (p.slot) {
            case JR_CHAIN:
                bs_juror_chain(p, a, i);
                break;
            case JR_LEDGER:
                bs_juror_ledger(p, a);
                break;
            case JR_QUILL:
                bs_juror_quill(p, a);
                break;
            case JR_BELL:
                bs_juror_bell(p, a);
                break;
            case JR_BLINDFOLD:
                bs_juror_blindfold(p, a);
                break;
            case JR_PURSE:
                bs_juror_purse(p, a);
                break;
            case JR_SWORD:
                bs_juror_sword(p, a, i);
                break;
            case JR_KEY:
                bs_juror_key(p, a, i);
                break;
            case JR_LANTERN:
                bs_juror_lantern(p, a, i);
                break;
            case JR_BOOK:
                bs_juror_book(p, a);
                break;
            }
            continue;
        }
        if (p.state != 2) {
            p.state = 2;
            bs_arb_juror_release(p);
            p.u = p.x; // where it leaves from
            p.v = p.y;
        }
        float sx, sy;
        bs_arb_seat(p.slot, sx, sy);
        float u = bs_arb_span(a, JUROR_ATTACK_MS, JUROR_ATTACK_MS + JUROR_BACK_MS);
        p.x = p.u + (sx - p.u) * u;
        p.y = p.v + (sy - p.v) * u;
        if (u >= 1) {
            p.exists = false;
        }
    }
}
// Its key: three hits, or the laser.
static void bs_arb_juror_hit(BossPart& p, unsigned owner, unsigned damage, bool laser) {
    if (p.state == 2) {
        return; // already going back
    }
    if (!laser && p.hp > int(damage)) {
        p.hp -= int8_t(damage);
        boss.flash_until = game_ms + 50;
        return;
    }
    p.hp = 0;
    bs_arb_juror_release(p);
    bs_particles(p.x + JUROR_KEY_DX, p.y + JUROR_KEY_DY);
    p.exists = false;
    bs_damage(owner, JUROR_BREAK_DAMAGE);
}
// Walls that march: the sentence lanes and the sword's crescents.
static bool bs_arb_marching(const BossHazard& h) {
    return h.kind == HK_LANE && (h.e == ARB_STYLE_WORDS || h.e == ARB_STYLE_CRESCENT);
}
