// The Arbiter's body painter (nextSteps.md C3.2, stage 5): the approved storyboard titan driven
// by the engine. The rigged gold body walks (legs by the engine's walk phase, stride by its
// speed), the floating head turns by the engine's yaw with the front mask outlined in its
// colour, the gavel arm and the scales follow their aux slots, the chest singularity surfaces
// where the engine says, and emitters gather light. Around it: the jurors (woken by the Law
// mask's beam, arcing down, their own attack effects and seal keys), the wax seals, contempt
// pips and the Conviction aura, the phase 3 heads with their halos and Mercy's healing cords,
// and the final verdict's gavel-shaped void. Movement particles: steps of light where feet
// land, motes shed as it moves, jets from the soles as it rises, speed lines.
import { S } from '../../../../runtime/scene-layout.mjs';
import { ATTACK, PART } from '../../../scene.mjs';
import { ARBITER, arbPoint } from './geometry.mjs';
import {
    FACE_RIM,
    OX,
    OY,
    Particles,
    RGB,
    TAU,
    bodyCanvas,
    disc,
    dotted,
    dottedRing,
    drawHead,
    floatingHead,
    glow,
    sealKey,
    singularity,
    skeleton,
    sprite,
} from './art.mjs';
import { ICON, drawSword } from './juror-art.mjs';

const A = { face: 0, split: 1, contempt: 2, tilt: 3, pull: 4, yaw: 5, convict: 6, verdict: 7 };
const PINK = '#ff5aa0';

// Per-fight drawing state: particles, smoothed speed and stride, the last footfalls, the last
// health (a weak-point hit flinches the body).
const view = {
    fx: new Particles(),
    last: null,
    vx: 0,
    vy: 0,
    stride: 0,
    lift: [0, 0],
    health: null,
    flinch: -1e9,
    seed: 1,
};
const rand = () => {
    view.seed = (Math.imul(view.seed, 1664525) + 1013904223) >>> 0;
    return view.seed / 4294967296;
};
const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Smoothed speed from the pelvis's motion; resets after a jump (a new fight, a pause).
function track(x, y, time) {
    const last = view.last;
    view.last = { x, y, time };
    if (!last || time - last.time > 200 || time < last.time) {
        view.fx.list = [];
        view.vx = view.vy = view.stride = 0;
        return 16;
    }
    const dt = Math.max(1, time - last.time);
    view.vx = lerp(view.vx, (x - last.x) / dt, 0.3);
    view.vy = lerp(view.vy, (y - last.y) / dt, 0.3);
    const speed = Math.hypot(view.vx, view.vy);
    view.stride = lerp(view.stride, clamp01(speed * 30), Math.min(1, dt / 160));
    view.fx.step(dt);
    return dt;
}
function emit(x, y, sk, dt, rising) {
    const { fx } = view;
    sk.legs.forEach((leg, k) => {
        const was = view.lift[k];
        view.lift[k] = leg.lift;
        if (view.stride > 0.25 && was > 0.08 && leg.lift <= 0.08) {
            const fx0 = x + leg.foot[0],
                fy0 = y + leg.foot[1] + 5;
            fx.add({ kind: 'plate', x: fx0, y: fy0, max: 700, layer: 'back' });
            for (let i = 0; i < 7; i++)
                fx.add({
                    x: fx0,
                    y: fy0,
                    vx: (rand() - 0.5) * 0.12,
                    vy: -rand() * 0.05,
                    max: 300 + rand() * 300,
                    colour: '#fff0b0',
                });
        }
    });
    const speed = Math.hypot(view.vx, view.vy);
    const n = Math.min(4, speed * 60 * (dt / 16));
    for (let i = 0; i < n; i++) {
        const [ox, oy] = [
            [-33, -54],
            [33, -54],
            [-20, 0],
            [20, 0],
            [0, -90],
        ][Math.floor(rand() * 5)];
        fx.add({
            x: x + ox + (rand() - 0.5) * 10,
            y: y + oy + (rand() - 0.5) * 10,
            vx: -view.vx * 0.5,
            vy: -view.vy * 0.5,
            max: 400 + rand() * 300,
            colour: '#ffd36a',
            layer: 'back',
        });
    }
    if (rising || view.vy < -0.03)
        for (const leg of sk.legs)
            for (let i = 0; i < 3; i++)
                fx.add({
                    x: x + leg.foot[0] + (rand() - 0.5) * 8,
                    y: y + leg.foot[1] + 4,
                    vx: (rand() - 0.5) * 0.03,
                    vy: 0.12 + rand() * 0.1,
                    max: 260 + rand() * 200,
                    colour: '#fff4e0',
                    size: rand() < 0.3 ? 2 : 1,
                });
    if (Math.abs(view.vx) > 0.02)
        for (let i = 0; i < 2; i++)
            fx.add({
                kind: 'streak',
                x: x + (view.vx < 0 ? 30 : -50) + rand() * 20,
                y: y - 100 + rand() * 170,
                vx: -view.vx * 0.6,
                max: 250,
                len: 6 + rand() * 8,
                colour: '#c89a40',
                layer: 'back',
            });
}

