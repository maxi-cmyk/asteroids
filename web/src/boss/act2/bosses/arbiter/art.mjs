// The Arbiter's art (nextSteps.md C3.2.5), shared by the game's painter (./painter.mjs) and the
// approved storyboard (web/dev/arbiter-storyboard/): the rigged titan (a gold body drawn from
// shaded shapes, cached per pose), the three scary masks and the floating head, the lone phase 3
// heads, the weak point, the walking particles, the seal key and the bespoke shot sprites.
//
// The body is drawn from shaded shapes (capsules and ellipses lit from the upper left,
// posterised to five shades, ink outline, violet rim on the shadow side) into a pixel buffer.

import { pixelGlow } from '../../../../render/fx.mjs';
import { TAU, dotted, dottedRing, disc } from '../../../render/draw-kit.mjs';

export { TAU, dotted, dottedRing, disc };
// ---------------------------------------------------------------- helpers
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const ease = (u) => u * u * (3 - 2 * u);
export const lerp = (a, b, u) => a + (b - a) * u;
// 0..1 while t runs a..b
export const span = (t, a, b) => clamp01((t - a) / (b - a));
// 1 while a <= t < b
export const during = (t, a, b) => t >= a && t < b;
export const RGB = {
    gold: '255,200,90',
    wrath: '255,96,70',
    law: '120,200,255',
    mercy: '255,224,130',
    pink: '255,90,160',
    void: '180,156,255',
    ink: '150,120,255',
    white: '255,240,200',
};
export const glow = (ctx, x, y, r, rgb, a = 1) => pixelGlow(ctx, x, y, r, rgb, a);
export const rng = (seed) => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
};

export const tinted = new Map();
export function tint(canvas, colour) {
    let byColour = tinted.get(canvas);
    if (!byColour) tinted.set(canvas, (byColour = new Map()));
    let out = byColour.get(colour);
    if (!out) {
        out = document.createElement('canvas');
        out.width = canvas.width;
        out.height = canvas.height;
        const ctx = out.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = colour;
        ctx.fillRect(0, 0, out.width, out.height);
        byColour.set(colour, out);
    }
    return out;
}
// A sprite with an optional 1 px coloured rim and a white flash.
export function sprite(ctx, canvas, x, y, { rim = null, flash = 0, alpha = 1 } = {}) {
    x = Math.round(x);
    y = Math.round(y);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (rim) {
        const edge = tint(canvas, rim);
        for (const [dx, dy] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
        ])
            ctx.drawImage(edge, x + dx, y + dy);
    }
    ctx.drawImage(canvas, x, y);
    if (flash > 0) {
        ctx.globalAlpha = alpha * Math.min(1, flash);
        ctx.drawImage(tint(canvas, '#fff4e0'), x, y);
    }
    ctx.restore();
}

// ---------------------------------------------------------------- pixel art from functions
export const INK = '#1c0f08';
// A small sprite from `fn(x, y)` → colour or null, with a 1 px ink outline added round it.
export function pixelIcon(w, h, fn, ink = '#1a1028') {
    const canvas = document.createElement('canvas');
    canvas.width = w + 2;
    canvas.height = h + 2;
    const ctx = canvas.getContext('2d');
    const grid = [];
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const c = fn(x, y);
            grid[y * w + x] = c;
            if (c) {
                ctx.fillStyle = c;
                ctx.fillRect(x + 1, y + 1, 1, 1);
            }
        }
    const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !!grid[y * w + x];
    ctx.fillStyle = ink;
    for (let y = -1; y <= h; y++)
        for (let x = -1; x <= w; x++)
            if (
                !filled(x, y) &&
                (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
            )
                ctx.fillRect(x + 1, y + 1, 1, 1);
    return canvas;
}

// ---------------------------------------------------------------- the body rig
// Five shades per material, highlight to deep.
export const MATERIAL = [
    ['#fff3b8', '#f7cf5a', '#dd9f2c', '#a4651a', '#5e3410'], // 0 gold skin
    ['#ffe0a0', '#e0a050', '#b06a2a', '#7a3e18', '#401c08'], // 1 bronze (gavel head, belt)
    ['#c08a5a', '#9a6438', '#74461f', '#4e2c10', '#2c1606'], // 2 wood
];
export const RIM = '#8a5cff';
export const LIGHT = (() => {
    const v = [-0.55, -0.65, 0.52],
        n = Math.hypot(...v);
    return v.map((c) => c / n);
})();
export const BW = 190,
    BH = 222,
    OX = 104,
    OY = 132; // the pelvis in the buffer
