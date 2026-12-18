import { S, BLOCKS } from '../../runtime/scene-layout.mjs';
import { WIDTH, COLOUR } from '../constants.mjs';
import { glow } from '../fx.mjs';
import { drawCollect } from './collect.mjs';
import { ROCK_KINDS } from '../rocks-data.mjs';

// The things that drift through the playfield. Each layer draws from `frame`:
// { ctx, px, scene, time, players, hulls, observer, reduced, bossArt, shake, cue }.

// Sprite names for every rock (size, look, spin frame), built once rather than per rock per frame.
const ROCK_SPRITES = Array.from({ length: 3 }, (_, size) =>
    Array.from({ length: 3 }, (_, look) =>
        Array.from({ length: 8 }, (_, frame) => `rock-${size}-${look}-${frame}`),
    ),
);
const ROCK_DIAMETER = [32, 20, 12];

function spriteForSpecial(kind, hp, state, angle, timer, time, calm) {
    const rot8 = ((Math.floor(angle / (Math.PI / 4)) % 8) + 8) % 8;
    const rot16 = ((Math.round((angle * 8) / Math.PI) % 16) + 16) % 16;
    const anim = Math.floor(time / 100);
    switch (kind) {
        case ROCK_KINDS.COMET:
            return { name: `c2-comet-${anim % 3}`, w: 40, h: 20, ox: -8, oy: -10 };
        case ROCK_KINDS.MISSILE:
            return {
                name:
                    state === 1
                        ? `c2-missile-sputter-${rot16}`
                        : `c2-missile-${anim % 2 === 0 ? 'a' : 'b'}-${rot16}`,
                w: 28,
                h: 28,
                ox: -14,
                oy: -14,
            };
        case ROCK_KINDS.CLUSTER:
            return {
                name: state === 1 ? 'c2-cluster-fracture' : `c2-cluster-${rot8}`,
                w: 36,
                h: 36,
                ox: -18,
                oy: -18,
            };
        case ROCK_KINDS.IRON: {
            if (state === 1) return { name: 'c2-iron-clang', w: 36, h: 36, ox: -18, oy: -18 };
            const clampedHp = Math.max(1, Math.min(3, Math.round(hp || 3)));
            return { name: `c2-iron-${clampedHp}-${rot8}`, w: 36, h: 36, ox: -18, oy: -18 };
        }
        case ROCK_KINDS.MINE: {
            const st = Math.max(0, Math.min(3, Math.round(state || 0)));
            return { name: `c2-mine-${st}`, w: 32, h: 32, ox: -16, oy: -16 };
        }
        case ROCK_KINDS.MAGNET:
            return {
                name: calm || state === 1 ? `c2-magnet-calm-${rot8}` : `c2-magnet-${rot8}`,
                w: 38,
                h: 38,
                ox: -19,
                oy: -19,
            };
        case ROCK_KINDS.SWARM:
            return {
                name:
                    state === 1
                        ? 'c2-swarm-up'
                        : state === 2
                          ? 'c2-swarm-down'
                          : `c2-swarm-${(anim + Math.floor(timer / 160)) % 2}`,
                w: 14,
                h: 12,
                ox: -7,
                oy: -6,
            };
        case ROCK_KINDS.PHASE: {
            const name =
                state === 1
                    ? 'c2-phase-out'
                    : state === 2
                      ? `c2-phase-ghost-${rot8}`
                      : state === 3
                        ? 'c2-phase-in'
                        : `c2-phase-solid-${rot8}`;
            return { name, w: 32, h: 32, ox: -16, oy: -16 };
        }
        case ROCK_KINDS.SHARD:
            return { name: `c2-shard-${rot8 % 4}`, w: 12, h: 12, ox: -6, oy: -6 };
        case ROCK_KINDS.MINE_SHOT:
            return { name: 'c2-mine-shot', w: 8, h: 8, ox: -4, oy: -4 };
        default:
            return null;
    }
}