// ---------------------------------------------------------------- the titan
function scalesAt(ctx, wrist, tilt, alpha) {
    const pivot = [wrist[0], wrist[1] + 6];
    const ends = [-1, 1].map((s) => [
        pivot[0] + s * 16 * Math.cos(tilt),
        pivot[1] + s * 16 * Math.sin(tilt),
    ]);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#e0a83a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(ends[0][0]) + 0.5, Math.round(ends[0][1]) + 0.5);
    ctx.lineTo(Math.round(ends[1][0]) + 0.5, Math.round(ends[1][1]) + 0.5);
    ctx.stroke();
    const pans = ends.map(([x, y]) => [x, y + 14]);
    for (let i = 0; i < 2; i++) {
        const [ex, ey] = ends[i],
            [qx, qy] = pans[i];
        for (const s of [-4, 4])
            dotted(
                ctx,
                ex,
                ey,
                Math.atan2(qy - ey, qx + s - ex),
                Math.hypot(qx + s - ex, qy - ey),
                '#c89a40',
                2,
            );
        ctx.fillStyle = '#b06a2a';
        ctx.fillRect(Math.round(qx) - 6, Math.round(qy), 13, 2);
        ctx.fillStyle = '#ffe0a0';
        ctx.fillRect(Math.round(qx) - 5, Math.round(qy), 11, 1);
    }
    const heavy = pans[tilt >= 0 ? 1 : 0];
    ctx.fillStyle = '#c83a3a';
    ctx.fillRect(Math.round(heavy[0]) - 4, Math.round(heavy[1]) - 5, 3, 5);
    ctx.fillStyle = '#d8dce6';
    ctx.fillRect(Math.round(heavy[0]) + 1, Math.round(heavy[1]) - 5, 3, 5);
    ctx.globalAlpha = 1;
    return { pivot, pans, heavy };
}
// The gather glow on an emitter (aux[15]).
const GATHER_RGB = {
    [ARBITER.gather.wrist]: RGB.gold,
    [ARBITER.gather.pans]: RGB.gold,
    [ARBITER.gather.halo]: RGB.gold,
    [ARBITER.gather.wrath]: RGB.wrath,
    [ARBITER.gather.law]: RGB.law,
    [ARBITER.gather.mercy]: RGB.mercy,
};
function titan(b, ghost) {
    const { ctx, x, y, aux, time, flash, state } = b;
    const alpha = b.alpha * (ghost ? 0.18 : 1);
    const dt = track(x, y, time);
    const gavel = aux[12];
    const sk = skeleton(aux[13], view.stride, gavel);
    const rising = aux[14] === ARBITER.move.rise;
    if (!ghost) emit(x, y, sk, dt, rising);
    view.fx.draw(ctx, 'back');
    // Standing still, it stands on two faint steps of light.
    if (view.stride < 0.2 && !ghost)
        for (const leg of sk.legs) {
            ctx.globalAlpha = 0.5 * alpha;
            ctx.fillStyle = '#c89a40';
            ctx.fillRect(Math.round(x + leg.foot[0]) - 9, Math.round(y + leg.foot[1] + 5), 19, 1);
            ctx.globalAlpha = 1;
        }
    // A weak-point hit flinches the body (pink rim, a 1 px jolt).
    if (view.health !== null && state.health < view.health && aux[8] > 0) view.flinch = time;
    view.health = state.health;
    const flinch = time - view.flinch < 160;
    const bob = -Math.max(sk.legs[0].lift, sk.legs[1].lift) * 2;
    const open = aux[8] > 0;
    sprite(ctx, bodyCanvas(aux[13], view.stride, gavel), x - OX + (flinch ? 1 : 0), y - OY + bob, {
        rim: open || flinch ? PINK : null,
        flash: Math.max(flash, flinch ? 0.4 : 0),
        alpha,
    });
    const at = ([px, py]) => [x + px, y + py + bob];
    const tilt = 0.25 * (aux[A.tilt] >= 0 ? 1 : -1) + aux[A.tilt] * 0.3;
    const scales = scalesAt(ctx, at(sk.scales.wrist), tilt, alpha);
    // The chest singularity, shut behind its clasp.
    const chest = at([0, -47]);
    glow(ctx, chest[0], chest[1], 6, RGB.void, 0.5 * alpha);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#20103a';
    ctx.fillRect(Math.round(chest[0]) - 2, Math.round(chest[1]) - 2, 5, 5);
    ctx.fillStyle = '#b49cff';
    ctx.fillRect(Math.round(chest[0]), Math.round(chest[1]) - 1, 1, 2);
    ctx.globalAlpha = 1;
    const gavelHead = at([
        sk.hammer.wrist[0] + sk.hammer.dir[0] * 22,
        sk.hammer.wrist[1] + sk.hammer.dir[1] * 22,
    ]);
    return { sk, bob, scales, chest, gavelHead, alpha };
}