export function shade(nx, ny) {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    return lit > 0.8 ? 0 : lit > 0.55 ? 1 : lit > 0.25 ? 2 : lit > -0.05 ? 3 : 4;
}
export class Raster {
    constructor() {
        this.buf = new Int8Array(BW * BH).fill(-1);
    }
    // Every shape marks its own edge one shade deeper: the lines between muscles.
    #put(x0, y0, x1, y1, inside, mat) {
        x0 = Math.max(0, Math.floor(x0 + OX) - 1);
        y0 = Math.max(0, Math.floor(y0 + OY) - 1);
        x1 = Math.min(BW - 1, Math.ceil(x1 + OX) + 1);
        y1 = Math.min(BH - 1, Math.ceil(y1 + OY) + 1);
        const hit = [];
        for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++) {
                const n = inside(x - OX + 0.5, y - OY + 0.5);
                if (n) hit.push([x, y, n]);
            }
        const mine = new Set(hit.map(([x, y]) => y * BW + x));
        for (const [x, y, n] of hit) {
            const edge =
                !mine.has(y * BW + x - 1) ||
                !mine.has(y * BW + x + 1) ||
                !mine.has((y - 1) * BW + x) ||
                !mine.has((y + 1) * BW + x);
            const s = edge ? Math.min(4, shade(n[0], n[1]) + 2) : shade(n[0], n[1]);
            this.buf[y * BW + x] = mat * 5 + s;
        }
    }
    capsule(ax, ay, bx, by, ra, rb, mat = 0) {
        const dx = bx - ax,
            dy = by - ay,
            len2 = dx * dx + dy * dy || 1;
        const r = Math.max(ra, rb);
        this.#put(
            Math.min(ax, bx) - r,
            Math.min(ay, by) - r,
            Math.max(ax, bx) + r,
            Math.max(ay, by) + r,
            (x, y) => {
                const t = clamp01(((x - ax) * dx + (y - ay) * dy) / len2);
                const cx = ax + dx * t,
                    cy = ay + dy * t,
                    rr = ra + (rb - ra) * t;
                const nx = (x - cx) / rr,
                    ny = (y - cy) / rr;
                return nx * nx + ny * ny <= 1 ? [nx, ny] : null;
            },
            mat,
        );
    }
    ellipse(cx, cy, rx, ry, mat = 0) {
        this.#put(
            cx - rx,
            cy - ry,
            cx + rx,
            cy + ry,
            (x, y) => {
                const nx = (x - cx) / rx,
                    ny = (y - cy) / ry;
                return nx * nx + ny * ny <= 1 ? [nx, ny] : null;
            },
            mat,
        );
    }
    canvas() {
        const canvas = document.createElement('canvas');
        canvas.width = BW;
        canvas.height = BH;
        const ctx = canvas.getContext('2d');
        const at = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BH ? -1 : this.buf[y * BW + x]);
        for (let y = 0; y < BH; y++)
            for (let x = 0; x < BW; x++) {
                const v = at(x, y);
                if (v < 0) {
                    if (
                        at(x - 1, y) >= 0 ||
                        at(x + 1, y) >= 0 ||
                        at(x, y - 1) >= 0 ||
                        at(x, y + 1) >= 0
                    ) {
                        ctx.fillStyle = INK;
                        ctx.fillRect(x, y, 1, 1);
                    }
                    continue;
                }
                const s = v % 5;
                // the coloured rim: shadow-side pixels on the right or bottom edge
                const rim = s >= 3 && (at(x + 1, y) < 0 || at(x, y + 1) < 0);
                ctx.fillStyle = rim ? RIM : MATERIAL[Math.floor(v / 5)][s];
                ctx.fillRect(x, y, 1, 1);
            }
        return canvas;
    }
}

