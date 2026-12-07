// The Arbiter's own warned shapes, in the house style (dotted while warned, solid once live),
// by the style each carries in `e` (ARBITER.style, mirroring native/boss/fights/arbiter/):
// the gavel's strike line and shock ring, the sentence lanes' columns of words, the Sword of
// judgement's crescent, the chain, the key's bars, the stamped wax seals, the jurors' landing
// marks, and the final verdict's void. Returns true when it drew the hazard.
import { pixelGlow as glow } from '../../../../render/fx.mjs';
import { COLOUR, band, disc, dotted, dottedRing } from '../../../render/draw-kit.mjs';
import { ARBITER } from './geometry.mjs';
import { gavelVoid } from './painter.mjs';

const ST = ARBITER.style;
const WORDS = ['GUILTY', 'BY', 'ORDER', 'OF', 'THE', 'COURT'];

function words(ctx, h, { warning, urgency }) {
    // A column of words, written top to bottom while warned (`urgency` is how far).
    const len = h.b,
        shown = warning ? len * urgency : len;
    ctx.save();
    ctx.font = '8px "Jersey 10", monospace';
    ctx.textAlign = 'center';
    let k = Math.floor(h.y / 11);
    for (let d = 4; d < shown; d += 11, k++) {
        const word = WORDS[k % WORDS.length];
        ctx.fillStyle = warning ? '#5a7aa8' : '#c8e6ff';
        ctx.fillText(word[0] + (word[1] ?? ''), Math.round(h.x), Math.round(h.y + d + 4));
    }
    ctx.restore();
    if (!warning) {
        glow(ctx, h.x, h.y + len / 2, 10, '120,200,255', 0.25);
        band(ctx, h.x, h.y, h.a, len, 2, '#78c8ff');
    } else dotted(ctx, h.x, h.y, h.a, len, COLOUR.warn, 6);
}
function crescent(ctx, h, { warning, blink }) {
    const half = ARBITER.crescentHalf,
        cy = h.y + half;
    if (warning) {
        // The band it will sweep, warned along the row to the left edge.
        const c = blink ? COLOUR.white : COLOUR.amber;
        dotted(ctx, h.x, cy - half, Math.PI, h.x, c, 5);
        dotted(ctx, h.x, cy + half, Math.PI, h.x, c, 5);
        dotted(ctx, h.x, cy, Math.PI, h.x, COLOUR.warn, 10);
        return;
    }
    const x = h.x;
    glow(ctx, x - 6, cy, 34, '200,225,255', 0.55);
    for (let dy = -half; dy <= half; dy++) {
        const t = dy / half,
            k = 1 - t * t;
        const left = Math.round(x - 22 * k),
            w = Math.max(1, Math.round(2 + 11 * k));
        ctx.fillStyle = '#5a78c8';
        ctx.fillRect(left, Math.round(cy + dy), w + 3, 1);
        ctx.fillStyle = '#c8e0ff';
        ctx.fillRect(left, Math.round(cy + dy), w, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left, Math.round(cy + dy), Math.max(1, Math.round(w * 0.4)), 1);
    }
}
function chain(ctx, h, { warning }) {
    if (warning) {
        dotted(ctx, h.x, h.y, h.a, h.b, COLOUR.warn, 4);
        return;
    }
    ctx.strokeStyle = '#c8ccd8';
    ctx.lineWidth = 1;
    for (let d = 2; d < h.b; d += 6) {
        const x = h.x + Math.cos(h.a) * d,
            y = h.y + Math.sin(h.a) * d;
        ctx.strokeRect(Math.round(x) - 2.5, Math.round(y) - 1.5 + ((d / 6) & 1), 5, 3);
    }
}
function bars(ctx, h, { warning }) {
    const top = Math.round(h.y),
        len = Math.round(h.b);
    if (warning) {
        ctx.strokeStyle = '#b07448';
        ctx.setLineDash?.([2, 3]);
        ctx.strokeRect(Math.round(h.x) - 4.5, top + 0.5, 9, len);
        ctx.setLineDash?.([]);
        return;
    }
    ctx.fillStyle = '#ffcc4a';
    for (let y = top; y < top + len; y += 6) ctx.fillRect(Math.round(h.x) - 4, y, 9, 4);
    ctx.fillStyle = '#9a6014';
    for (let y = top; y < top + len; y += 6) ctx.fillRect(Math.round(h.x) - 4, y + 3, 9, 1);
}
function strike(ctx, h, { warning, blink, urgency }) {
    if (warning) {
        dotted(ctx, h.x - h.c, h.y, h.a, h.b, COLOUR.warn, 6);
        dotted(ctx, h.x + h.c, h.y, h.a, h.b, COLOUR.warn, 6);
        dotted(ctx, h.x, h.y, h.a, h.b * urgency, blink ? COLOUR.white : COLOUR.amber, 6, 2);
        return;
    }
    band(ctx, h.x, h.y, h.a, h.b, h.c * 2, '#ffd36a');
    band(ctx, h.x, h.y, h.a, h.b, 3, '#ffffff');
    glow(ctx, h.x, h.y + h.b / 2, 18, '255,200,90', 0.3);
}
function shock(ctx, h, { urgency, time }) {
    // Where the embers will burst from, swelling to their 87 px start.
    const r = 6 + 81 * urgency;
    dottedRing(
        ctx,
        h.x,
        h.y,
        r,
        Math.floor(time / 90) % 2 ? COLOUR.white : '#ffd36a',
        56,
        time / 500,
    );
    glow(ctx, h.x, h.y, 10, '255,200,90', 0.6);
}
function stamp(ctx, h, { warning, urgency }) {
    const r = h.c;
    if (warning) {
        ctx.strokeStyle = urgency > 0.66 ? '#ff9370' : '#b07448';
        ctx.setLineDash?.([2, 3]);
        ctx.strokeRect(
            Math.round(h.x - r - 1) + 0.5,
            Math.round(h.y - r - 1) + 0.5,
            r * 2 + 2,
            r * 2 + 2,
        );
        ctx.setLineDash?.([]);
        return;
    }
    glow(ctx, h.x, h.y, r + 3, '255,96,70', 0.5);
    ctx.fillStyle = '#5a1008';
    disc(ctx, h.x, h.y, r);
    ctx.fillStyle = '#c0452c';
    disc(ctx, h.x, h.y, r - 1);
    ctx.fillStyle = '#ff8a6a';
    disc(ctx, h.x, h.y, r - 5);
    ctx.fillStyle = '#7a1a10';
    ctx.fillRect(Math.round(h.x) - 4, Math.round(h.y) - 3, 8, 3);
    ctx.fillRect(Math.round(h.x) - 1, Math.round(h.y), 2, 5);
}
function mark(ctx, h, { time }) {
    dottedRing(ctx, h.x, h.y, h.b, '#ffd36a', 28, time * 0.003);
}

export function arbiterHazard(ctx, h, m) {
    switch (h.e) {
        case ST.words:
            return h.kind === 0 && (words(ctx, h, m), true);
        case ST.crescent:
            return h.kind === 0 && (crescent(ctx, h, m), true);
        case ST.chain:
            return h.kind === 0 && (chain(ctx, h, m), true);
        case ST.bars:
            return h.kind === 0 && (bars(ctx, h, m), true);
        case ST.strike:
            return h.kind === 0 && (strike(ctx, h, m), true);
        case ST.shock:
            return h.kind === 3 && (shock(ctx, h, m), true);
        case ST.stamp:
            return h.kind === 1 && (stamp(ctx, h, m), true);
        case ST.mark:
            return h.kind === 5 && (mark(ctx, h, m), true);
        case 1:
            // The verdict's void: its pull draws the gavel; its core draws nothing more.
            if (h.kind === 8) {
                if (!m.warning) gavelVoid(ctx, h.x, h.y, 1, m.time);
                return true;
            }
            return h.kind === 1;
    }
    return false;
}
