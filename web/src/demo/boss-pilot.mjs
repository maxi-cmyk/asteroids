import { predictMotion } from '../ship/motion-prediction.mjs';
import { SHIPS } from '../ship/catalogue.mjs';
import { S } from '../runtime/scene-layout.mjs';
// The steering and target choice of a scripted boss pilot. It reads the same scene the renderer
// reads, picks the sub-target a person would, and keeps clear of every shot, lethal hazard and
// body. The boss tests use it to prove each fight is beatable, and the Home demo flies with it.
import {
    ARBITER,
    HAZARD,
    PART,
    SHOT,
    SIGN_KEY,
    NINEFOLD,
    RAM_LANE,
    bossState,
} from '../boss/scene.mjs';
import { FOX_POSES } from '../boss/act1/bosses/ninefold/poses.mjs';

const SPEED = 3.65625,
    SHIP = 7;
const wrap = (a) => {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
};
// Lanes that march left by d a tick once warned (native/boss/fights/arbiter/): the Arbiter's
// sentence lanes and the sword's crescents.
const WORD_LANE = 24,
    CRESCENT = 25;
const SHOT_R = [2, 3, 3, 4, 2.5, 4, 5, 5, 18, 2, 2.5, 3, 6, 3.5, 3.5, 4, 3, 3, 2.5];

export function hazardHits(h, px, py, r = SHIP) {
    const dx = px - h.x,
        dy = py - h.y;
    switch (h.kind) {
        case HAZARD.beam:
        case HAZARD.arm:
            // A sweeping beam or arm: a person keeps out of the whole wedge it will sweep
            // (c to e), not just where it points now.
            if (h.e !== h.c && h.e !== 0) {
                const dist = Math.hypot(dx, dy),
                    len = h.kind === HAZARD.beam ? 520 : h.b;
                if (dist > len + r) return false;
                const lo = Math.min(h.c, h.e),
                    hi = Math.max(h.c, h.e),
                    pad = Math.atan2(r + 5, Math.max(1, dist));
                const ang = h.c + wrap(Math.atan2(dy, dx) - h.c);
                if (ang >= lo - pad && ang <= hi + pad) return true;
            }
        // falls through: the line it points along now
        case HAZARD.lane: {
            const ca = Math.cos(h.a),
                sa = Math.sin(h.a),
                along = dx * ca + dy * sa,
                across = -dx * sa + dy * ca;
            // The Bastion's ram lane starts at its nose and moves left with it as it charges:
            // the whole row up to the left edge is where it goes, not just the marked length.
            const len =
                h.kind === HAZARD.beam
                    ? 520
                    : h.kind === HAZARD.lane && h.e === RAM_LANE
                      ? Math.max(h.b, (h.x + 20) / Math.max(0.5, Math.abs(Math.cos(h.a))))
                      : h.b;
            const half = h.kind === HAZARD.lane ? h.c : h.kind === HAZARD.beam ? 5 : 5 + r * 0.3;
            return along >= 0 && along <= len && Math.abs(across) < half + r;
        }
        case HAZARD.pool:
            return dx * dx + dy * dy < (h.c + r) ** 2;
        case HAZARD.burn:
            return dx * dx + dy * dy < (h.c + r * 0.6) ** 2;
        case HAZARD.ring: {
            const dist = Math.hypot(dx, dy);
            if (Math.abs(dist - h.b) >= 4 + r * 0.6) return false;
            return Math.abs(wrap(Math.atan2(dy, dx) - h.a)) >= h.c;
        }
        default:
            return false;
    }
}
// Scorched ground burns like a lethal hazard once it is down (before that it is only a mark).
const lethal = (h) => h.kind <= HAZARD.arm || (h.kind === HAZARD.burn && h.warn === 0);