// The skeleton for a pose: walk phase, stride (0 standing .. 1 striding), gavel (0 raised ..
// 1 struck down), and the scales arm's swing. Returns joint positions relative to the pelvis.
export function skeleton(phase, stride, gavel) {
    const legs = [0, 1].map((k) => {
        const ph = phase + k * Math.PI;
        const lift = Math.max(0, Math.sin(ph)) * stride,
            fwd = Math.cos(ph) * stride;
        const hip = [k ? 12 : -12, 4];
        const ankle = [hip[0] * 1.15 + fwd * 5, 74 - lift * 19];
        const knee = [(hip[0] + ankle[0]) / 2 - 3 - lift * 7, 39 - lift * 14];
        return { hip, knee, ankle, lift, foot: [ankle[0] - 5, ankle[1] + 4] };
    });
    const swing = Math.sin(phase) * stride * 5;
    const scales = {
        shoulder: [-31, -51],
        elbow: [-46, -30 + swing * 0.4],
        wrist: [-53, -8 + swing],
    };
    const g = ease(gavel);
    const hammer = {
        shoulder: [30, -52],
        elbow: [lerp(47, 30, g), lerp(-70, -34, g)],
        wrist: [lerp(43, 8, g), lerp(-91, -30, g)],
        dir: [lerp(0.35, -1, g), lerp(-1, 0.45, g)],
    };
    const n = Math.hypot(...hammer.dir);
    hammer.dir = hammer.dir.map((c) => c / n);
    return { legs, scales, hammer };
}
export const POSES = new Map();
export function bodyCanvas(phase, stride, gavel) {
    const qp = Math.round((((phase % TAU) + TAU) % TAU) / (TAU / 24)) % 24,
        qs = Math.round(stride * 4) / 4,
        qg = Math.round(gavel * 8) / 8;
    const key = `${qp}|${qs}|${qg}`;
    let canvas = POSES.get(key);
    if (canvas) return canvas;
    const { legs, scales, hammer } = skeleton((qp / 24) * TAU, qs, qg);
    const r = new Raster();
    // the gavel arm (far side) and its gavel
    const [sx, sy] = hammer.shoulder,
        [ex, ey] = hammer.elbow,
        [wx, wy] = hammer.wrist,
        [dx, dy] = hammer.dir;
    r.capsule(sx, sy, ex, ey, 8.5, 7);
    r.ellipse(lerp(sx, ex, 0.5) - 1, lerp(sy, ey, 0.5), 5.5, 6.5);
    r.capsule(ex, ey, wx, wy, 7.5, 5.5);
    const hx = wx + dx * 22,
        hy = wy + dy * 22;
    r.capsule(wx - dx * 4, wy - dy * 4, hx, hy, 1.8, 1.8, 2);
    r.capsule(hx - dy * 10, hy + dx * 10, hx + dy * 10, hy - dx * 10, 5.5, 5.5, 1);
    r.ellipse(wx, wy, 5.5, 5.5);
    // legs, far one first
    for (const leg of [legs[1], legs[0]]) {
        const [hx2, hy2] = leg.hip,
            [kx, ky] = leg.knee,
            [ax, ay] = leg.ankle;
        r.capsule(hx2, hy2, kx, ky, 12, 9);
        r.ellipse(lerp(hx2, kx, 0.45) - 2, lerp(hy2, ky, 0.45), 7, 10);
        r.capsule(kx, ky, ax, ay, 8.5, 5.5);
        r.ellipse(lerp(kx, ax, 0.3) + 1, lerp(ky, ay, 0.3), 5.5, 7.5);
        r.ellipse(leg.foot[0], leg.foot[1], 9, 4.5);
    }
    // the torso
    r.ellipse(0, -2, 18, 9);
    r.capsule(0, -8, 0, -30, 14, 15);
    for (const s of [-1, 1]) r.capsule(s * 20, -50, s * 13, -16, 8, 5);
    r.ellipse(0, -44, 24, 15);
    r.ellipse(0, -56, 19, 4);
    for (const s of [-1, 1]) r.ellipse(s * 11, -46, 12, 8);
    for (const y of [-29, -20]) for (const s of [-1, 1]) r.ellipse(s * 5.5, y, 4.5, 3.8);
    r.capsule(-17, 1, 17, 1, 3, 3, 1); // the belt
    for (const s of [-1, 1]) r.ellipse(s * 31, -53, 9, 8.5);
    // the scales arm (near side)
    const [ax1, ay1] = scales.shoulder,
        [ex1, ey1] = scales.elbow,
        [wx1, wy1] = scales.wrist;
    r.capsule(ax1, ay1, ex1, ey1, 8.5, 7);
    r.ellipse(lerp(ax1, ex1, 0.5) + 1, lerp(ay1, ey1, 0.5), 6, 6.5);
    r.capsule(ex1, ey1, wx1, wy1, 7.5, 5.5);
    r.ellipse(wx1, wy1 + 2, 5.5, 5.5);
    canvas = r.canvas();
    POSES.set(key, canvas);
    return canvas;
}

// ---------------------------------------------------------------- the masks and the head
export const MASK_W = 30,
    MASK_H = 38,
    MS = MASK_W / 22; // the art was laid out at 22 px wide