// The layers below read the scene by index: it is the hot path, and a view per record would
// allocate dozens of typed arrays every frame.
export class RockLayer {
    draw({ ctx, px, scene, time, reduced }) {
        const { at, stride, count } = BLOCKS.ROCKS;
        const extraBlock = BLOCKS.ROCK_EXTRA;
        const calm = !!scene[S.CALM_FORCES];
        for (let i = 0; i < count; i++) {
            const rock = at + i * stride;
            if (!scene[rock]) continue;
            const ex = extraBlock.at + i * extraBlock.stride;
            const kind = scene[ex] | 0;
            const x = scene[rock + 1],
                y = scene[rock + 2];
            if (kind === 0) {
                const size = scene[rock + 5],
                    diameter = ROCK_DIAMETER[size];
                const frame = ((Math.floor(scene[rock + 4] / (Math.PI / 4)) % 8) + 8) % 8;
                px.sprite(ROCK_SPRITES[size][i % 3][frame], x - diameter / 2, y - diameter / 2);
                continue;
            }
            const hp = scene[ex + 1],
                state = scene[ex + 2] | 0,
                timer = scene[ex + 3];
            // Magnet pull field rings (drawn behind the magnet sprite unless calm forces is on).
            if (kind === ROCK_KINDS.MAGNET && !calm && state !== 1) {
                const phase = reduced ? 0 : (time / 600) % 1;
                const rOuter = 24 - phase * 9;
                const rInner = 16 - phase * 6;
                ctx.strokeStyle = 'rgba(112, 217, 237, 0.45)';
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.arc(Math.round(x), Math.round(y), Math.max(8, rOuter), 0, Math.PI * 2);
                ctx.stroke();
                ctx.strokeStyle = 'rgba(198, 243, 255, 0.35)';
                ctx.beginPath();
                ctx.arc(Math.round(x), Math.round(y), Math.max(6, rInner), 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            if (kind === ROCK_KINDS.COMET) glow(ctx, x, y, 14, '112,217,237', 0.45);
            if (kind === ROCK_KINDS.MINE && state >= 2)
                glow(ctx, x, y, 16 + state * 3, '237,118,89', state === 3 ? 0.55 : 0.3);
            const spec = spriteForSpecial(kind, hp, state, scene[rock + 4], timer, time, calm);
            if (spec) {
                px.sprite(spec.name, x + spec.ox, y + spec.oy);
            }
        }
    }
}

// The notch on the right edge that says where the next rock will enter, plus
// C2 Comet streak warnings (0.8 s) and Missile lock warnings (0.7 s).
export class SpawnWarningLayer {
    draw({ ctx, px, scene, time }) {
        if (scene[S.SPAWN_WARNING]) {
            const y = Math.round(scene[S.SPAWN_Y]);
            const fast = !!scene[S.PENDING_FAST];
            const pulse = Math.floor(time / 100) % 2 === 0;
            const tone = fast
                ? pulse
                    ? COLOUR.ink
                    : COLOUR.hot
                : pulse
                  ? COLOUR.ink
                  : COLOUR.amber;
            if (fast) px.text('FAST', WIDTH - 16, Math.max(2, y - 14), COLOUR.hot, 1, 'right');
            // Pillar 2: Animated lock-on chevron bracket + sightline tick
            px.box(WIDTH - 13, y - 6, 11, 13, fast ? COLOUR.hot : COLOUR.amber);
            ctx.fillStyle = tone;
            for (let i = 0; i < 4; i++) {
                ctx.fillRect(WIDTH - 9 + i, y - i, 1, 1);
                ctx.fillRect(WIDTH - 9 + i, y + i, 1, 1);
            }
            ctx.fillStyle = fast ? 'rgba(255,96,120,0.55)' : 'rgba(255,202,92,0.45)';
            ctx.fillRect(WIDTH - 28, y, 13, 1);
        }
        const { at, stride, count } = BLOCKS.ROCK_WARNS;
        for (let i = 0; i < count; i++) {
            const w = at + i * stride;
            if (!scene[w]) continue;
            const kind = scene[w + 1] | 0,
                y = Math.round(scene[w + 2]),
                left = scene[w + 3];
            if (kind === ROCK_KINDS.COMET) {
                const imminent = left < 260;
                ctx.fillStyle = imminent ? 'rgba(112,217,237,0.35)' : 'rgba(28,79,105,0.35)';
                ctx.fillRect(0, y - 1, WIDTH - 10, 3);
                ctx.fillStyle = imminent ? '#c6f3ff' : COLOUR.cyan;
                if (imminent) {
                    ctx.fillRect(0, y, WIDTH - 10, 1);
                } else {
                    for (let x = ((time / 25) | 0) % 16; x < WIDTH - 12; x += 16)
                        ctx.fillRect(x, y, 9, 1);
                }
                for (let step = 0; step < 5; step++)
                    ctx.fillRect(WIDTH - 10 + step, y - step, 1, step * 2 + 1);
            } else if (kind === ROCK_KINDS.MISSILE) {
                const blink = Math.floor(time / 90) % 2 === 0;
                const tone = blink ? '#ff8a85' : '#e0424f';
                px.box(WIDTH - 14, y - 5, 11, 11, tone);
                ctx.fillStyle = tone;
                ctx.fillRect(WIDTH - 11, y, 5, 1);
                ctx.fillRect(WIDTH - 9, y - 2, 1, 5);
                for (let x = WIDTH - 38; x < WIDTH - 16; x += 6) ctx.fillRect(x, y, 3, 1);
            }
        }
    }
}

// Glow colour by pickup kind: multishot amber, shield cyan, 2× fire cyan, health red.
const PICKUP_GLOW = ['239,185,99', '110,240,255', '110,240,255', '255,96,108'];
const PICKUP_SPRITE = ['multishot', 'shield', 'doublefire', 'health'];

export class PickupLayer {
    draw({ ctx, px, scene, time, reduced }) {
        if (scene[S.PICKUP_ACTIVE]) {
            glow(
                ctx,
                scene[S.PICKUP_X],
                scene[S.PICKUP_Y],
                11,
                PICKUP_GLOW[scene[S.PICKUP_KIND]] ?? PICKUP_GLOW[1],
                0.45 + 0.15 * Math.sin(time / 180),
            );
            px.sprite(
                PICKUP_SPRITE[scene[S.PICKUP_KIND]] ?? 'shield',
                scene[S.PICKUP_X] - 6,
                scene[S.PICKUP_Y] - 6,
            );
        }
        // Each pickup kind has its own collect animation (collect.mjs).
        drawCollect(ctx, {
            kind: scene[S.COLLECT_KIND],
            left: scene[S.COLLECT_CUE_MS],
            x: scene[S.COLLECT_X],
            y: scene[S.COLLECT_Y],
            dx: scene[S.AIM_X],
            dy: scene[S.AIM_Y],
            reduced,
        });
        this.#drawUpgradeDrops(ctx, scene, time, reduced);
    }
    #drawUpgradeDrops(ctx, scene, time, reduced) {
        const { at, stride, count } = BLOCKS.UPGRADE_DROPS;
        const PALETTE = [
            { colour: '#70d9ed', rgb: '112,217,237' }, // 0: Wingman (cyan)
            { colour: '#efb963', rgb: '239,185,99' }, // 1: Overclock (amber)
            { colour: '#78e8a8', rgb: '120,232,168' }, // 2: Anchor (emerald)
        ];
        for (let i = 0; i < count; i++) {
            const d = at + i * stride;
            if (!scene[d]) continue;
            const kind = scene[d + 1] | 0;
            const bob = reduced ? 0 : Math.sin(time / 200 + i * 1.7) * 2;
            const x = Math.round(scene[d + 2]);
            const y = Math.round(scene[d + 3] + bob);
            const age = scene[d + 4];
            const pal = PALETTE[kind] || PALETTE[0];
            const homing = age >= 8000;
            glow(
                ctx,
                x,
                y,
                homing ? 17 : 13,
                pal.rgb,
                homing ? 0.72 : 0.48 + 0.14 * Math.sin(time / 160),
            );
            // Outer octagonal / diamond frame
            ctx.fillStyle = '#09111d';
            ctx.fillRect(x - 6, y - 6, 13, 13);
            ctx.fillStyle = pal.colour;
            ctx.fillRect(x - 5, y - 7, 11, 1);
            ctx.fillRect(x - 5, y + 7, 11, 1);
            ctx.fillRect(x - 7, y - 5, 1, 11);
            ctx.fillRect(x + 7, y - 5, 1, 11);
            ctx.fillRect(x - 6, y - 6, 1, 1);
            ctx.fillRect(x + 6, y - 6, 1, 1);
            ctx.fillRect(x - 6, y + 6, 1, 1);
            ctx.fillRect(x + 6, y + 6, 1, 1);
            // Distinct inner emblem
            ctx.fillStyle = COLOUR.ink;
            if (kind === 0) {
                // Wingman: sleek escort chevron pointing right
                ctx.fillRect(x - 3, y - 4, 2, 1);
                ctx.fillRect(x - 1, y - 3, 2, 1);
                ctx.fillRect(x + 1, y - 2, 2, 1);
                ctx.fillRect(x + 2, y - 1, 2, 3);
                ctx.fillRect(x + 1, y + 2, 2, 1);
                ctx.fillRect(x - 1, y + 3, 2, 1);
                ctx.fillRect(x - 3, y + 4, 2, 1);
                ctx.fillStyle = pal.colour;
                ctx.fillRect(x - 3, y - 1, 4, 3);
            } else if (kind === 1) {
                // Overclock: crisp lightning bolt
                ctx.fillRect(x, y - 4, 3, 2);
                ctx.fillRect(x - 1, y - 2, 3, 2);
                ctx.fillRect(x - 3, y, 6, 1);
                ctx.fillRect(x - 1, y + 1, 3, 2);
                ctx.fillRect(x - 2, y + 3, 3, 2);
            } else {
                // Anchor: vertical shank, ring, crossbar and flukes
                ctx.fillRect(x - 1, y - 4, 3, 1);
                ctx.fillRect(x, y - 3, 1, 7);
                ctx.fillRect(x - 3, y - 1, 7, 1);
                ctx.fillRect(x - 4, y + 2, 2, 2);
                ctx.fillRect(x + 3, y + 2, 2, 2);
                ctx.fillRect(x - 2, y + 4, 5, 1);
            }
        }
    }
}

const COOP_BULLET = ['#70d9ed', '#efb963'];
const COOP_GLOW = ['112,217,237', '239,185,99'];

// Each player's bullets in their own colour (co-op) or by weapon state (solo).
export class BulletLayer {
    draw({ ctx, scene, players }) {
        const { at, stride, count } = BLOCKS.BULLETS;
        for (let owner = 0; owner < (players ? players.length : 1); owner++) {
            const playerScene = players ? players[owner].scene : scene;
            const body = players
                ? COOP_BULLET[owner]
                : playerScene[S.MULTISHOT_MS] > 0
                  ? COLOUR.cyan
                  : COLOUR.amber;
            for (let i = 0; i < count; i++) {
                const bullet = at + i * stride;
                if (!playerScene[bullet]) continue;
                const x = playerScene[bullet + 1],
                    y = playerScene[bullet + 2],
                    vx = playerScene[bullet + 3],
                    vy = playerScene[bullet + 4];
                const length = Math.hypot(vx, vy) || 1;
                const dx = vx / length,
                    dy = vy / length;
                // Two bright pixels at the head, then the tail in the bullet's colour.
                ctx.fillStyle = COLOUR.ink;
                for (let pixel = 0; pixel < 2; pixel++)
                    ctx.fillRect(
                        Math.round(x - dx * pixel),
                        Math.round(y - dy * pixel),
                        owner === 1 ? 1 : 2,
                        2,
                    );
                ctx.fillStyle = body;
                for (let pixel = 2; pixel < 6; pixel++)
                    ctx.fillRect(
                        Math.round(x - dx * pixel),
                        Math.round(y - dy * pixel),
                        owner === 1 ? 1 : 2,
                        2,
                    );
                const tint = players
                    ? COOP_GLOW[owner]
                    : playerScene[S.MULTISHOT_MS] > 0
                      ? '112,217,237'
                      : '239,185,99';
                glow(ctx, x, y, 6, tint, 0.55);
                // A bullet still inside the muzzle zone gets a brief flash.
                if (
                    playerScene[S.SHIP_ALIVE] &&
                    Math.hypot(x - playerScene[S.SHIP_X], y - playerScene[S.SHIP_Y]) < 22
                )
                    glow(ctx, x, y, 9, '255,222,160', 0.8);
            }
        }
    }
}

export class ParticleLayer {
    draw({ ctx, scene }) {
        const { at, stride, count } = BLOCKS.PARTICLES;
        let colour = '';
        for (let i = 0; i < count; i++) {
            const particle = at + i * stride;
            if (!scene[particle]) continue;
            const next = scene[particle + 3] > 10 ? '#d8b890' : '#8a5a58';
            if (next !== colour) ctx.fillStyle = colour = next;
            ctx.fillRect(Math.round(scene[particle + 1]), Math.round(scene[particle + 2]), 1, 1);
        }
    }
}
