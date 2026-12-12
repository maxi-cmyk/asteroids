import { glow } from '../fx.mjs';

// Exact Nova Pulse icon palette from web/tools/ship-art/weapons.mjs.
export const NOVA_COLOURS = Object.freeze({
    cyanDark: '#347f9d',
    cyan: '#72e1ef',
    cream: '#fff4cf',
    orange: '#ffb35a',
    orangeDark: '#d9692a',
});

const TAU = Math.PI * 2;

// Crisp pixel-stepped filled disc (one horizontal span per scanline row).
function pixelDisc(ctx, cx, cy, r, colour, alpha = 1) {
    if (r <= 0.4 || alpha <= 0.01) return;
    const radius = Math.max(1, Math.round(r));
    const x0 = Math.round(cx),
        y0 = Math.round(cy);
    ctx.fillStyle = colour;
    ctx.globalAlpha = Math.min(1, alpha);
    for (let dy = -radius; dy <= radius; dy++) {
        const half = Math.floor(Math.sqrt(Math.max(0, radius * radius - dy * dy + 0.5)));
        ctx.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
    }
}

// Crisp pixel-stepped concentric ring band [rIn, rOut] using scanline spans.
function pixelRingBand(ctx, cx, cy, rIn, rOut, colour, alpha = 1) {
    if (rOut <= 0.5 || rOut <= rIn || alpha <= 0.01) return;
    const x0 = Math.round(cx),
        y0 = Math.round(cy);
    const outer = Math.ceil(rOut);
    const rOut2 = rOut * rOut;
    const rIn2 = rIn > 0 ? rIn * rIn : 0;
    ctx.fillStyle = colour;
    ctx.globalAlpha = Math.min(1, alpha);
    for (let dy = -outer; dy <= outer; dy++) {
        const dy2 = dy * dy;
        if (dy2 > rOut2) continue;
        const outH = Math.floor(Math.sqrt(rOut2 - dy2));
        if (rIn <= 0 || dy2 >= rIn2) {
            ctx.fillRect(x0 - outH, y0 + dy, outH * 2 + 1, 1);
        } else {
            const inH = Math.ceil(Math.sqrt(rIn2 - dy2));
            const span = outH - inH + 1;
            if (span > 0) {
                ctx.fillRect(x0 - outH, y0 + dy, span, 1);
                ctx.fillRect(x0 + inH, y0 + dy, span, 1);
            }
        }
    }
}

// Crisp broken arc segments for the late dissipation phase (t > 0.82).
function pixelBrokenRing(ctx, cx, cy, rIn, rOut, colour, alpha, t, breakup) {
    if (rOut <= 0.5 || rOut <= rIn || alpha <= 0.01) return;
    const mid = (rIn + rOut) * 0.5;
    const thick = Math.max(1, Math.round(rOut - rIn));
    const steps = Math.max(48, Math.round(mid * 4.5));
    const threshold = -0.75 + breakup * 1.35;
    ctx.fillStyle = colour;
    ctx.globalAlpha = Math.min(1, alpha);
    const half = Math.floor(thick / 2);
    for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * TAU;
        if (Math.sin(ang * 8 + t * 6) < threshold) continue;
        const px = Math.round(cx + Math.cos(ang) * mid) - half;
        const py = Math.round(cy + Math.sin(ang) * mid) - half;
        ctx.fillRect(px, py, thick, thick);
    }
}

// Crisp 4-point pixel star cross for core ignition and primed charge.
function starCross(ctx, cx, cy, arm, colour, alpha = 1) {
    if (arm < 1 || alpha <= 0.01) return;
    const x0 = Math.round(cx),
        y0 = Math.round(cy);
    ctx.fillStyle = colour;
    for (let i = -arm; i <= arm; i++) {
        const fall = 1 - (Math.abs(i) / (arm + 1)) * 0.45;
        ctx.globalAlpha = Math.min(1, alpha * fall);
        ctx.fillRect(x0 + i, y0, 1, 1);
        ctx.fillRect(x0, y0 + i, 1, 1);
    }
}

