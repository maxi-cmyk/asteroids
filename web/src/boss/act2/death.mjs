// Death finales for the 12 Act 2 bosses & mini-bosses (BossKind 12..23).
// Each finale draws its own boss's sprite shaking/splitting/dissolving with a tailored burst.
import { pixelGlow } from '../../render/fx.mjs';

function spriteFinale(
    d,
    key,
    colour,
    duration,
    { split = false, curtain = false, rays = false } = {},
) {
    const u = Math.min(1, d.age / duration);
    const { ctx, art, sheet, x, y, reduced } = d;
    if (u < 0.72) {
        const k = u / 0.72;
        const jitter = reduced ? 0 : Math.sin(d.age * 0.09) * 3 * (1 - k);
        if (split) {
            art.drawFx(ctx, sheet, key, x, y, {
                dx: -k * 18,
                dy: -k * 10,
                rot: -k * 0.35,
                alpha: 1 - k * 0.85,
                flash: reduced ? 0 : k,
            });
            art.drawFx(ctx, sheet, key, x, y, {
                dx: k * 18,
                dy: k * 12,
                rot: k * 0.35,
                alpha: 1 - k * 0.85,
                flash: reduced ? 0 : k,
            });
        } else {
            art.drawFx(ctx, sheet, key, x, y, {
                dx: jitter,
                dy: k * 14,
                sx: 1 + k * 0.15,
                sy: 1 - k * 0.15,
                alpha: 1 - k * 0.9,
                flash: reduced ? 0 : k,
            });
        }
    }
    if (u < 0.48) {
        const k = u / 0.48;
        pixelGlow(ctx, x, y, 20 + k * 52, colour, '#fff6e0', 1 - k * 0.25);
    } else {
        const k = (u - 0.48) / 0.52;
        pixelGlow(ctx, x, y, 72 * (1 - k * 0.4), colour, '#ffffff', (1 - k) * 0.9);
        ctx.save();
        ctx.strokeStyle = colour;
        ctx.globalAlpha = 1 - k;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 16 + k * 92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    if (curtain) {
        const h = Math.round(Math.min(1, d.age / 2200) * 240);
        ctx.fillStyle = 'rgba(42, 22, 96, 0.72)';
        ctx.fillRect(210, 0, 270, h);
        ctx.fillStyle = '#e8b440';
        ctx.fillRect(210, h, 270, 3);
    }
    if (rays) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 250, 220, ${1 - u})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 140 * (1 - u * 0.4), y);
        ctx.lineTo(x + 140 * (1 - u * 0.4), y);
        ctx.moveTo(x, y - 120 * (1 - u * 0.4));
        ctx.lineTo(x, y + 120 * (1 - u * 0.4));
        ctx.stroke();
        ctx.restore();
    }
}

export const ACT2_DEATH_MS = [
    2400, 2600, 2600, 2800, 2400, 3000, 1500, 1500, 1600, 1600, 1500, 1800,
];

export const ACT2_DEATH_SCRIPTS = {
    12: (d) => spriteFinale(d, 'syzygy-red-nova', '#ffb860', 2400),
    13: (d) => spriteFinale(d, 'pup-collapsed', '#f082f5', 2600, { curtain: true }),
    14: (d) => spriteFinale(d, 'reck-body', '#ffaa40', 2600),
    15: (d) => spriteFinale(d, 'iron-purged', '#ff8040', 2800, { split: true }),
    16: (d) => spriteFinale(d, 'umbra-hull', '#f060cc', 2400, { split: true }),
    17: (d) => spriteFinale(d, 'arb-body', '#fff0a0', 3000, { rays: true }),
    18: (d) => spriteFinale(d, 'binary-red', '#ffaa50', 1500),
    19: (d) => spriteFinale(d, 'mbox-open', '#d8c0ff', 1500),
    20: (d) => spriteFinale(d, 'scarab-open', '#ffaa40', 1600),
    21: (d) => spriteFinale(d, 'bitwing-bare', '#ff8060', 1600),
    22: (d) => spriteFinale(d, 'shade-body', '#c070f0', 1500),
    23: (d) => spriteFinale(d, 'bailiff-calm', '#f6c440', 1800),
};
