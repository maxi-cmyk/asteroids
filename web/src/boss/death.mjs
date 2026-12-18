// A death sequence of its own for every boss and mini-boss. Each one plays from a
// frozen copy of the last frame the boss was alive (`snap`), so it can reuse the
// live sprites, layers and sub-targets. All of it is presentation: a pure function
// of the snapshot and the age in visual milliseconds, so pausing freezes it.
//
//   Sentinel      plates blast off, the bare eye overloads
//   Ringwarden    blades shear away one by one, the core implodes, then shatters
//   Cinderforge   doors blow off, arms fall away, the kiln splits on a column of fire, embers rain
//   Bastion       chain explosions walk nose to stern, the engines blow off, the hull breaks in two
//   Tidecaller    the bell deflates and dissolves into bubbles
//   Zodiarch      bursts into stars segment by segment from the tail, then the pearl goes nova
//   Picket        splits top and bottom      Shardling   blades spin off, core pops
//   Cinderling    cracks and vents fire      Gunnery     bursts along the hull, snaps in two
//   Moonjelly     dissolves in bubbles       Ninefold    sheds its tails, then dissolves
import { KINDS, bossState } from './scene.mjs';
import { SCRIPTS as frontier } from './death/act1/frontier.mjs';
import { SCRIPTS as violet } from './death/act1/violet.mjs';
import { SCRIPTS as ember } from './death/act1/ember.mjs';
import { SCRIPTS as ruins } from './death/act1/ruins.mjs';
import { SCRIPTS as lunar } from './death/act1/lunar.mjs';
import { SCRIPTS as rift } from './death/act1/rift.mjs';
import { ACT2_DEATH_MS, ACT2_DEATH_SCRIPTS } from './act2/death.mjs';

export const DEATH_MS = [
    2400,
    2400,
    2800,
    3000,
    2600,
    3000,
    1500,
    1500,
    1700,
    1700,
    1500,
    2200,
    ...ACT2_DEATH_MS,
];
export const deathMs = (kind) => DEATH_MS[kind] ?? 2000;

// One script per kind, indexed by BossKind (Act 1 0-11, Act 2 12-23).
const SCRIPTS = {
    ...frontier,
    ...violet,
    ...ember,
    ...ruins,
    ...lunar,
    ...rift,
    ...ACT2_DEATH_SCRIPTS,
};

// Pillar 3: Unique per-boss finale signature (shape, size, colour) layered over each boss's
// custom script so every boss and mini-boss has a distinct death silhouette and palette.
const FINALE_STYLES = [
    { shape: 'hex', size: 1.0, primary: '#38e0ff', accent: '#ffd36b' }, // 0 Sentinel
    { shape: 'rings', size: 1.1, primary: '#b27cff', accent: '#70d9ed' }, // 1 Ringwarden
    { shape: 'pillar', size: 1.15, primary: '#ff6a2b', accent: '#ffe07a' }, // 2 Cinderforge
    { shape: 'split', size: 1.25, primary: '#9ec4ff', accent: '#ffb74d' }, // 3 Bastion
    { shape: 'bubbles', size: 1.05, primary: '#5ef2d6', accent: '#e8ffff' }, // 4 Tidecaller
    { shape: 'star', size: 1.3, primary: '#ffd86b', accent: '#ff6bc4' }, // 5 Zodiarch
    { shape: 'hex', size: 0.55, primary: '#38e0ff', accent: '#ffd36b' }, // 6 Picket
    { shape: 'rings', size: 0.58, primary: '#b27cff', accent: '#70d9ed' }, // 7 Shardling
    { shape: 'pillar', size: 0.6, primary: '#ff6a2b', accent: '#ffe07a' }, // 8 Cinderling
    { shape: 'split', size: 0.62, primary: '#9ec4ff', accent: '#ffb74d' }, // 9 Gunnery
    { shape: 'bubbles', size: 0.55, primary: '#5ef2d6', accent: '#e8ffff' }, // 10 Moonjelly
    { shape: 'star', size: 0.68, primary: '#ffd86b', accent: '#ff6bc4' }, // 11 Ninefold
    { shape: 'eclipse', size: 1.15, primary: '#ffcb5c', accent: '#7c5cff' }, // 12 Syzygy
    { shape: 'cross', size: 1.1, primary: '#ff4fa8', accent: '#38e0ff' }, // 13 Puppeteer
    { shape: 'diamond', size: 1.15, primary: '#ffb347', accent: '#ff4b6e' }, // 14 Reckoner
    { shape: 'hex', size: 1.25, primary: '#8fd3ff', accent: '#ff7a3c' }, // 15 Ironclad
    { shape: 'rift', size: 1.2, primary: '#9a4dff', accent: '#ff5cd6' }, // 16 Umbra
    { shape: 'star', size: 1.4, primary: '#fff6d6', accent: '#38e0ff' }, // 17 Arbiter
    { shape: 'eclipse', size: 0.6, primary: '#ffcb5c', accent: '#7c5cff' }, // 18 mini
    { shape: 'cross', size: 0.58, primary: '#ff4fa8', accent: '#38e0ff' }, // 19 mini
    { shape: 'diamond', size: 0.6, primary: '#ffb347', accent: '#ff4b6e' }, // 20 mini
    { shape: 'hex', size: 0.65, primary: '#8fd3ff', accent: '#ff7a3c' }, // 21 mini
    { shape: 'rift', size: 0.62, primary: '#9a4dff', accent: '#ff5cd6' }, // 22 mini
    { shape: 'star', size: 0.72, primary: '#fff6d6', accent: '#38e0ff' }, // 23 mini
];