export class BossPilot {
    // `extraDanger(px, py, ahead)` adds a cost for anything else to avoid (the demo adds rocks).
    // `steadyOnlyInDanger` keeps the last heading only while something threatens: without it the
    // bonus outweighs the pull home, so a calm ship drifts into a wall and stays there (the demo
    // and the boss bot both set it).
    constructor(game, { margin = 12, extraDanger = null, steadyOnlyInDanger = false } = {}) {
        this.game = game;
        this.margin = margin;
        this.extraDanger = extraDanger;
        this.steadyOnlyInDanger = steadyOnlyInDanger;
        this.last = null;
    }
    body() {
        const v = new Float32Array(this.game.api.memory.buffer, this.game.api.web_boss_body(), 121);
        return Array.from({ length: v[0] }, (_, i) => ({
            x: v[1 + i * 3],
            y: v[2 + i * 3],
            r: v[3 + i * 3],
        }));
    }
    // The point a player would shoot at, or null to hold fire.
    target(scene, boss, parts) {
        const { x, y, aux } = boss,
            ship = { x: scene[S.SHIP_X], y: scene[S.SHIP_Y] };
        const nearest = (list) =>
            list.sort(
                (a, b) =>
                    Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y),
            )[0];
        switch (boss.kind) {
            case 0:
                return aux[0] > 0.5 ? { x, y } : null;
            case 6:
                return aux[0] > 0.5 ? { x, y } : null;
            case 1:
                return { x, y };
            case 7:
                return { x, y };
            case 2: {
                // Ninefold (Wave 15 Ember Wastes main boss): pop illusions, hit forehead when open, else tails.
                if (aux[1] > 0.5) return null;
                const decoys = parts.filter((p) => p.kind === PART.decoy);
                if (decoys.length)
                    return nearest(
                        decoys.map((p) => ({
                            x: p.x + NINEFOLD.body[0] * NINEFOLD.illusionScale,
                            y: p.y + NINEFOLD.body[1] * NINEFOLD.illusionScale,
                        })),
                    );
                const s = aux[5] || 1,
                    pose = FOX_POSES[aux[6] | 0] ?? FOX_POSES[0],
                    flip = aux[7] > 0 ? -1 : 1,
                    mark = { x: x + pose.mark[0] * s * flip, y: y + pose.mark[1] * s };
                if (aux[2] > 0.5) return mark;
                const tails = parts.filter((p) => p.kind === PART.tail);
                return tails.length ? nearest(tails) : mark;
            }
            case 8:
                // Kindle: molten heart open after each attack.
                return aux[1] > 0.45 ? { x, y } : null;
            case 3: {
                // The Bastion: its engines are where it is hurt (P4.4).
                const engines = parts.filter((p) => p.kind === PART.engine && p.state === 0);
                return engines.length ? nearest(engines) : null;
            }
            case 9:
                return { x: x + 68, y };
            case 4: {
                const bubbles = parts.filter((p) => p.kind === PART.bubble);
                return bubbles.length ? nearest(bubbles) : { x, y: y - 37 };
            }
            case 10:
                return { x, y: y - 25 };
            case 5: {
                // The Zodiarch: break a creature by its key star; otherwise the pearl when open.
                const keys = parts
                    .filter((p) => p.kind === PART.sign && p.state === 1 && p.x < 470 && p.y < 262)
                    .map((p) => ({ x: p.x + SIGN_KEY[p.slot][0], y: p.y + SIGN_KEY[p.slot][1] }));
                if (keys.length) return nearest(keys);
                return aux[1] > 0.5 ? { x: aux[4], y: aux[5] } : null;
            }
            case 11: {
                // Solstice: break either orbiting Key-Star node to crack the Dyson shell open.
                if (aux[1] > 0.45) return { x, y };
                const stars = parts.filter((p) => p.kind === PART.star);
                return stars.length ? nearest(stars) : { x, y };
            }
            case 17: {
                // The Arbiter (nextSteps.md C3.2.2): a phase 3 head; else a wax seal; else the
                // singularity while open; else the floating head unless Mercy faces you.
                const heads = parts.filter((p) => p.kind === PART.head);
                // A juror's seal key: breaking it ends its attack and wounds the Arbiter.
                const keys = parts
                    .filter((p) => p.kind === PART.juror && p.state === 1)
                    .map((p) => ({ x: p.x + ARBITER.jurorKey[0], y: p.y + ARBITER.jurorKey[1] }));
                if (keys.length) return nearest(keys);
                const seals = parts.filter((p) => p.kind === PART.star);
                // Phase 3: Mercy's seal first (it heals the others), then the nearest head.
                if (aux[1] > 0.5)
                    return seals.length ? nearest(seals) : heads.length ? nearest(heads) : null;
                if (seals.length) return nearest(seals);
                if (aux[8] > 0) return { x: aux[9], y: aux[10] };
                // The head floats high: shoot up at it from nearer mid-field.
                const head = heads[0];
                return aux[0] !== 2 && head
                    ? { x: head.x, y: head.y, homeY: (head.y + 150) / 2 }
                    : null;
            }
            default:
                return { x, y };
        }
    }
    // Danger of standing at (px, py) `ahead` ticks from now.
    danger(px, py, scene, boss, shots, hazards, body, ahead) {
        let cost = 0;
        if (px < 16 || px > 464 || py < 16 || py > 248) cost += 1e4;
        // Level with or behind a boss is where the repel ring goes (native/boss/motion.h):
        // a sensible pilot stays in front.
        // The Arbiter's x is its pelvis: its scales hang 75 px further left.
        if (boss && px > boss.x - (boss.kind === 17 ? 110 : 40)) cost += 300;
        for (const s of shots) {
            const reach = SHOT_R[s.family] + SHIP + this.margin;
            const sx = s.x + Math.cos(s.angle) * speedOf(s) * ahead,
                sy = s.y + Math.sin(s.angle) * speedOf(s) * ahead;
            const d = Math.hypot(sx - px, sy - py);
            if (s.family === SHOT.lob) continue;
            if (d < reach) cost += (400 * (reach - d)) / reach + 80;
        }
        for (let h of hazards) {
            if (!lethal(h)) continue;
            const soon = h.warn > 0 ? h.warn < 700 + 20 * ahead : true;
            if (!soon) continue;
            // The Arbiter's word columns march left by d a tick once written.
            if (h.kind === HAZARD.lane && (h.e === WORD_LANE || h.e === CRESCENT))
                h = { ...h, x: h.x - h.d * Math.max(0, ahead - h.warn / 20) };
            for (const grow of [0, 7])
                if (hazardHits(h, px, py, SHIP + this.margin * 0.5 + grow)) {
                    cost += 600 + (grow ? 0 : 400);
                    break;
                }
        }
        for (const c of body) {
            const d = Math.hypot(c.x - px, c.y - py),
                reach = c.r + SHIP + this.margin;
            if (d < reach) cost += (1000 * (reach - d)) / reach + 200;
        }
        return cost + (this.extraDanger ? this.extraDanger(px, py, ahead) : 0);
    }
    // The one-tick move (dx, dy each -1..0..1) with the least danger over the next 22 ticks.
    // `home` is where to drift when nothing threatens.
    steer(scene, { shots, hazards, body }, home) {
        const boss = scene[S.BOSS_ACTIVE]
            ? { x: scene[S.BOSS_X], y: scene[S.BOSS_Y], kind: bossState(scene).kind }
            : null;
        const sx = scene[S.SHIP_X],
            sy = scene[S.SHIP_Y];
        const speed = SPEED * (scene[S.LOADOUT_ENABLED] ? SHIPS[scene[S.SHIP_TYPE]].speed : 1);
        const here = this.danger(sx, sy, scene, boss, shots, hazards, body, 0);
        // A sweeping wedge, or a lane wider than 22 ticks of flying (the Bastion's ramming
        // run), can take longer than that to leave: look further.
        const wedge = hazards.some(
            (h) =>
                ((h.kind === HAZARD.beam || h.kind === HAZARD.arm) && h.e !== h.c && h.e !== 0) ||
                (h.kind === HAZARD.lane && h.c > 40),
        );
        const horizon = wedge ? [1, 3, 6, 10, 15, 22, 30, 40] : [1, 3, 6, 10, 15, 22];
        let best = null;
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
                const len = Math.hypot(dx, dy) || 1,
                    mx = (dx / len) * speed,
                    my = (dy / len) * speed;
                const predicted = scene[S.LOADOUT_ENABLED]
                    ? predictMotion(scene, dx, dy, horizon.at(-1))
                    : null;
                let cost = 0;
                for (const ahead of horizon) {
                    const px = predicted?.[ahead][0] ?? sx + mx * ahead,
                        py = predicted?.[ahead][1] ?? sy + my * ahead;
                    cost += this.danger(
                        Math.max(16, Math.min(464, px)),
                        Math.max(16, Math.min(248, py)),
                        scene,
                        boss,
                        shots,
                        hazards,
                        body,
                        ahead,
                    );
                }
                const nx = predicted?.[1][0] ?? sx + mx,
                    ny = predicted?.[1][1] ?? sy + my;
                // Drift home only when nothing threatens; keep going the way we were going.
                if (!here)
                    cost +=
                        Math.hypot(nx - home.x, (ny - home.y) * 0.35) * 0.35 + (dx || dy ? 0.2 : 0);
                if (
                    (here || !this.steadyOnlyInDanger) &&
                    this.last &&
                    this.last.dx === dx &&
                    this.last.dy === dy
                )
                    cost -= 3;
                if (!best || cost < best.cost) best = { cost, dx, dy };
            }
        this.last = best;
        return best;
    }
}
function speedOf(s) {
    switch (s.family) {
        case SHOT.needle:
            return 2.2;
        case SHOT.shard:
            return 1.6;
        case SHOT.fast:
            return 2.6;
        case SHOT.bolt:
            return 3;
        case SHOT.sine:
            return 1.8;
        case SHOT.pellet:
            return 1.7;
        case SHOT.missile:
            return 1.4;
        case SHOT.mine:
            return 0.8;
        case SHOT.spore:
            return 1;
        case SHOT.ember:
            return 2.4;
        case SHOT.curve:
            return 2;
        case SHOT.fireball:
            return 1.1;
        case SHOT.sun:
            return 1.7;
        case SHOT.meteor:
            return 1.9;
        case SHOT.coin:
            return 2.9;
        case SHOT.letter:
            return 1.5;
        case SHOT.ink:
            return 1.6;
        default:
            return 0;
    }
}