// ---------------------------------------------------------------- jurors
const JUROR_ICON = [
    ICON.chain,
    ICON.ledger,
    ICON.quill,
    ICON.bell,
    ICON.blindfold,
    ICON.purse,
    ICON.sword,
    ICON.key,
    ICON.lantern,
    ICON.book,
];
const J = ARBITER.juror;
function juror(ctx, j, b, law, time) {
    const age = j.r,
        a = age - J.arrive;
    const id = j.slot;
    // The Law mask's beam wakes its seat.
    if (age < J.wake && law) {
        const u = age / J.wake;
        ctx.strokeStyle = '#78c8ff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(law[0]) + 0.5, Math.round(law[1]) + 0.5);
        ctx.lineTo(Math.round(lerp(law[0], j.x, u)) + 0.5, Math.round(lerp(law[1], j.y, u)) + 0.5);
        ctx.stroke();
        glow(ctx, j.x, j.y, 6, RGB.law, 1);
    }
    const fade = j.state === 2 ? 0.6 : 1;
    ctx.globalAlpha = (age < J.arrive ? 0.4 + 0.6 * clamp01((age - J.wake) / 600) : 1) * fade;
    if (age >= J.arrive && j.state === 1) jurorUnder(ctx, id, a, j, b, time);
    if (id === 6) drawSword(ctx, j.x, j.y, swordAngle(a));
    else JUROR_ICON[id](ctx, j.x, j.y);
    ctx.globalAlpha = 1;
    if (j.state === 1) {
        jurorOver(ctx, id, a, j, b, time);
        sealKey(ctx, j.x + ARBITER.jurorKey[0], j.y + ARBITER.jurorKey[1], time, 3 - j.hp);
    }
}
// The sword's blade angle through its slashes (each 1600 ms: wound back while warned, then
// the downward slash, then it rises again).
function swordAngle(a) {
    if (a < 0) return 0.25;
    const s = a % 1600;
    if (s < 900) return lerp(0.25, 0.95, clamp01(s / 900));
    if (s < 1070) return lerp(0.95, -2.35, clamp01((s - 900) / 170) ** 1.6);
    return lerp(-2.35, 0.25, clamp01((s - 1250) / 350));
}
// Effects under a juror's icon: the lantern's cone, the ledger's pages.
function jurorUnder(ctx, id, a, j) {
    if (id === 8) {
        const sweep = Math.PI + Math.sin(a / 700) * 0.45;
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = '#ffe08a';
        ctx.beginPath();
        ctx.moveTo(j.x, j.y);
        ctx.arc(j.x, j.y, 320, sweep - 0.18, sweep + 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    if (id === 1)
        for (let k = 0; k < 6; k++) {
            const p = a - k * 150;
            if (p < 0 || p >= 900) continue;
            const col = k & 1,
                sign = (col ? 1 : -1) * (k < 3 ? 1 : -1);
            const px = j.x - 20 - col * 26,
                py = j.y + sign * Math.min(90, p * 0.12);
            ctx.fillStyle = '#f0e2c0';
            ctx.fillRect(Math.round(px) - 3, Math.round(py) - 4, 6, 8);
            ctx.fillStyle = '#8a6a4a';
            ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 1);
            ctx.fillRect(Math.round(px) - 2, Math.round(py), 4, 1);
        }
}
// Effects over everything near it: the bell's toll glow, the sword's slash trail, the
// blindfold's dark.
function jurorOver(ctx, id, a, j, b, time) {
    if (id === 3)
        for (let k = 0; k < 3; k++) {
            const age = a - 300 - k * 900;
            if (age >= 0 && age < 200) glow(ctx, j.x, j.y, 14, RGB.mercy, 1 - age / 200);
        }
    if (id === 6) {
        const s = a % 1600;
        if (a >= 0 && s >= 900 && s < 1150) {
            const u = clamp01((s - 900) / 170),
                fade = 1 - clamp01((s - 1070) / 80);
            ctx.globalAlpha = 0.5 * fade;
            ctx.fillStyle = '#e4ecfa';
            for (let th = 0.95; th > lerp(0.95, -2.35, u); th -= 0.08)
                for (const r of [96, 110, 124])
                    ctx.fillRect(
                        Math.round(j.x + Math.sin(th) * r),
                        Math.round(j.y - Math.cos(th) * r),
                        2,
                        2,
                    );
            ctx.globalAlpha = 1;
        }
    }
    if (id === 4) {
        const dark = a > 300 && a < 3100 ? Math.min(1, (a - 300) / 300, (3100 - a) / 300) : 0;
        if (dark > 0) {
            const sx = b.scene[S.SHIP_X],
                sy = b.scene[S.SHIP_Y];
            ctx.save();
            // Reduced motion dims instead of darkening (the dark is a flash of the whole field).
            ctx.fillStyle = `rgba(0,0,0,${(b.reduced ? 0.4 : 0.78) * dark})`;
            ctx.beginPath();
            ctx.rect(0, 0, 480, 270);
            ctx.arc(sx, sy, 34, 0, TAU, true);
            ctx.fill('evenodd');
            ctx.restore();
            dottedRing(ctx, sx, sy, 34, '#4a3a6a', 40, time / 900);
        }
    }
}

// ---------------------------------------------------------------- wax seals, contempt, conviction
function waxSeal(ctx, x, y, r, hits, time) {
    glow(ctx, x, y, r + 4, RGB.wrath, 0.35 + 0.2 * Math.sin(time / 160));
    ctx.fillStyle = '#5a1008';
    disc(ctx, x, y, r);
    ctx.fillStyle = '#c0452c';
    disc(ctx, x, y, r - 1);
    ctx.fillStyle = '#e0684a';
    disc(ctx, x - 1, y - 1, r - 4);
    // the stamp: a gavel pressed into the wax
    ctx.fillStyle = '#7a1a10';
    ctx.fillRect(Math.round(x) - 4, Math.round(y) - 3, 8, 3);
    ctx.fillRect(Math.round(x) - 1, Math.round(y), 2, 5);
    // a crack per hit taken
    ctx.strokeStyle = '#2a0404';
    ctx.lineWidth = 1;
    for (let i = 0; i < hits; i++) {
        const a = i * 2.1 + 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5);
        ctx.lineTo(Math.round(x + Math.cos(a) * r) + 0.5, Math.round(y + Math.sin(a) * r) + 0.5);
        ctx.stroke();
    }
}
function pips(ctx, x, y, filled) {
    for (let i = 0; i < 3; i++) {
        const px = Math.round(x - 8 + i * 7),
            py = Math.round(y);
        ctx.fillStyle = '#2a1c08';
        ctx.fillRect(px - 1, py - 1, 5, 5);
        ctx.fillStyle = i < filled ? '#ffe082' : '#5a4a20';
        ctx.fillRect(px, py, 3, 3);
    }
}
function convictionAura(ctx, x, y, time) {
    const p = 0.5 + 0.5 * Math.sin(time / 90);
    glow(ctx, x, y, 70, RGB.gold, 0.18 + 0.12 * p);
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + time / 700;
        const r = 52 + Math.sin(time / 200 + i) * 4;
        ctx.fillStyle = i % 2 ? '#ffe08a' : '#fff4c8';
        ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 1.4), 2, 2);
    }
}

