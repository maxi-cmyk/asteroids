// The ten jurors of the halo (nextSteps.md C3.2.3). A juror is woken by a beam from the Law
// mask, arcs down from its seat to a marked spot (900 ms in all: the warning), attacks, and goes
// back. Each carries a seal key: three hits or the laser break it and take its effect with it.

import {
    PILOT,
    W,
    H,
    TAU,
    RGB,
    SHOT,
    ease,
    lerp,
    span,
    glow,
    dotted,
    dottedRing,
    figureAt,
    point,
    seat,
    colossus,
    pilot,
    lane,
    aimLine,
    along,
    ringShots,
    sealKey,
} from './kit.mjs';
import { ICON, drawSword } from '../../../../../src/boss/act2/bosses/arbiter/juror-art.mjs';

const CY = 135;
const SUMMON = 900,
    LEAVE = 4000,
    LOOP = 4800;
const toPilot = (x, y, py = PILOT.y) => Math.atan2(py - y, PILOT.x - x);

// ---------------------------------------------------------------- juror icons (about 16 px)
// ---------------------------------------------------------------- redrawn jurors (pixel art)
// The shared summon and dismissal around a juror's attack.
function jurorTile(index, icon, spot, attack, { key = [12, -12] } = {}) {
    return (ctx, t, now) => {
        const fig = figureAt(CY);
        const waking = span(t, 0, 300);
        colossus(ctx, fig, { gather: { law: t < 300 ? waking : 0 }, time: now });
        const [lx, ly] = point(fig, 'law'),
            [sx, sy] = seat(fig, index);
        const [jx, jy] = typeof spot === 'function' ? spot(t) : spot;
        if (t < 300) {
            // the Law mask's beam wakes the seat
            ctx.strokeStyle = '#78c8ff';
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + (sx - lx) * waking, ly + (sy - ly) * waking);
            ctx.stroke();
        }
        glow(ctx, sx, sy, 5, RGB.law, t < SUMMON ? 1 : 0.3);
        if (t >= 300 && t < SUMMON) {
            // it arcs down to its marked spot
            const u = ease(span(t, 300, SUMMON));
            const mx = (sx + jx) / 2,
                my = Math.min(sy, jy) - 40;
            for (let s = 0; s <= 1; s += 0.05) {
                const x = (1 - s) ** 2 * sx + 2 * (1 - s) * s * mx + s * s * jx,
                    y = (1 - s) ** 2 * sy + 2 * (1 - s) * s * my + s * s * jy;
                ctx.fillStyle = s <= u ? '#ffd36a' : '#5a4a30';
                ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
            }
            dottedRing(ctx, jx, jy, 12, '#ffd36a', 28, now * 0.003);
            const x = (1 - u) ** 2 * sx + 2 * (1 - u) * u * mx + u * u * jx,
                y = (1 - u) ** 2 * sy + 2 * (1 - u) * u * my + u * u * jy;
            ctx.globalAlpha = 0.4 + 0.6 * u;
            icon(ctx, x, y);
            ctx.globalAlpha = 1;
        } else if (t >= SUMMON && t < LEAVE + 500) {
            const alpha = 1 - span(t, LEAVE, LEAVE + 500);
            ctx.globalAlpha = alpha;
            attack.under?.(ctx, t - SUMMON, jx, jy, now);
            if (!attack.selfDraw) icon(ctx, jx, jy);
            if (t < LEAVE) sealKey(ctx, jx + key[0], jy + key[1], now);
            ctx.globalAlpha = 1;
            attack(ctx, t - SUMMON, jx, jy, now);
        }
        pilot(ctx, now, attack.pilotY?.(t - SUMMON) ?? PILOT.y);
    };
}