// A mask in its own frame: u -1..1 across, v -1..1 from brow-top to chin (`top` rows are
// left free above for horns), with a narrower jaw.
export function maskArt({ top = 0, skin, features, extra = () => null }) {
    return pixelIcon(MASK_W, MASK_H, (x, y) => {
        const u = (x + 0.5 - MASK_W / 2) / (MASK_W / 2),
            v = ((y + 0.5 - top) / (MASK_H - top)) * 2 - 1,
            ax = Math.abs(u);
        const inside = u * u * (v > 0.3 ? 1 + (v - 0.3) * 0.9 : 1) + v * v <= 1;
        if (!inside) return extra(x, y, u, v, ax);
        const f = features(u, v, ax, x, y);
        if (f) return f;
        // a rounded face lit from the upper left, posterised to four tones
        const nz = Math.sqrt(Math.max(0, 1 - u * u * 0.8 - v * v * 0.6));
        const l = -u * 0.45 - v * 0.35 + nz * 0.8;
        // cheekbones and brow ridge catch the light
        const ridge =
            (Math.abs(v + 0.42) < 0.07 && ax < 0.7) ||
            (Math.abs(v - 0.12 - ax * 0.15) < 0.06 && ax > 0.35 && ax < 0.72);
        const s = l + (ridge ? 0.25 : 0);
        return s > 0.75 ? skin[0] : s > 0.45 ? skin[1] : s > 0.12 ? skin[2] : skin[3];
    });
}
export const inEll = (u, v, cu, cv, ru, rv) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 <= 1;
// The masks are drawn on first use (no canvases are made at import).
let maskSet = null;
const masks = () =>
    (maskSet ??= {
        faces: [
            // Wrath: horned, furious brows, hollow sockets with burning pupils, a fanged roar, a crack
            maskArt({
                top: 7,
                skin: ['#ff8a5a', '#e0503a', '#a8301e', '#6a160e'],
                extra: (x, y) => {
                    // horns sweeping up and out from the brow
                    const yy = y / MS;
                    if (yy > 12) return null;
                    for (const s of [-1, 1]) {
                        const cx =
                            MASK_W / 2 -
                            0.5 +
                            s * MS * (5 + (11 - yy) * 0.5 + (yy < 4 ? (4 - yy) * 0.7 : 0));
                        const half = MS * (yy < 2 ? 0.5 : yy < 5 ? 1 : yy < 9 ? 1.5 : 2);
                        if (Math.abs(x - cx) <= half)
                            return yy < 3 ? '#fff0d0' : yy < 6 ? '#d8c8a0' : '#8a7050';
                    }
                    return null;
                },
                features: (u, v, ax, x, y) => {
                    // brows: low at the nose, high at the temples
                    const brow = -0.28 - (ax - 0.08) * 0.42;
                    if (ax > 0.06 && ax < 0.78 && v > brow - 0.1 && v < brow + 0.03)
                        return '#3a0c08';
                    // sockets cut under the brow
                    if (inEll(ax, v, 0.36, -0.08, 0.26, 0.16) && v > brow + 0.03) {
                        if (inEll(ax, v, 0.36, -0.06, 0.09, 0.08)) return '#fff4a0';
                        if (inEll(ax, v, 0.36, -0.06, 0.16, 0.12)) return '#ff9a20';
                        return '#1a0404';
                    }
                    // snarl lines beside the nose
                    if (Math.abs(ax - (0.18 + (v - 0.1) * 0.5)) < 0.05 && v > 0.1 && v < 0.36)
                        return '#5a1008';
                    if (ax < 0.12 && v > 0.18 && v < 0.27 && ax > 0.03) return '#1a0404'; // nostrils
                    // the open roar: dark throat, long canines and jagged teeth top and bottom
                    const mTop = 0.34,
                        mBot = 0.8 - ax * 0.35;
                    if (ax < 0.55 && v > mTop && v < mBot) {
                        const canine = Math.abs(ax - 0.3) < 0.06;
                        const small = x % 2 === 0 && ax < 0.5;
                        if (canine && v < mTop + 0.26) return '#fff8e0';
                        if (canine && v > mBot - 0.2) return '#e8dcc0';
                        if (small && v < mTop + 0.1) return '#fff0d0';
                        if (small && v > mBot - 0.09) return '#d8c8a0';
                        if (v < mTop + 0.05 || v > mBot - 0.04) return '#7a0c0c';
                        return v > 0.6 ? '#1a0202' : '#3a0404';
                    }
                    // a crack from the brow down the left cheek
                    const cu = -0.55 + Math.sin(v * 9) * 0.08 + v * 0.2;
                    if (
                        Math.abs(u - cu) < 0.05 &&
                        v > -0.7 &&
                        v < 0.35 &&
                        !(ax > 0.1 && ax < 0.62 && v > -0.3 && v < 0.1)
                    )
                        return '#2a0404';
                    return null;
                },
            }),
            // Law: cold porcelain split down the middle, empty sockets with pinpoint eyes, black tears,
            // the mouth stitched shut
            maskArt({
                top: 1,
                skin: ['#f4faff', '#c8e0ff', '#8aaad8', '#4a6498'],
                features: (u, v, ax, x) => {
                    if (Math.abs(u) < 0.05 && v > -0.95 && v < 0.98 && !(v > 0.38 && v < 0.58))
                        return '#4a6498';
                    // flat severe brow
                    if (ax > 0.12 && ax < 0.7 && Math.abs(v + 0.3) < 0.04) return '#2a3a60';
                    if (inEll(ax, v, 0.37, -0.06, 0.25, 0.19)) {
                        if (inEll(ax, v, 0.38, -0.06, 0.06, 0.06)) return '#a0ffff';
                        if (inEll(ax, v, 0.38, -0.06, 0.11, 0.09)) return '#20a8d0';
                        return '#080c1a';
                    }
                    // black tears running from the sockets
                    if (
                        Math.abs(ax - 0.42 - Math.sin(v * 14) * 0.03) < 0.05 &&
                        v > 0.05 &&
                        v < 0.62
                    )
                        return '#101830';
                    // the stitched mouth: a seam with crossing stitches
                    if (Math.abs(v - 0.52) < 0.045 && ax < 0.46) return '#0c1222';
                    if (ax < 0.42 && Math.abs(v - 0.52) < 0.13 && x % 3 === 1) return '#1a2440';
                    return null;
                },
            }),
            // Mercy: a gold face with the eyes squeezed into crescents, tears of black, and a smile
            // stretched far too wide, full of small teeth
            maskArt({
                top: 1,
                skin: ['#ffe8a0', '#f0c050', '#b88828', '#704a10'],
                features: (u, v, ax, x) => {
                    // crescent eyes, curving up
                    const ec = -0.1 + (ax - 0.37) ** 2 * 3;
                    if (ax > 0.14 && ax < 0.6 && Math.abs(v - ec) < 0.075) return '#2a1404';
                    if (ax > 0.2 && ax < 0.52 && v > ec + 0.05 && v < ec + 0.12) return '#704a10';
                    // long tears
                    if (Math.abs(ax - 0.36) < 0.05 && v > 0.04 && v < 0.3) return '#3a1c08';
                    // the too-wide smile, up into the cheeks
                    const top = 0.34 + 0.0 * ax - (ax > 0.4 ? (ax - 0.4) * 0.9 : 0),
                        bot = 0.48 + (0.58 - ax) * 0.42;
                    if (ax < 0.72 && v > top && v < bot) {
                        const edge = v < top + 0.06 || v > bot - 0.06;
                        if (edge && x % 2 === 0) return '#fff8e0';
                        return '#1a0a02';
                    }
                    return null;
                },
            }),
        ],
        back: maskArt({
            top: 1,
            skin: ['#8a6a40', '#6a5030', '#4a3418', '#2a1c0c'],
            features: (u, v, ax) =>
                ax < 0.06 || Math.abs(v + 0.2 - u * u * 0.3) < 0.03 ? '#1c1208' : null,
        }),
    });