function drawEmpFrame(ctx, sheet, frameIndex, x, y, alpha = 1) {
    const f = sheet.frames[Math.max(0, Math.min(sheet.frames.length - 1, frameIndex))];
    if (!f) return false;
    const [px, py] = sheet.pivot || [f.w / 2, f.h / 2];
    const h = Math.min(f.h, Math.round(py));
    const dx = Math.round(x - px);
    const cy = Math.round(y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    // Upper hemisphere (rows 0..pivotY)
    ctx.drawImage(sheet.image, f.x, f.y, f.w, h, dx, cy - h, f.w, h);
    // Mirrored lower hemisphere to form a full circle around (x, y)
    ctx.translate(0, cy * 2);
    ctx.scale(1, -1);
    ctx.drawImage(sheet.image, f.x, f.y, f.w, h, dx, cy - h, f.w, h);
    ctx.restore();
    return true;
}

// Charge / windup back layer (drawn beneath the ship): EMP charge frames or procedural rings.
export function drawNovaChargeBack(ctx, x, y, progress, sheet = null, reduced = false) {
    const p = Math.max(0, Math.min(1, progress));
    if (sheet?.image && sheet.frames?.length) {
        const beat = Math.max(1, sheet.beatFrame ?? 14);
        const frame = reduced
            ? Math.min(beat - 1, Math.round(beat * 0.7))
            : Math.min(beat - 1, Math.floor(p * beat));
        drawEmpFrame(ctx, sheet, frame, x, y, reduced ? 0.45 + 0.55 * p : 1);
        return;
    }
    ctx.save();
    glow(ctx, x, y, Math.round(24 + 12 * (1 - p)), '52,127,157', 0.2 + 0.18 * p);

    const rOuter = 38 - 25 * p ** 1.15;
    const ringAlpha = 0.35 + 0.65 * p;
    pixelRingBand(ctx, x, y, rOuter - 1.8, rOuter + 0.6, NOVA_COLOURS.cyanDark, ringAlpha * 0.9);
    pixelRingBand(ctx, x, y, rOuter - 3.2, rOuter - 1.4, NOVA_COLOURS.cyan, ringAlpha);

    if (p > 0.45) {
        const q = (p - 0.45) / 0.55;
        const rInner = 22 - 11.5 * q;
        pixelRingBand(ctx, x, y, rInner - 1.5, rInner + 0.5, NOVA_COLOURS.cream, 0.35 + 0.65 * q);
    }

    for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4 + p * 0.45;
        const phase = (p * 1.6 + (k % 2) * 0.35) % 1;
        const dist = 42 * (1 - phase) + 8 * phase;
        const mx = Math.round(x + Math.cos(ang) * dist);
        const my = Math.round(y + Math.sin(ang) * dist);
        ctx.fillStyle = k % 2 === 0 && p > 0.5 ? NOVA_COLOURS.cream : NOVA_COLOURS.cyan;
        ctx.globalAlpha = 0.45 + 0.55 * p;
        ctx.fillRect(mx, my, 1, 1);
        const tx = Math.round(x + Math.cos(ang) * (dist + 2.2));
        const ty = Math.round(y + Math.sin(ang) * (dist + 2.2));
        ctx.fillStyle = NOVA_COLOURS.cyanDark;
        ctx.globalAlpha = 0.35 + 0.4 * p;
        ctx.fillRect(tx, ty, 1, 1);
    }
    ctx.restore();
}

// Charge / windup front layer (drawn over the ship): hot orange core + primed star flash.
export function drawNovaChargeCore(ctx, x, y, progress, sheet = null) {
    if (sheet?.image && sheet.frames?.length) return;
    const p = Math.max(0, Math.min(1, progress));
    ctx.save();
    const coreR = 1.5 + 3.2 * p ** 1.4;
    glow(ctx, x, y, Math.max(6, Math.round(coreR * 3)), '255,179,90', 0.25 + 0.4 * p);
    pixelDisc(ctx, x, y, coreR + 1, NOVA_COLOURS.orangeDark, 0.5 + 0.45 * p);
    pixelDisc(ctx, x, y, coreR, NOVA_COLOURS.orange, 0.7 + 0.3 * p);
    if (p > 0.65) {
        const q = (p - 0.65) / 0.35;
        pixelDisc(ctx, x, y, 1.8 * q + 0.6, NOVA_COLOURS.cream, 0.65 + 0.35 * q);
        starCross(ctx, x, y, Math.round(3 + 4 * q), NOVA_COLOURS.cream, 0.7 * q);
    }
    ctx.restore();
}

