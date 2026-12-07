// The Arbiter storyboard's drawing kit: the rigged titan (a gold body, a floating
// three-faced head with no neck, gavel and scales), its movement particles, the pilot, the
// backdrop, and shot, lane and glow helpers. A mock-up for approval (nextSteps.md C3.2), not
// the engine.
//
// The body is drawn from shaded shapes (capsules and ellipses lit from the upper left,
// posterised to five shades, ink outline, violet rim on the shadow side) into a pixel buffer,
// and cached per pose. Every tile keeps its own state (walk phase, head spin, particles),
// keyed by its canvas.

import {
    TAU,
    disc,
    dotted,
    dottedRing,
    FACE,
    HALO_R,
    OX,
    OY,
    RGB,
    SEATS,
    bodyCanvas,
    drawHead,
    glow,
    singularity,
    skeleton,
    sprite,
    titanFor,
} from '../../../../../src/boss/act2/bosses/arbiter/art.mjs';
export {
    FACE,
    HALO_R,
    MASK_ART,
    RGB,
    SEATS,
    SHOT,
    along,
    clamp01,
    during,
    ease,
    floatingHead,
    glow,
    lerp,
    pixelIcon,
    ringShots,
    sealKey,
    singularity,
    span,
    sprite,
} from '../../../../../src/boss/act2/bosses/arbiter/art.mjs';
export { TAU, dotted, dottedRing, disc };
export const W = 480,
    H = 270;
export const PILOT = { x: 90, y: 150 };

// ---------------------------------------------------------------- the colossus
export const BENCH_X = 404;
// Where the titan stands for a given centre row: the pelvis sits below the centre.
export const figureAt = (cy, dx = 0) => ({ x: BENCH_X + dx, y: Math.round(cy + 26), points: null });
export function point(fig, name) {
    return fig.points[name];
}
export const seat = (fig, i) => {
    const [hx, hy] = point(fig, 'halo');
    const a = -Math.PI / 2 + (i / SEATS) * TAU;
    return [hx + Math.cos(a) * HALO_R, hy + Math.sin(a) * HALO_R];
};
// The titan. `gather` lights named points ({ gavel: 0..1, law: 0..1, ... }); `face` (0 Wrath,
// 1 Law, 2 Mercy) turns that face to you, otherwise the head turns and spins on its own;
// `gavel` 0 raised .. 1 struck; `tilt` tips the scales; `weak` draws the open singularity.
export function colossus(
    ctx,
    fig,
    {
        gather = {},
        face = null,
        rim = null,
        flash = 0,
        alpha = 1,
        weak = null,
        time = 0,
        haloSpin = null,
        gavel = 0,
        tilt = 0.25,
        head = true,
    } = {},
) {
    const now = time;
    const titan = titanFor(ctx);
    const dt = titan.update(fig, now);
    const sk = skeleton(titan.phase, titan.stride, gavel);
    // a gathering mask turns to face you
    let forced = face;
    if (forced === null) for (let k = 0; k < 3; k++) if ((gather[FACE[k]] || 0) > 0) forced = k;
    titan.spin.update(now, dt, forced);
    titan.emit(fig, sk, dt);
    titan.fx.draw(ctx, 'back');
    // standing still, it stands on two faint steps of light
    if (titan.stride < 0.2)
        for (const leg of sk.legs) {
            const x = fig.x + leg.foot[0],
                y = fig.y + leg.foot[1] + 5;
            ctx.globalAlpha = 0.5 * alpha;
            ctx.fillStyle = '#c89a40';
            ctx.fillRect(Math.round(x) - 9, Math.round(y), 19, 1);
            ctx.globalAlpha = 1;
        }
    const bob = -Math.max(sk.legs[0].lift, sk.legs[1].lift) * 2;
    const body = bodyCanvas(titan.phase, titan.stride, gavel);
    sprite(ctx, body, fig.x - OX, fig.y - OY + bob, { rim, flash, alpha });
    const at = ([x, y]) => [fig.x + x, fig.y + y + bob];
    // the scales, hanging from the near hand
    const [px0, py0] = at(sk.scales.wrist);
    const pivot = [px0, py0 + 6];
    const beam = 16,
        ends = [-1, 1].map((s) => [
            pivot[0] + s * beam * Math.cos(tilt),
            pivot[1] + s * beam * Math.sin(tilt),
        ]);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#e0a83a';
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
    // the heavy pan holds a magnet weight
    const [mx, my] = pans[1];
    ctx.fillStyle = '#c83a3a';
    ctx.fillRect(Math.round(mx) - 4, Math.round(my) - 5, 3, 5);
    ctx.fillStyle = '#d8dce6';
    ctx.fillRect(Math.round(mx) + 1, Math.round(my) - 5, 3, 5);
    ctx.globalAlpha = 1;
    // the chest singularity, shut behind its clasp
    const chest = at([0, -47]);
    glow(ctx, chest[0], chest[1], 6, RGB.void, 0.5 * alpha);
    ctx.fillStyle = '#20103a';
    ctx.fillRect(Math.round(chest[0]) - 2, Math.round(chest[1]) - 2, 5, 5);
    ctx.fillStyle = '#b49cff';
    ctx.fillRect(Math.round(chest[0]), Math.round(chest[1]) - 1, 1, 2);
    // the floating head, no neck
    const hx = fig.x + Math.sin(now / 1100) * 1.5,
        hy = fig.y - 90 + Math.sin(now / 700) * 2 + bob * 0.5;
    const masks = head
        ? drawHead(ctx, hx, hy, titan.spin, { alpha, haloSpin: haloSpin ?? now * 0.0002, now })
        : { wrath: [hx - 8, hy], law: [hx, hy], mercy: [hx + 8, hy] };
    const gavelHead = at([
        sk.hammer.wrist[0] + sk.hammer.dir[0] * 22,
        sk.hammer.wrist[1] + sk.hammer.dir[1] * 22,
    ]);
    fig.points = {
        gavel: gavelHead,
        wrist: at(sk.hammer.wrist),
        crown: [hx, hy - 26],
        halo: [hx, hy],
        ...masks,
        chest,
        pivot,
        heavy: [mx, my - 3],
        light: [pans[0][0], pans[0][1] - 1],
        feet: at([0, 70]),
    };
    fig.front = titan.spin.front;
    for (const [name, level] of Object.entries(gather)) {
        if (level <= 0) continue;
        const [x, y] = fig.points[name];
        const colour =
            name === 'wrath'
                ? RGB.wrath
                : name === 'law'
                  ? RGB.law
                  : name === 'mercy'
                    ? RGB.mercy
                    : name === 'chest'
                      ? RGB.void
                      : RGB.gold;
        glow(ctx, x, y, 6 + level * 10, colour, 0.35 + level * 0.65);
        ctx.fillStyle = '#fff4e0';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
    }
    if (weak) singularity(ctx, ...fig.points[weak.at], weak, now);
    titan.fx.draw(ctx, 'front');
    return fig;
}