// ---------------------------------------------------------------- the verdict's void
export function gavelVoid(ctx, x, y, grow, time) {
    glow(ctx, x, y, 30 * grow + 4, RGB.void, 0.8);
    ctx.fillStyle = '#05020c';
    ctx.fillRect(
        Math.round(x - 14 * grow),
        Math.round(y - 7 * grow),
        Math.round(28 * grow),
        Math.round(14 * grow),
    );
    ctx.fillRect(
        Math.round(x - 2 * grow),
        Math.round(y),
        Math.round(4 * grow),
        Math.round(22 * grow),
    );
    ctx.strokeStyle = '#b49cff';
    ctx.lineWidth = 1;
    ctx.strokeRect(
        Math.round(x - 14 * grow) - 0.5,
        Math.round(y - 7 * grow) - 0.5,
        Math.round(28 * grow) + 1,
        Math.round(14 * grow) + 1,
    );
    dottedRing(ctx, x, y, 28, '#b49cff', 48, time * 0.002);
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + time * 0.0004;
        const r = 120 - ((time * 0.03 + i * 12) % 90);
        ctx.fillStyle = 'rgba(180,156,255,0.5)';
        ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 1);
    }
}

// ---------------------------------------------------------------- the painter
export function arbiter(b) {
    const { ctx, aux, parts, time, state } = b;
    const split = aux[A.split] > 0.5;
    const body = titan(b, split);
    const { alpha } = body;
    const head = arbPoint(b, ARBITER.head);
    const spokes = state.attack === ATTACK.arSpokes;
    const haloSpin = time * (spokes ? 0.0012 : 0.0002);
    let masks = null;
    if (!split) {
        const hx = head[0] + Math.sin(time / 1100) * 1.5,
            hy = head[1] + Math.sin(time / 700) * 2 + body.bob * 0.5;
        masks = drawHead(
            ctx,
            hx,
            hy,
            { theta: aux[A.yaw], front: aux[A.face] | 0 },
            {
                alpha,
                haloSpin,
                now: time,
            },
        );
        // Contempt pips over the crown; the Conviction aura replaces the old dashed circle.
        if (aux[A.contempt] > 0) pips(ctx, hx, hy - 36, aux[A.contempt]);
        if (aux[A.convict] > 0.5) convictionAura(ctx, body.chest[0], body.chest[1], time);
    }
    // An emitter gathering light.
    const g = aux[15];
    if (g && !split) {
        const where =
            g === ARBITER.gather.wrist
                ? body.gavelHead
                : g === ARBITER.gather.pans
                  ? body.scales.heavy
                  : g === ARBITER.gather.halo
                    ? head
                    : masks?.[['wrath', 'law', 'mercy'][g - ARBITER.gather.wrath]];
        if (where) {
            const level = 0.6 + 0.4 * Math.sin(time / 60);
            glow(ctx, where[0], where[1], 8 + level * 8, GATHER_RGB[g], 0.5 + level * 0.4);
            ctx.fillStyle = '#fff4e0';
            ctx.fillRect(Math.round(where[0]) - 1, Math.round(where[1]) - 1, 2, 2);
        }
    }
    // The scales' tilt, shown on the field as a faint tilted floor line while it pulls.
    if (aux[A.pull] > 0.5 && !split) {
        ctx.globalAlpha = 0.35;
        dotted(
            ctx,
            0,
            135 - aux[A.tilt] * 40,
            Math.atan2(aux[A.tilt] * 80, 480),
            490,
            '#c89a40',
            5,
        );
        ctx.globalAlpha = 1;
    }
    // The weak point.
    if (!split && aux[8] !== 0) {
        singularity(
            ctx,
            aux[9],
            aux[10],
            aux[8] < 0 ? { twitch: -aux[8], open: 0 } : { twitch: 0, open: 1, left: aux[8] },
            time,
        );
    }
    // Wax seals (full contempt, or Mercy's in phase 3).
    for (const s of parts.filter((p) => p.kind === PART.star))
        waxSeal(ctx, s.x, s.y, split ? 9 : 11, 3 - s.hp, time);
    // Phase 3: each head in its own halo; Mercy's healing cords while its seal holds.
    if (split) {
        const heads = parts.filter((p) => p.kind === PART.head);
        const mercy = heads.find((h) => h.slot === 2);
        const healing = mercy && parts.some((p) => p.kind === PART.star);
        if (healing)
            for (const h of heads) {
                if (h === mercy) continue;
                ctx.globalAlpha = 0.6 + 0.3 * Math.sin(time / 120);
                dotted(
                    ctx,
                    mercy.x,
                    mercy.y,
                    Math.atan2(h.y - mercy.y, h.x - mercy.x),
                    Math.hypot(h.x - mercy.x, h.y - mercy.y),
                    '#ffd36a',
                    3,
                );
                ctx.globalAlpha = 1;
            }
        for (const h of heads)
            floatingHead(ctx, h.slot, h.x, h.y, time, {
                rim: aux[A.verdict] > 0.5 ? PINK : FACE_RIM[h.slot],
                alpha: b.alpha,
            });
    }
    // The jurors, from the Law mask (or the Law head).
    const law =
        masks?.law ??
        (() => {
            const h = parts.find((p) => p.kind === PART.head && p.slot === 1);
            return h ? [h.x, h.y] : head;
        })();
    for (const j of parts.filter((p) => p.kind === PART.juror)) juror(ctx, j, b, law, time);
    view.fx.draw(ctx, 'front');
}