// Full detonation & shockwave expansion (age/life in [0, 1], max radius = 80 px).
export function drawNovaPulse(ctx, x, y, age, life, sheet = null, reduced = false) {
    const t = Math.max(0, Math.min(1, life > 0 ? age / life : 1));
    if (sheet?.image && sheet.frames?.length) {
        const start = Math.min(sheet.frames.length - 1, sheet.beatFrame ?? 14);
        const span = Math.max(1, sheet.frames.length - start);
        const frame = reduced
            ? Math.min(sheet.frames.length - 1, start + 10)
            : Math.min(sheet.frames.length - 1, start + Math.floor(t * span));
        const alpha = reduced ? 1 - t : 1;
        drawEmpFrame(ctx, sheet, frame, x, y, alpha);
        return;
    }
    const R = Math.max(13, 80 * t);
    const fade = t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22);
    const breaking = t > 0.82;
    const breakup = breaking ? (t - 0.82) / 0.18 : 0;

    ctx.save();

    // Subtle luminous cyan energy wash just inside the shockwave perimeter.
    if (R > 12)
        pixelRingBand(ctx, x, y, Math.max(0, R - 18), R, NOVA_COLOURS.cyanDark, 0.18 * fade);

    // Warm orange radial burst glow near origin early in detonation.
    if (t < 0.65) {
        const glowR = Math.max(14, Math.round(R * 0.55));
        glow(ctx, x, y, glowR, '255,179,90', 0.48 * (1 - t / 0.65));
    }

    // Trailing concentric echo ring (matches the icon's multi-ring rhythm).
    if (t > 0.18 && t < 0.84) {
        const echoT = (t - 0.18) / 0.66;
        const rEcho = R * 0.55;
        const echoAlpha = Math.sin(echoT * Math.PI) * 0.85;
        pixelRingBand(ctx, x, y, rEcho - 2.2, rEcho, NOVA_COLOURS.cyanDark, echoAlpha * 0.8);
        pixelRingBand(ctx, x, y, rEcho - 3.8, rEcho - 1.9, NOVA_COLOURS.cyan, echoAlpha * 0.85);
        pixelRingBand(ctx, x, y, rEcho - 5.0, rEcho - 3.6, NOVA_COLOURS.cream, echoAlpha * 0.75);
    }

    // Icon-matched 3-band concentric shockwave front aligned to exact 80 px hitbox radius.
    const thickScale = 1 - 0.36 * t;
    const wOuter = Math.max(1.8, 3.2 * thickScale);
    const wMid = Math.max(2.0, 3.6 * thickScale);
    const wInner = Math.max(1.5, 2.8 * thickScale);

    const r3 = R;
    const r2 = Math.max(0, r3 - wOuter);
    const r1 = Math.max(0, r2 - wMid);
    const r0 = Math.max(0, r1 - wInner);
    const creamAlpha = t < 0.74 ? 1 : Math.max(0, 1 - (t - 0.74) / 0.24);

    if (breaking) {
        pixelBrokenRing(ctx, x, y, r2, r3, NOVA_COLOURS.cyanDark, 0.95 * fade, t, breakup);
        pixelBrokenRing(ctx, x, y, r1, r2 + 0.4, NOVA_COLOURS.cyan, fade, t, breakup);
        pixelBrokenRing(ctx, x, y, r0, r1 + 0.4, NOVA_COLOURS.cream, creamAlpha, t, breakup);
    } else {
        pixelRingBand(ctx, x, y, r2, r3, NOVA_COLOURS.cyanDark, 0.95 * fade);
        pixelRingBand(ctx, x, y, r1, r2 + 0.4, NOVA_COLOURS.cyan, fade);
        pixelRingBand(ctx, x, y, r0, r1 + 0.4, NOVA_COLOURS.cream, creamAlpha);
    }

    // 16 crisp pixel sparks riding the shockwave perimeter.
    for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * TAU + t * 0.85 + (k % 2 ? 0.12 : 0);
        const offset = (k % 3 === 0 ? -4 : 2.2) + (k % 2 === 0 ? 3 * t : -2.5 * t);
        const sr = Math.max(5, R + offset);
        const sx = Math.round(x + Math.cos(ang) * sr);
        const sy = Math.round(y + Math.sin(ang) * sr);
        const colour =
            k % 3 === 0
                ? NOVA_COLOURS.cream
                : k % 4 === 1 && t < 0.6
                  ? NOVA_COLOURS.orange
                  : NOVA_COLOURS.cyan;
        const salpha = t < 0.82 ? 1 : Math.max(0, 1 - (t - 0.82) / 0.18);
        ctx.fillStyle = colour;
        ctx.globalAlpha = salpha;
        ctx.fillRect(sx, sy, 1, 1);
        if (k % 2 === 0) {
            ctx.globalAlpha = salpha * 0.85;
            ctx.fillRect(sx + 1, sy, 1, 1);
            ctx.fillRect(sx, sy + 1, 1, 1);
        }
    }

    ctx.restore();
}

// Fiery orange nova core & star cross at detonation origin (drawn over ship so ignition pops).
export function drawNovaPulseCore(ctx, x, y, age, life, sheet = null) {
    if (sheet?.image && sheet.frames?.length) return;
    const t = Math.max(0, Math.min(1, life > 0 ? age / life : 1));
    if (t >= 0.65) return;
    ctx.save();
    const cLife = 1 - t / 0.65;
    const coreR = Math.max(1.6, 5.8 * cLife ** 0.7);
    pixelDisc(ctx, x, y, coreR + 1.4, NOVA_COLOURS.orangeDark, 0.85 * cLife);
    pixelDisc(ctx, x, y, coreR, NOVA_COLOURS.orange, Math.min(1, 1.15 * cLife));
    if (t < 0.28) {
        const flash = 1 - t / 0.28;
        pixelDisc(ctx, x, y, coreR * 0.55, NOVA_COLOURS.cream, flash);
        starCross(ctx, x, y, Math.round(6 + 7 * (1 - flash)), NOVA_COLOURS.cream, flash * 0.95);
    } else if (t < 0.58) {
        starCross(ctx, x, y, Math.max(2, Math.round(coreR + 2)), NOVA_COLOURS.orange, cLife * 0.85);
    }
    ctx.restore();
}
