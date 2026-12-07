// The Arbiter's death (nextSteps.md C3.2.5): the masks crack in order (Mercy, Law, Wrath) and
// burst into shards, the brass halo falls to the floor of the field and rolls away, the titan's
// body fades, and the singularity (the verdict's void, or the chest if it never opened)
// collapses to a point and goes out in rays. A pure function of the snapshot and the age.
import { ARBITER } from '../../act2/bosses/arbiter/geometry.mjs';
import {
    FACE_RIM,
    OX,
    OY,
    bodyCanvas,
    disc,
    dottedRing,
    drawMask,
    sprite,
} from '../../act2/bosses/arbiter/art.mjs';
import { HAZARD, PART, bossHazards, bossParts, bossState } from '../../scene.mjs';
import { TAU, clamp01, dim, ring, rays, shake, whiteFlash } from '../fx.mjs';

export const ARBITER_DEATH_MS = 3000;
const CRACK = [/* Wrath */ 1250, /* Law */ 800, /* Mercy */ 350];
const CRACK_MS = 260;
const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
};

// A mask with a crack spreading over it, then its shards flying.
function mask(ctx, k, x, y, age) {
    const at = CRACK[k];
    if (age < at) {
        drawMask(ctx, k, x, y, 1, { rim: FACE_RIM[k] });
        const u = clamp01((age - (at - CRACK_MS)) / CRACK_MS);
        if (u > 0) {
            ctx.fillStyle = '#1c0f08';
            let cx = x,
                cy = y - 16;
            for (let i = 0; i < Math.round(u * 12); i++) {
                cx += Math.round((hash(k * 31 + i) - 0.5) * 4);
                cy += 3;
                ctx.fillRect(Math.round(cx), Math.round(cy), 1, 3);
            }
        }
        return;
    }
    const a = age - at;
    if (a > 700) return;
    ctx.globalAlpha = 1 - a / 700;
    for (let i = 0; i < 12; i++) {
        const ang = hash(k * 17 + i) * TAU,
            v = 0.05 + hash(k * 5 + i + 9) * 0.07;
        const px = x + Math.cos(ang) * v * a,
            py = y + Math.sin(ang) * v * a + 0.00012 * a * a;
        ctx.fillStyle = i % 3 ? FACE_RIM[k] : '#fff4dc';
        ctx.fillRect(Math.round(px), Math.round(py), i % 2 ? 2 : 3, 2);
    }
    ctx.globalAlpha = 1;
}

// The brass halo: drops from the head to the floor (one bounce), then rolls off to the left.
function halo(ctx, hx, hy, age) {
    const from = 1300;
    if (age < from) {
        dottedRing(ctx, hx, hy, ARBITER.haloR, '#c89a40', 64, 0);
        return;
    }
    const t = age - from,
        floor = 270 - ARBITER.haloR - 4,
        fall = Math.sqrt((2 * (floor - hy)) / 0.0006);
    let y, x;
    if (t < fall) {
        y = hy + 0.0003 * t * t;
        x = hx;
    } else {
        const b = t - fall,
            bounce = Math.max(0, 0.25 * b - 0.0006 * b * b);
        y = floor - bounce;
        x = hx - 0.12 * b;
    }
    const spin = -(hx - x) / ARBITER.haloR;
    ctx.globalAlpha = clamp01(1 - (t - 1000) / 600);
    dottedRing(ctx, x, Math.min(y, floor), ARBITER.haloR, '#c89a40', 64, spin);
    ctx.fillStyle = '#ffd36a';
    for (let i = 0; i < ARBITER.seats; i++) {
        const a = (i / ARBITER.seats) * TAU + spin;
        ctx.fillRect(
            Math.round(x + Math.cos(a) * ARBITER.haloR) - 1,
            Math.round(Math.min(y, floor) + Math.sin(a) * ARBITER.haloR) - 1,
            3,
            3,
        );
    }
    ctx.globalAlpha = 1;
}

// The singularity folding in on itself, then gone in a flash.
function collapse(d, x, y, from, R) {
    const { ctx, age } = d;
    const t = age - from;
    if (t < 0) {
        ctx.fillStyle = '#05020c';
        disc(ctx, x, y, R);
        dottedRing(ctx, x, y, R + 4, '#b49cff', 40, age * 0.003);
        return;
    }
    const u = clamp01(t / 500);
    if (u < 1) {
        const r = Math.max(1, R * (1 - u * u));
        ctx.fillStyle = '#05020c';
        disc(ctx, x, y, r);
        dottedRing(ctx, x, y, r + 4, '#b49cff', 40, age * 0.01);
        // the field falling inward
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU + hash(i) * 0.3,
                rr = 80 * (1 - ((u + hash(i + 3)) % 1));
            ctx.fillStyle = i % 2 ? '#b49cff' : '#fff4dc';
            ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr), 2, 1);
        }
    }
    const out = from + 500;
    whiteFlash(d, out, 180, 0.8);
    ring(d, x, y, out, { colour: '#fff0a0', speed: 0.3, life: 1000, max: 300, squash: 1 });
    ring(d, x, y, out + 120, { colour: '#b49cff', speed: 0.24, life: 900, max: 260, squash: 1 });
    rays(d, x, y, out, {
        count: 22,
        reach: 2.4,
        colours: ['#fff0a0', '#ffffff', '#b49cff'],
        life: 1000,
    });
}

export function arbiterDeath(d) {
    const { ctx, x, y, age, snap } = d;
    const st = bossState(snap);
    const split = st.aux[1] > 0.5;
    const [sx, sy] = shake(d, 3, 0, 1800);
    // The body: whole, or the hollow shell of phase 3; it fades as the masks go.
    const bodyAlpha = (split ? 0.18 : 1) * (1 - clamp01((age - 1100) / 700));
    if (bodyAlpha > 0)
        sprite(ctx, bodyCanvas(st.aux[13], 0, st.aux[12]), x - OX + sx, y - OY + sy, {
            alpha: bodyAlpha,
            flash: d.reduced ? 0 : clamp01(age / 1400) * 0.6,
        });
    dim(d, 0.35 * clamp01(age / 1200) * (1 - clamp01((age - 2200) / 800)));
    const hx = x + ARBITER.head[0],
        hy = y + ARBITER.head[1];
    // The heads: the three masks on the one head, or each lone head where it floats.
    if (split) {
        for (const h of bossParts(snap).filter((p) => p.kind === PART.head)) {
            if (age < CRACK[h.slot]) {
                ctx.fillStyle = '#20103a';
                disc(ctx, h.x + sx, h.y + 1 + sy, 16);
                dottedRing(ctx, h.x + sx, h.y + sy, 26, FACE_RIM[h.slot], 56, age * 0.002);
            }
            mask(ctx, h.slot, h.x + sx, h.y + 1 + sy, age);
        }
    } else {
        if (age < CRACK[0]) {
            ctx.fillStyle = '#20103a';
            disc(ctx, hx + sx, hy + 1 + sy, 17);
        }
        [2, 1, 0].forEach((k, i) => mask(ctx, k, hx + (i - 1) * 26 + sx, hy + 1 + sy, age));
    }
    halo(ctx, hx, hy, age);
    // The singularity: the verdict's void if it was made, else the chest.
    const pull = bossHazards(snap).find((h) => h.kind === HAZARD.pull && h.e === 1);
    const [cx, cy] = pull ? [pull.x, pull.y] : [x + ARBITER.chest[0], y + ARBITER.chest[1]];
    collapse(d, cx, cy, 1800, pull ? 14 : 7);
}