// ---------------------------------------------------------------- the attacks (a = ms since arrival)
function chain(ctx, a, jx) {
    for (const side of [-1, 1]) {
        const y = PILOT.y + side * lerp(34, 14, ease(span(a, 1500, 1900)));
        if (a < 900)
            lane(ctx, jx - 10, y, Math.PI, jx - 10, 4, '#c8ccd8', { warn: span(a, 0, 900) });
        else if (a < 2800) {
            ctx.strokeStyle = '#c8ccd8';
            for (let x = jx - 12; x > 0; x -= 6)
                ctx.strokeRect(Math.round(x) - 2.5, Math.round(y) - 1.5 + ((x / 6) & 1), 5, 3);
        }
    }
}
function ledger(ctx, a, jx, jy) {
    for (let i = 0; i < 6; i++) {
        const col = i & 1,
            age = a - i * 150;
        if (age < 0) continue;
        const x0 = jx - 20 - col * 26,
            y0 = jy + (col ? 1 : -1) * Math.min(90, age * 0.12) * (i < 3 ? 1 : -1);
        if (age < 900) {
            ctx.fillStyle = '#f0e2c0';
            ctx.fillRect(Math.round(x0) - 3, Math.round(y0) - 4, 6, 8);
        } else {
            const ang = toPilot(x0, y0);
            if (age < 1100) aimLine(ctx, x0, y0, PILOT.x, PILOT.y, '#b07448');
            SHOT.needle(ctx, ...along(x0, y0, ang, 0.22, age - 900), ang);
        }
    }
}
function quill(ctx, a, jx, jy) {
    const x0 = jx - 10,
        y0 = jy - 50,
        x1 = 40,
        y1 = 220;
    const ang = Math.atan2(y1 - y0, x1 - x0),
        len = Math.hypot(x1 - x0, y1 - y0);
    const written = span(a, 0, 900);
    dotted(ctx, x0, y0, ang, len * written, a < 900 ? '#9a7cff' : '#c8b0ff', a < 900 ? 3 : 1);
    if (a > 1100)
        for (let i = 1; i < 8; i++) {
            const bx = x0 + Math.cos(ang) * len * (i / 8),
                by = y0 + Math.sin(ang) * len * (i / 8);
            const n = ang - Math.PI / 2;
            const age = a - 1100 - i * 60;
            if (age > 0) {
                SHOT.ink(ctx, ...along(bx, by, n, 0.08, age));
                SHOT.ink(ctx, ...along(bx, by, n + Math.PI, 0.08, age));
            }
        }
}
function bell(ctx, a, jx, jy) {
    for (let k = 0; k < 3; k++) {
        const age = a - 300 - k * 900;
        if (age < 0) continue;
        if (age < 200) glow(ctx, jx, jy, 14, RGB.mercy, 1 - age / 200);
        const gap = toPilot(jx, jy) + (k - 1) * 0.6;
        ringShots(ctx, jx, jy, 8 + age * 0.08, 22, gap);
        // the gap, marked as it opens
        if (age < 300) dotted(ctx, jx, jy, gap, 60, '#ffd36a', 5);
    }
}
function blindfold(ctx, a, jx, jy, now) {
    const dark = a > 300 && a < 3300 ? Math.min(1, (a - 300) / 300, (3300 - a) / 300) : 0;
    if (dark > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(0,0,0,${0.78 * dark})`;
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.arc(PILOT.x, PILOT.y, 34, 0, TAU, true);
        ctx.fill('evenodd');
        ctx.restore();
        for (let i = 0; i < 5; i++) {
            const age = (a - 600 - i * 450) % 2200;
            if (age < 0 || a < 600) continue;
            const y = 40 + i * 45;
            SHOT.needle(ctx, W - age * 0.25, y, Math.PI);
        }
    }
}
function purse(ctx, a, jx, jy) {
    for (let k = 0; k < 4; k++) {
        const age = a - 200 - k * 300;
        if (age < 0) continue;
        let x = jx - age * 0.11,
            y = jy + (k % 2 ? 1 : -1) * age * 0.09;
        // two bounces off the top and bottom edges
        for (let b = 0; b < 3; b++) {
            if (y < 6) y = 12 - y;
            if (y > H - 6) y = 2 * (H - 6) - y;
        }
        if (x > -10) SHOT.coin(ctx, x, y, age);
    }
}
const SWORD_X = 300,
    ROW2 = PILOT.y + 64;
// Two slashes: one at your row, then (after you dodge) one at your new row.
const SLASHES = [
    { at: 0, y: PILOT.y },
    { at: 1600, y: ROW2 },
];
const ARC_HALF = 44, // the crescent's half-height: dodge out of it
    ARC_SPEED = 0.36;
function swordSpot(t) {
    const a = t - SUMMON;
    return [SWORD_X, a < 1200 ? PILOT.y : lerp(PILOT.y, ROW2, ease(span(a, 1200, 1600)))];
}
// The blade's angle through one slash (s = ms since that slash began).
function swordAngle(s) {
    if (s < 650) return lerp(0.25, 0.95, ease(span(s, 0, 650))); // wound back while warned
    if (s < 820) return lerp(0.95, -2.35, span(s, 650, 820) ** 1.6); // the downward slash
    return lerp(-2.35, 0.25, ease(span(s, 1000, 1500)));
}
// The crescent of light the slash throws: a tall moon, bulging toward you, sliding left.
function slashArc(ctx, x, y) {
    glow(ctx, x - 6, y, 34, '200,225,255', 0.55);
    for (let dy = -ARC_HALF; dy <= ARC_HALF; dy++) {
        const t = dy / ARC_HALF,
            k = 1 - t * t;
        const left = Math.round(x - 22 * k),
            w = Math.max(1, Math.round(2 + 11 * k));
        ctx.fillStyle = '#5a78c8';
        ctx.fillRect(left, Math.round(y + dy), w + 3, 1);
        ctx.fillStyle = '#c8e0ff';
        ctx.fillRect(left, Math.round(y + dy), w, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left, Math.round(y + dy), Math.max(1, Math.round(w * 0.4)), 1);
    }
    // sparks shed off the trailing edge
    ctx.fillStyle = '#c8e0ff';
    for (let i = 0; i < 6; i++) {
        const dy = Math.round(((i * 37) % 64) - 32);
        ctx.fillRect(Math.round(x + 10 + ((i * 13) % 14)), Math.round(y + dy), 1, 1);
    }
}
function sword(ctx, a, jx, jy) {
    let angle = 0.25;
    for (const sl of SLASHES) {
        const s = a - sl.at;
        if (s < 0) continue;
        if (s < 1600) angle = swordAngle(s);
        if (s < 650) {
            // the band the crescent will sweep, warned along your row
            lane(ctx, jx - 70, sl.y, Math.PI, jx - 70, ARC_HALF * 2, '#c8e0ff', {
                warn: span(s, 0, 650),
            });
        }
        if (s >= 650 && s < 900) {
            // the slash trail: a fan of light where the blade swept
            const u = span(s, 650, 820),
                fade = 1 - span(s, 820, 900);
            ctx.globalAlpha = 0.5 * fade;
            ctx.fillStyle = '#e4ecfa';
            for (let th = 0.95; th > lerp(0.95, -2.35, u); th -= 0.08)
                for (const r of [96, 110, 124])
                    ctx.fillRect(
                        Math.round(jx + Math.sin(th) * r),
                        Math.round(jy - Math.cos(th) * r),
                        2,
                        2,
                    );
            ctx.globalAlpha = 1;
        }
        if (s >= 760) {
            const x = jx - 70 - (s - 760) * ARC_SPEED;
            if (x > -30) slashArc(ctx, x, sl.y);
        }
    }
    drawSword(ctx, jx, jy, angle);
}
sword.selfDraw = true;
// You dodge each crescent by leaving its height before it arrives.
sword.pilotY = (a) =>
    a < 2300
        ? lerp(PILOT.y, ROW2, ease(span(a, 900, 1200)))
        : lerp(ROW2, PILOT.y, ease(span(a, 2300, 2600)));
function key(ctx, a, jx, jy) {
    const top = PILOT.y - 50,
        bottom = PILOT.y + 50;
    const gap = lerp(36, 14, span(a, 1200, 3100));
    for (const [y0, y1] of [
        [top - 60, PILOT.y - gap],
        [PILOT.y + gap, bottom + 60],
    ]) {
        const x = 160;
        if (a < 900) {
            ctx.strokeStyle = '#b07448';
            ctx.setLineDash([2, 3]);
            ctx.strokeRect(x - 4.5, y0 + 0.5, 9, y1 - y0);
            ctx.setLineDash([]);
        } else {
            ctx.fillStyle = '#ffcc4a';
            for (let y = y0; y < y1; y += 6) ctx.fillRect(x - 4, y, 9, 4);
        }
    }
}
function lantern(ctx, a, jx, jy, now) {
    const sweep = Math.PI + Math.sin(a / 700) * 0.45;
    ctx.save();
    ctx.fillStyle = 'rgba(255,224,138,0.18)';
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    ctx.arc(jx, jy, 300, sweep - 0.18, sweep + 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const inCone =
        Math.abs(Math.atan2(Math.sin(toPilot(jx, jy) - sweep), Math.cos(toPilot(jx, jy) - sweep))) <
        0.18;
    if (inCone && a > 600) {
        const ang = toPilot(jx, jy);
        SHOT.needle(ctx, ...along(jx, jy, ang, 0.3, a % 500), ang);
    }
}
function book(ctx, a, jx, jy) {
    for (let k = 0; k < 18; k++) {
        const age = a - 200 - k * 120;
        if (age < 0) continue;
        const ang = Math.PI + k * 0.45;
        const r = age * 0.07;
        const x = jx + Math.cos(ang + age * 0.0015) * r,
            y = jy + Math.sin(ang + age * 0.0015) * r;
        if (k === 5 && age > 900) {
            // one shot down: it bursts into two sparks
            const [bx, by] = [jx + Math.cos(ang) * 63, jy + Math.sin(ang) * 63];
            SHOT.spark(ctx, bx - (age - 900) * 0.05, by - (age - 900) * 0.03);
            SHOT.spark(ctx, bx - (age - 900) * 0.05, by + (age - 900) * 0.03);
        } else SHOT.letter(ctx, x, y, k);
    }
}

// index on the halo, name, type, icon, spot, attack, text
export const JURORS = [
    [
        0,
        'Chain',
        'wall',
        ICON.chain,
        [250, 150],
        chain,
        'A chain stretches across the field above and below your row (warned), then both snap in toward you: stay on the row.',
    ],
    [
        1,
        'Ledger',
        'ranged',
        ICON.ledger,
        [250, 135],
        ledger,
        'Pages fly out in two columns; each folds into a dart and, after a short aim line, flies at you.',
    ],
    [
        2,
        'Quill',
        'ranged',
        ICON.quill,
        [270, 110],
        quill,
        'It writes a line of ink across the field; ink drops then fire out from both sides of the line.',
    ],
    [
        3,
        'Bell',
        'field',
        ICON.bell,
        [250, 135],
        bell,
        'Three tolls; each sends a ring with one gap, and the gap moves between tolls.',
    ],
    [
        4,
        'Blindfold',
        'field',
        ICON.blindfold,
        [260, 60],
        blindfold,
        'For 3 s everything but a circle round you goes dark while needles cross it. Reduced motion: dims instead.',
    ],
    [
        5,
        'Coin purse',
        'ranged',
        ICON.purse,
        [260, 135],
        purse,
        'Throws coins that bounce off the top and bottom edges twice.',
    ],
    [
        6,
        'Sword of judgement',
        'charger',
        ICON.sword,
        swordSpot,
        sword,
        'A great sword rises and the band it will cut is warned along your row; it slashes down in a vertical arc and throws a tall crescent of light across the field. Leave the crescent’s height to dodge it; it slashes again at your new row.',
    ],
    [
        7,
        'Key',
        'wall',
        ICON.key,
        [230, 60],
        key,
        'It locks two lanes shut with bars, leaving a gap at your row that slowly closes; break its seal or slip out.',
    ],
    [
        8,
        'Lantern',
        'ranged',
        ICON.lantern,
        [280, 135],
        lantern,
        'A light cone sweeps the field; stay in it half a second and the lantern fires at you.',
    ],
    [
        9,
        'Oath book',
        'ranged',
        ICON.book,
        [260, 135],
        book,
        'It opens and releases a spiral of letters; a letter shot down bursts into two sparks.',
    ],
];
export const JUROR_TILES = JURORS.map(([index, name, type, icon, spot, attack, text]) => ({
    name,
    type,
    text,
    loop: LOOP + 400,
    draw: jurorTile(index, icon, spot, attack),
}));