// A solid silhouette of each mask in its rim colour, drawn under the mask one pixel out.
export const RIMS = new Map();
export function rimOf(art, colour) {
    let c = RIMS.get(art)?.get(colour);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = art.width;
    c.height = art.height;
    const g = c.getContext('2d');
    g.drawImage(art, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = colour;
    g.fillRect(0, 0, c.width, c.height);
    if (!RIMS.has(art)) RIMS.set(art, new Map());
    RIMS.get(art).set(colour, c);
    return c;
}
export const FACE = ['wrath', 'law', 'mercy'];
export const MASK_ART = {
    // for the dev page's close-up
    get faces() {
        return masks().faces;
    },
    get back() {
        return masks().back;
    },
};
export const FACE_RIM = ['#ff6046', '#78c8ff', '#ffe082'];

// Smooth, unpredictable turning: a spring toward a target that changes at random moments to a
// glance, a face turned to you, or a full spin or two.
export class Spin {
    constructor(seed) {
        this.rand = rng(seed);
        this.theta = this.rand() * TAU;
        this.omega = 0;
        this.target = this.theta;
        this.next = 0;
        this.forced = null;
    }
    faceAngle(k) {
        const base = (-k * TAU) / 3;
        return base + TAU * Math.round((this.theta - base) / TAU);
    }
    update(now, dt, forced = null) {
        if (forced !== null) {
            if (this.forced !== forced) this.target = this.faceAngle(forced);
            this.next = now + 600;
        } else if (now >= this.next) {
            const r = this.rand();
            if (r < 0.3)
                this.target = this.theta + (this.rand() < 0.5 ? -1 : 1) * TAU * (1 + this.rand());
            else if (r < 0.7) this.target = this.faceAngle(Math.floor(this.rand() * 3));
            else this.target = this.theta + (this.rand() - 0.5) * 1.6;
            this.next = now + 700 + this.rand() * 2300;
        }
        this.forced = forced;
        const k = 16,
            c = 2 * Math.sqrt(k) * 0.82;
        const s = Math.min(0.05, dt / 1000);
        this.omega += (k * (this.target - this.theta) - c * this.omega) * s;
        this.theta += this.omega * s;
    }
    // The face nearest the front (0 Wrath, 1 Law, 2 Mercy).
    get front() {
        let best = 0,
            bestC = -2;
        for (let k = 0; k < 3; k++) {
            const c = Math.cos(this.theta + (k * TAU) / 3);
            if (c > bestC) [best, bestC] = [k, c];
        }
        return best;
    }
}
// A mask squashed to its yaw: front art when it faces you, its back when turned away.
export function drawMask(ctx, k, x, y, c, { rim = null, alpha = 1 } = {}) {
    const art = c > 0 ? masks().faces[k] : masks().back;
    const w = Math.max(2, Math.round(art.width * Math.abs(c)));
    const left = Math.round(x - w / 2),
        top = Math.round(y - art.height / 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (rim && c > 0.6) {
        // an outline that follows the mask's own shape, plus a soft glow
        const sil = rimOf(art, rim);
        for (const [dx, dy] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
        ])
            ctx.drawImage(sil, left + dx, top + dy, w, art.height);
    }
    ctx.drawImage(art, left, top, w, art.height);
    ctx.restore();
}
export const HALO_R = 30;
export const SEATS = 10;
// The floating three-faced head: halo, dark core, masks on a turning carousel, crown.
export function drawHead(ctx, hx, hy, spin, { alpha = 1, haloSpin = 0, now = 0 } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    dottedRing(ctx, hx, hy, HALO_R, '#c89a40', 64, haloSpin);
    dottedRing(ctx, hx, hy, HALO_R - 2, '#6a4a20', 48, -haloSpin);
    ctx.fillStyle = '#ffd36a';
    for (let i = 0; i < SEATS; i++) {
        const a = -Math.PI / 2 + (i / SEATS) * TAU + haloSpin;
        ctx.fillRect(
            Math.round(hx + Math.cos(a) * HALO_R) - 1,
            Math.round(hy + Math.sin(a) * HALO_R) - 1,
            3,
            3,
        );
    }
    const masks = [0, 1, 2]
        .map((k) => {
            const a = spin.theta + (k * TAU) / 3;
            return { k, c: Math.cos(a), x: hx + Math.sin(a) * 14 };
        })
        .sort((p, q) => p.c - q.c);
    for (const m of masks) if (m.c <= 0) drawMask(ctx, m.k, m.x, hy + 1, m.c);
    // the core: a dark orb with a violet glint
    ctx.fillStyle = INK;
    disc(ctx, hx, hy + 1, 18);
    ctx.fillStyle = '#20103a';
    disc(ctx, hx, hy + 1, 17);
    ctx.fillStyle = '#4a2a80';
    ctx.fillRect(Math.round(hx) - 10, Math.round(hy) - 11, 4, 2);
    for (const m of masks)
        if (m.c > 0)
            drawMask(ctx, m.k, m.x, hy + 1, m.c, {
                rim: m.k === spin.front ? FACE_RIM[m.k] : null,
            });
    // the crown turns with the head
    ctx.fillStyle = '#c8901c';
    ctx.fillRect(Math.round(hx) - 15, Math.round(hy) - 21, 31, 3);
    for (let j = 0; j < 7; j++) {
        const a = spin.theta + (j * TAU) / 7,
            c = Math.cos(a);
        if (c <= 0) continue;
        const x = Math.round(hx + Math.sin(a) * 15),
            h = Math.round(4 + c * 4);
        ctx.fillStyle = c > 0.7 ? '#ffe08a' : '#e0a83a';
        ctx.fillRect(x - 1, Math.round(hy) - 21 - h, 2, h);
        if (c > 0.9) {
            ctx.fillStyle = '#ff5a5a';
            ctx.fillRect(x - 1, Math.round(hy) - 23 - h, 2, 2);
        }
    }
    // motes in the gap where a neck would be
    ctx.fillStyle = '#ffe08a';
    for (let i = 0; i < 3; i++) {
        const u = (((now / 900 + i / 3) % 1) + 1) % 1;
        ctx.globalAlpha = alpha * (1 - u);
        ctx.fillRect(
            Math.round(hx + Math.sin(now / 300 + i * 2) * 4),
            Math.round(hy + 30 - u * 8),
            1,
            1,
        );
    }
    ctx.restore();
    return masks.reduce((out, m) => ((out[FACE[m.k]] = [m.x, hy + 1]), out), {});
}

// ---------------------------------------------------------------- particles
export class Particles {
    constructor() {
        this.list = [];
    }
    add(p) {
        if (this.list.length < 260) this.list.push({ life: p.max, ...p });
    }
    step(dt) {
        for (const p of this.list) {
            p.x += (p.vx || 0) * dt;
            p.y += (p.vy || 0) * dt;
            p.life -= dt;
        }
        this.list = this.list.filter((p) => p.life > 0);
    }
    draw(ctx, layer) {
        for (const p of this.list) {
            if ((p.layer || 'front') !== layer) continue;
            const u = p.life / p.max;
            ctx.globalAlpha = Math.min(1, u * 1.5);
            if (p.kind === 'plate') {
                // a step of light: a glowing glyph plate where a foot landed
                glow(ctx, p.x, p.y, 12, RGB.gold, u * 0.7);
                ctx.fillStyle = '#ffd36a';
                ctx.fillRect(Math.round(p.x) - 10, Math.round(p.y), 21, 1);
                ctx.fillStyle = '#fff0b0';
                for (let i = -8; i <= 8; i += 4)
                    ctx.fillRect(Math.round(p.x) + i, Math.round(p.y) - 1, 1, 1);
                const ring = (1 - u) * 18;
                ctx.fillStyle = '#c89a40';
                ctx.fillRect(Math.round(p.x - 10 - ring), Math.round(p.y) + 1, 3, 1);
                ctx.fillRect(Math.round(p.x + 8 + ring), Math.round(p.y) + 1, 3, 1);
            } else if (p.kind === 'streak') {
                ctx.fillStyle = p.colour;
                ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.len), 1);
            } else {
                ctx.fillStyle = u > 0.66 ? p.colour : u > 0.33 ? '#e0a040' : '#8a4a20';
                ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size || 1, p.size || 1);
            }
        }
        ctx.globalAlpha = 1;
    }
}

