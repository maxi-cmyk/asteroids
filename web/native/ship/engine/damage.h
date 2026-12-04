#pragma once
// Internal adapter: engine context is supplied by combat.h.
static bool loadout_area_target(const BossCircle& circle) {
    return (circle.flags & 1) && circle.type != BC_SHOT;
}
static void loadout_award_solo(unsigned, uint32_t points) {
    combat_award(points);
}
static void (*loadout_award_hook)(unsigned, uint32_t) = loadout_award_solo;
static void loadout_no_stat(unsigned) {
}
static void loadout_boss_hit(unsigned circle, unsigned owner, unsigned damage) {
    // Own accuracy is counted once per projectile below. Secondary damage must
    // not inflate it.
    auto previous = boss_stat_hook;
    boss_stat_hook = loadout_no_stat;
    bs_circle_hit(circle, owner, damage, false);
    boss_stat_hook = previous;
}
static float
loadout_entry(const loadout::Projectile& p, float x, float y, float radius) {
    float dx = p.x - p.px, dy = p.y - p.py, ox = p.px - x, oy = p.py - y;
    float outside = ox * ox + oy * oy - radius * radius;
    if (outside <= 0) {
        return 0;
    }
    float len = dx * dx + dy * dy, projection = ox * dx + oy * dy,
          disc = projection * projection - len * outside;
    if (!len || disc < 0) {
        return 2;
    }
    float t = (-projection - sqrtf(disc)) / len;
    return t >= 0 && t <= 1 ? t : 2;
}
static void loadout_rock(unsigned owner,
                         int index,
                         bool secondary,
                         CombatState& weapons,
                         bool split = true,
                         uint8_t damage = 1) {
    if (!rock_is_shootable(index)) {
        return;
    }
    Asteroid rock = rocks[index];
    if (rock_meta[index].kind == RK_NORMAL && split && rock.size != AST_SMALL
        && free_slots() < 1) {
        return;
    }
    uint32_t pts = rock_points_at(index);
    if (!rock_apply_hit(index, damage, false, split)) {
        return;
    }
    loadout_award_hook(owner, pts);
    if (secondary) {
        weapons.laser_kills++;
    }
    combat_drop(rock.position_x, rock.position_y);
}
static void loadout_blast(unsigned owner,
                          loadout::Projectile& p,
                          CombatState& weapons,
                          float radius) {
    for (int i = 0; i < ASTEROID_MAX; i++) {
        if (rock_is_shootable(i)) {
            float dx = rocks[i].position_x - p.x,
                  dy = rocks[i].position_y - p.y;
            if (dx * dx + dy * dy
                < (radius + rocks[i].radius) * (radius + rocks[i].radius)) {
                loadout_rock(owner, i, true, weapons, false, max(uint8_t(1), uint8_t(p.damage)));
            }
        }
    }
}
static void loadout_seek(loadout::Projectile& p) {
    float speed = sqrtf(p.vx * p.vx + p.vy * p.vy);
    if (speed <= 0.001f) {
        return;
    }
    if (p.kind == loadout::SEEKER) {
        float hx = p.vx / speed, hy = p.vy / speed;
        float tx = p.x + hx * 100.0f, ty = p.y + hy * 100.0f;
        float best_score = 1e9f, target_dist = 1e9f;
        bool found = false;

        auto consider = [&](float cx, float cy, float cvx, float cvy) {
            float dx = cx - p.x, dy = cy - p.y;
            float dist = sqrtf(dx * dx + dy * dy);
            if (dist < 1.0f) {
                return;
            }
            // Two-step intercept prediction so fast-moving rocks are led instead of chased behind.
            float ix = cx, iy = cy;
            if (cvx != 0.0f || cvy != 0.0f) {
                float lead = min(dist / speed, 14.0f);
                ix = constrain(cx + cvx * lead, 0.0f, float(SCREEN_W));
                iy = constrain(cy + cvy * lead, 0.0f, float(SCREEN_H));
                float idx = ix - p.x, idy = iy - p.y;
                lead = min(sqrtf(idx * idx + idy * idy) / speed, 14.0f);
                ix = constrain(cx + cvx * lead, 0.0f, float(SCREEN_W));
                iy = constrain(cy + cvy * lead, 0.0f, float(SCREEN_H));
            }
            float ldx = ix - p.x, ldy = iy - p.y;
            float ldist = sqrtf(ldx * ldx + ldy * ldy);
            if (ldist < 1.0f) {
                return;
            }
            // Strongly favour targets ahead of the bolt so passing rocks do not yank it backward.
            float align = (ldx * hx + ldy * hy) / ldist;
            float penalty = align >= 0.0f ? (1.0f + (1.0f - align) * 1.25f)
                                          : (3.5f + (-align) * 4.0f);
            float score = ldist * penalty;
            if (score < best_score) {
                best_score = score;
                target_dist = ldist;
                tx = ix;
                ty = iy;
                found = true;
            }
        };

        for (int i = 0; i < ASTEROID_MAX; i++) {
            if (rock_is_shootable(i) && !(p.rocks & (1u << i))
                && rocks[i].position_x >= 0 && rocks[i].position_x < SCREEN_W
                && rocks[i].position_y >= 0 && rocks[i].position_y < SCREEN_H) {
                consider(rocks[i].position_x,
                         rocks[i].position_y,
                         rocks[i].velocity_x,
                         rocks[i].velocity_y);
            }
        }
        bs_build_circles();
        for (unsigned i = 0; i < boss_circle_count; i++) {
            const auto& c = boss_circles[i];
            if (!(c.flags & 1) || (c.type != BC_CORE && c.type != BC_PART)) {
                continue;
            }
            consider(c.x, c.y, 0.0f, 0.0f);
        }
        if (found) {
            float current = bs_atan2(p.vy, p.vx);
            float desired = bs_atan2(ty - p.y, tx - p.x);
            float diff = desired - current;
            while (diff > 3.14159265f) {
                diff -= 6.2831853f;
            }
            while (diff < -3.14159265f) {
                diff += 6.2831853f;
            }
            // Smooth cruise curve with stronger terminal lock under 100 px so bolts do not graze past.
            float close = target_dist < 100.0f ? (1.0f - target_dist / 100.0f) : 0.0f;
            float max_turn = 0.18f + (fabsf(diff) < 1.35f ? 0.14f * close : 0.0f);
            float next = current + constrain(diff, -max_turn, max_turn);
            p.vx = cosf(next) * speed;
            p.vy = sinf(next) * speed;
        }
        return;
    }
    float tx = p.x + 100, ty = p.y, distance = 1e9f;
    bool found = false;
    for (int i = 0; i < ASTEROID_MAX; i++) {
        if (rock_is_shootable(i) && rocks[i].position_x >= 0
            && rocks[i].position_x < SCREEN_W) {
            float dx = rocks[i].position_x - p.x,
                  dy = rocks[i].position_y - p.y, d = dx * dx + dy * dy;
            if (d < distance) {
                distance = d;
                tx = rocks[i].position_x;
                ty = rocks[i].position_y;
                found = true;
            }
        }
    }
    bs_build_circles();
    for (unsigned i = 0; i < boss_circle_count; i++) {
        const auto& c = boss_circles[i];
        if (!(c.flags & 1) || (c.type != BC_CORE && c.type != BC_PART)) {
            continue;
        }
        float dx = c.x - p.x, dy = c.y - p.y, d = dx * dx + dy * dy;
        if (d < distance) {
            distance = d;
            tx = c.x;
            ty = c.y;
            found = true;
        }
    }
    if (found && distance > 1) {
        float length = sqrtf(distance);
        float steer = .22f;
        float vx = p.vx * (1 - steer) + (tx - p.x) / length * speed * steer,
              vy = p.vy * (1 - steer) + (ty - p.y) / length * speed * steer;
        length = sqrtf(vx * vx + vy * vy);
        if (length > 0) {
            p.vx = vx / length * speed;
            p.vy = vy / length * speed;
        }
    }
}