// ---------------------------------------------------------------- the stage
export function backdrop(ctx) {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#06050d');
    g.addColorStop(0.7, '#0e0a18');
    g.addColorStop(1, '#231a12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    let s = 9301;
    for (let i = 0; i < 80; i++) {
        s = (s * 9301 + 49297) % 233280;
        const x = (s / 233280) * W;
        s = (s * 9301 + 49297) % 233280;
        const y = (s / 233280) * H;
        ctx.fillStyle = i % 7 ? '#4a4a6a' : '#e8d8a8';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
}
export function pilot(ctx, t, at = PILOT.y, x = PILOT.x) {
    const y = at + Math.sin(t / 500) * 3;
    ctx.fillStyle = '#9fe8ff';
    ctx.beginPath();
    ctx.moveTo(x + 9, y);
    ctx.lineTo(x - 6, y - 5);
    ctx.lineTo(x - 3, y);
    ctx.lineTo(x - 6, y + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb060';
    ctx.fillRect(x - 9, y - 1, 3, 2);
    return y;
}
export function label(ctx, text, x = 8, y = 14, colour = '#c8d2f0') {
    ctx.font = '12px "Jersey 10", monospace';
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------- warnings and shots
// A warned lane: dotted edges while warned (`u` 0..1), solid once live.
export function lane(ctx, x, y, angle, length, width, colour, { warn = 0, live = 0 } = {}) {
    const nx = -Math.sin(angle) * (width / 2),
        ny = Math.cos(angle) * (width / 2);
    if (warn > 0 && live <= 0) {
        const c = warn > 0.66 ? '#ff9370' : '#b07448';
        dotted(ctx, x + nx, y + ny, angle, length, c, 4);
        dotted(ctx, x - nx, y - ny, angle, length, c, 4);
        dotted(ctx, x, y, angle, length * warn, c, 8);
    }
    if (live > 0) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(angle);
        ctx.globalAlpha = Math.min(1, live);
        ctx.fillStyle = colour;
        ctx.fillRect(0, -Math.round(width / 2), Math.round(length), Math.round(width));
        ctx.fillStyle = '#fff4e0';
        ctx.fillRect(0, -1, Math.round(length), 2);
        ctx.restore();
    }
}
export function aimLine(ctx, x, y, tx, ty, colour = '#ff5a5a') {
    dotted(ctx, x, y, Math.atan2(ty - y, tx - x), Math.hypot(tx - x, ty - y), colour, 5);
}