// Each tile's titan: position history, walk phase, stride, head spin and particles.
export class Titan {
    constructor(seed) {
        this.rand = rng(seed * 7919 + 13);
        this.spin = new Spin(seed);
        this.fx = new Particles();
        this.phase = 0;
        this.stride = 0;
        this.prev = null;
        this.lastLift = [0, 0];
        this.vx = 0;
        this.vy = 0;
    }
    update(fig, now) {
        const prev = this.prev;
        this.prev = { x: fig.x, y: fig.y, now };
        if (!prev || now - prev.now > 200 || now < prev.now) {
            this.fx.list = [];
            return 16;
        }
        const dt = Math.max(1, now - prev.now);
        let vx = (fig.x - prev.x) / dt,
            vy = (fig.y - prev.y) / dt;
        if (Math.hypot(fig.x - prev.x, fig.y - prev.y) > 40) vx = vy = 0; // a loop restart
        this.vx = lerp(this.vx, vx, 0.3);
        this.vy = lerp(this.vy, vy, 0.3);
        const speed = Math.hypot(this.vx, this.vy);
        this.stride = lerp(this.stride, clamp01(speed * 30), Math.min(1, dt / 160));
        this.phase += speed * 0.3 * dt + (this.stride > 0.05 ? 0 : 0);
        this.fx.step(dt);
        return dt;
    }
    emit(fig, sk, dt) {
        const { fx, rand } = this;
        const speed = Math.hypot(this.vx, this.vy);
        // footfalls: a step of light and a puff of dust
        sk.legs.forEach((leg, k) => {
            const was = this.lastLift[k];
            this.lastLift[k] = leg.lift;
            if (this.stride > 0.25 && was > 0.08 && leg.lift <= 0.08) {
                const x = fig.x + leg.foot[0],
                    y = fig.y + leg.foot[1] + 5;
                fx.add({ kind: 'plate', x, y, max: 700, layer: 'back' });
                for (let i = 0; i < 7; i++)
                    fx.add({
                        x,
                        y,
                        vx: (rand() - 0.5) * 0.12,
                        vy: -rand() * 0.05,
                        max: 300 + rand() * 300,
                        colour: '#fff0b0',
                    });
            }
        });
        // motes shed opposite to the motion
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
                x: fig.x + ox + (rand() - 0.5) * 10,
                y: fig.y + oy + (rand() - 0.5) * 10,
                vx: -this.vx * 0.5 + (rand() - 0.5) * 0.02,
                vy: -this.vy * 0.5 + (rand() - 0.5) * 0.02,
                max: 400 + rand() * 300,
                colour: '#ffd36a',
                layer: 'back',
            });
        }
        // rising: jets from the soles
        if (this.vy < -0.03)
            for (const leg of sk.legs)
                for (let i = 0; i < 3; i++)
                    fx.add({
                        x: fig.x + leg.foot[0] + (rand() - 0.5) * 8,
                        y: fig.y + leg.foot[1] + 4,
                        vx: (rand() - 0.5) * 0.03,
                        vy: 0.12 + rand() * 0.1,
                        max: 260 + rand() * 200,
                        colour: '#fff4e0',
                        size: rand() < 0.3 ? 2 : 1,
                    });
        // a fast sideways move: speed lines behind
        if (Math.abs(this.vx) > 0.02)
            for (let i = 0; i < 2; i++)
                fx.add({
                    kind: 'streak',
                    x: fig.x + (this.vx < 0 ? 30 : -50) + rand() * 20,
                    y: fig.y - 100 + rand() * 170,
                    vx: -this.vx * 0.6,
                    max: 250,
                    len: 6 + rand() * 8,
                    colour: '#c89a40',
                    layer: 'back',
                });
    }
}
export const TITANS = new WeakMap();
export const titanFor = (ctx) => {
    let t = TITANS.get(ctx);
    if (!t) TITANS.set(ctx, (t = new Titan(TITANS_SEEN++)));
    return t;
};
export let TITANS_SEEN = 1;