function drawPolygonRing(ctx, cx, cy, r, sides, rot, colour) {
    ctx.fillStyle = colour;
    const stepsPerEdge = Math.max(4, Math.round(r * 0.45));
    for (let i = 0; i < sides; i++) {
        const a0 = rot + (i / sides) * Math.PI * 2;
        const a1 = rot + ((i + 1) / sides) * Math.PI * 2;
        const x0 = cx + Math.cos(a0) * r,
            y0 = cy + Math.sin(a0) * r;
        const x1 = cx + Math.cos(a1) * r,
            y1 = cy + Math.sin(a1) * r;
        for (let s = 0; s < stepsPerEdge; s++) {
            const u = s / stepsPerEdge;
            ctx.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u), 2, 2);
        }
    }
}

function drawBossSignature(d) {
    const { ctx, kind, x, y, age, reduced } = d;
    const total = deathMs(kind);
    const t = Math.max(0, Math.min(1, age / total));
    const st = FINALE_STYLES[kind] || FINALE_STYLES[0];
    const R = 52 * st.size;
    // Stage 1 (0.45..0.64): Shaped implosion collapse
    if (!reduced && t >= 0.44 && t < 0.64) {
        const it = (t - 0.44) / 0.2;
        const ir = R * (1 - it) + 4;
        ctx.globalAlpha = 0.85;
        const sides = st.shape === 'diamond' ? 4 : st.shape === 'hex' ? 6 : 10;
        drawPolygonRing(ctx, x, y, ir, sides, it * 1.4, st.primary);
        ctx.globalAlpha = 1;
    }
    // Stage 2 (0.62..0.98): Unique boss-shaped shockwave & themed debris
    if (t >= 0.62) {
        const dt = (t - 0.62) / 0.36;
        const fade = Math.max(0, 1 - dt);
        const curR = R * (0.2 + 1.15 * dt);
        ctx.globalAlpha = reduced ? fade * 0.6 : fade;
        if (st.shape === 'hex' || st.shape === 'diamond') {
            const sides = st.shape === 'hex' ? 6 : 4;
            drawPolygonRing(ctx, x, y, curR, sides, dt * 0.6, st.primary);
            drawPolygonRing(ctx, x, y, curR * 0.65, sides, -dt * 0.9, st.accent);
        } else if (st.shape === 'pillar' || st.shape === 'rift') {
            const w = Math.max(2, Math.round(14 * st.size * fade));
            const h = Math.round(curR * 1.8);
            ctx.fillStyle = st.primary;
            ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
            ctx.fillStyle = st.accent;
            ctx.fillRect(Math.round(x - w / 4), Math.round(y - h / 2), Math.max(1, w >> 1), h);
        } else if (st.shape === 'split') {
            const h = Math.max(2, Math.round(12 * st.size * fade));
            const w = Math.round(curR * 2.1);
            ctx.fillStyle = st.primary;
            ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
            drawPolygonRing(ctx, x, y, curR * 0.75, 8, 0.4, st.accent);
        } else if (st.shape === 'cross') {
            ctx.fillStyle = st.primary;
            for (let s = -curR; s <= curR; s += 2) {
                ctx.fillRect(Math.round(x + s), Math.round(y + s * 0.75), 2, 2);
                ctx.fillRect(Math.round(x + s), Math.round(y - s * 0.75), 2, 2);
            }
            drawPolygonRing(ctx, x, y, curR * 0.55, 8, dt, st.accent);
        } else if (st.shape === 'star') {
            const rays = kind === 17 || kind === 23 ? 12 : 8;
            ctx.fillStyle = st.primary;
            for (let i = 0; i < rays; i++) {
                const a = (i / rays) * Math.PI * 2 + dt * 0.4;
                for (let r = 4; r <= curR; r += 3) {
                    ctx.fillRect(
                        Math.round(x + Math.cos(a) * r),
                        Math.round(y + Math.sin(a) * r),
                        2,
                        2,
                    );
                }
            }
            drawPolygonRing(ctx, x, y, curR * 0.6, 12, -dt, st.accent);
        } else if (st.shape === 'bubbles') {
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + 0.3;
                const bx = x + Math.cos(a) * curR * 0.75;
                const by = y + Math.sin(a) * curR * 0.75 - dt * 10;
                drawPolygonRing(ctx, bx, by, 4 + (i % 3) * 3, 8, 0, i % 2 ? st.primary : st.accent);
            }
        } else {
            // 'rings' & 'eclipse'
            const off = st.shape === 'eclipse' ? 8 * st.size : 0;
            drawPolygonRing(ctx, x - off, y, curR, 16, 0, st.primary);
            drawPolygonRing(ctx, x + off, y, curR * 0.72, 16, 0.2, st.accent);
        }
        ctx.globalAlpha = 1;
    }
}

// Draws one boss's death. `finale` is {x, y, time, kind, snap}; returns false when the
// art for it has not loaded, so the caller can fall back to the plain blast.
export function drawDeath(ctx, art, finale, time, { reduced = false, noFlash = false } = {}) {
    const kind = finale.kind,
        info = KINDS[kind],
        script = SCRIPTS[kind];
    const sheet = info?.sheet || info?.region;
    if (!script || !finale.snap || !art.ready(sheet)) return false;
    const d = {
        ctx,
        art,
        kind,
        snap: finale.snap,
        state: bossState(finale.snap),
        x: finale.x,
        y: finale.y,
        age: time - finale.time,
        sheet,
        reduced,
        noFlash,
    };
    if (d.age < 0 || d.age > deathMs(kind)) return true;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    script(d);
    drawBossSignature(d);
    ctx.restore();
    return true;
}