// A single mask floating on its own (phase 3), turning and spinning like the head.
export const LONE = new WeakMap();
export function floatingHead(ctx, k, x, y, now, { rim = null, alpha = 1, face = true } = {}) {
    let state = LONE.get(ctx);
    if (!state) LONE.set(ctx, (state = { spins: [11, 23, 37].map((s) => new Spin(s)), last: now }));
    const dt = now - state.last;
    state.last = now;
    const spin = state.spins[k];
    // a lone head keeps its own face toward you between spins
    spin.update(now, dt > 0 && dt < 200 ? dt : 16, null);
    // a lone head has one face: every third of a turn brings it back to you
    const third = TAU / 3,
        phi = ((((spin.theta % third) + third * 1.5) % third) - third / 2) * 1.5;
    const c = Math.cos(phi);
    ctx.save();
    ctx.globalAlpha = alpha;
    dottedRing(ctx, x, y, 26, FACE_RIM[k], 56, now * 0.001 * (k + 1));
    ctx.fillStyle = INK;
    disc(ctx, x, y + 1, 17);
    ctx.fillStyle = '#20103a';
    disc(ctx, x, y + 1, 16);
    drawMask(ctx, k, x, y + 1, face ? c : -1, { rim: rim && c > 0.6 ? rim : null });
    ctx.fillStyle = '#e0a83a';
    for (let j = -1; j <= 1; j++)
        ctx.fillRect(Math.round(x + j * 7 * Math.abs(c)) - 1, Math.round(y) - 24, 2, 5);
    ctx.restore();
    return c;
}
// The weak point: the chest singularity surfaced at a point. `twitch` 0..1 is the 600 ms
// warning, `open` 0..1 the open time with its countdown ring.
export function singularity(ctx, x, y, { twitch = 0, open = 0, left = 1 }, time) {
    if (twitch > 0 && open <= 0) {
        const j = Math.sin(time / 30) * 1.5;
        ctx.fillStyle = '#b49cff';
        ctx.fillRect(Math.round(x - 3 + j), Math.round(y - 3), 6, 6);
        return;
    }
    if (open <= 0) return;
    glow(ctx, x, y, 14, RGB.pink, 0.8);
    ctx.fillStyle = '#1a0830';
    disc(ctx, x, y, 5);
    ctx.fillStyle = '#ff8cc0';
    disc(ctx, x, y, 2);
    // Countdown: the ring empties as the open time runs out.
    ctx.fillStyle = '#ff5aa0';
    const dots = 32,
        lit = Math.ceil(dots * left);
    for (let i = 0; i < lit; i++) {
        const a = -Math.PI / 2 + (i / dots) * TAU;
        ctx.fillRect(Math.round(x + Math.cos(a) * 10), Math.round(y + Math.sin(a) * 10), 1, 1);
    }
}

export const SHOT = {
    fireball(ctx, x, y) {
        glow(ctx, x, y, 8, RGB.wrath, 0.8);
        ctx.fillStyle = '#ffd27a';
        disc(ctx, x, y, 3);
    },
    ember(ctx, x, y) {
        ctx.fillStyle = '#ff9a50';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
    },
    needle(ctx, x, y, a) {
        ctx.strokeStyle = '#bfe8ff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(x), Math.round(y));
        ctx.lineTo(Math.round(x - Math.cos(a) * 6), Math.round(y - Math.sin(a) * 6));
        ctx.stroke();
    },
    pellet(ctx, x, y) {
        ctx.fillStyle = '#ffe9a0';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    },
    spark(ctx, x, y) {
        ctx.fillStyle = '#fff4e0';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    },
    ink(ctx, x, y) {
        ctx.fillStyle = '#9a7cff';
        disc(ctx, x, y, 2);
    },
    coin(ctx, x, y, t) {
        const w = Math.max(1, Math.round(Math.abs(Math.cos(t / 90)) * 3));
        ctx.fillStyle = '#ffcc4a';
        ctx.fillRect(Math.round(x) - w, Math.round(y) - 3, w * 2, 6);
        ctx.fillStyle = '#fff0b0';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 1, 2);
    },
    letter(ctx, x, y, k) {
        ctx.font = '10px "Jersey 10", monospace';
        ctx.fillStyle = '#ffe9a0';
        ctx.fillText('LEXVRI'[k % 6], Math.round(x) - 2, Math.round(y) + 3);
    },
};
// A shot travelling from (x0, y0) along `a` at `v` px per ms, `age` ms after it left.
export const along = (x0, y0, a, v, age) => [
    x0 + Math.cos(a) * v * age,
    y0 + Math.sin(a) * v * age,
];
// A ring of `n` shots with one gap toward `gapA`, radius `r`.
export function ringShots(ctx, x, y, r, n, gapA, draw = SHOT.pellet) {
    for (let i = 0; i < n; i++) {
        const a = gapA + ((i + 0.5) / (n + 1)) * TAU + TAU / (n + 1) / 2;
        draw(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, a);
    }
}
// The pulsing seal key every juror carries: three hits or the laser break it.
export function sealKey(ctx, x, y, t, hits = 0) {
    const p = 0.5 + 0.5 * Math.sin(t / 160);
    glow(ctx, x, y, 7, RGB.gold, 0.3 + 0.4 * p);
    ctx.fillStyle = '#c0452c';
    disc(ctx, x, y, 3);
    ctx.fillStyle = '#ffd08a';
    for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(x) - 4 + i * 3, Math.round(y) + 5, 2, 2);
    if (hits) {
        ctx.fillStyle = '#2a0c10';
        for (let i = 0; i < hits; i++)
            ctx.fillRect(Math.round(x) - 4 + i * 3, Math.round(y) + 5, 2, 2);
    }
}
