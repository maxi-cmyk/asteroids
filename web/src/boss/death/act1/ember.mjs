// Death sequences for the ember region's boss (Ninefold) and mini-boss (Cinderling).
import { ease, hash, pixelGlow } from '../../../render/fx.mjs';
import { FOX_POSES } from '../../act1/bosses/ninefold/poses.mjs';
import { PART, bossParts, bossState } from '../../scene.mjs';
import {
    TAU,
    clamp01,
    FIRE,
    shake,
    flicker,
    fireball,
    rays,
    ring,
    whiteFlash,
    rubble,
    embers,
    body,
    dissolved,
} from '../fx.mjs';

const EMBER_SPARK = ['#fff4cc', '#ffbe55', '#ff6c2c'];

function emberBurst(ctx, x, y, age, count = 12, reach = 0.09, life = 700, seed = 0) {
    if (age < 0 || age > life) return;
    ctx.globalAlpha = 1 - age / life;
    for (let i = 0; i < count; i++) {
        const a = ((i + seed * 0.37) / count) * TAU,
            r = age * reach * (0.6 + ((i * 7 + seed) % 5) * 0.12);
        ctx.fillStyle = EMBER_SPARK[i % EMBER_SPARK.length];
        ctx.fillRect(
            Math.round(x + Math.cos(a) * r),
            Math.round(y + Math.sin(a) * r - age * 0.025),
            i % 3 ? 1 : 2,
            i % 3 ? 1 : 2,
        );
    }
    ctx.globalAlpha = 1;
}

export const SCRIPTS = {
    // 2: Ninefold (Ember Wastes main boss) sheds its nine flaming tails one by one in
    // volcanic bursts, dissolves into magma sparks, and erupts with an ember shockwave.
    2(d) {
        const { ctx, x, y, age } = d,
            tails = bossParts(d.snap).filter((p) => p.kind === PART.tail),
            s = bossState(d.snap).aux[5] || 1,
            fox = s < 0.9 ? 'fox-s-' : 'fox-',
            set = FOX_POSES[0].set,
            step = 110;
        pixelGlow(ctx, x, y, 160, '255,104,32', 0.22 + Math.min(0.35, age / 1800));
        tails.forEach((tail, k) => {
            const at = k * step;
            if (age < at) d.art.drawFx(ctx, 'rift', `${fox}t${set}-${tail.slot}`, x, y, {});
            else emberBurst(ctx, tail.x, tail.y, age - at, 10, 0.085, 550, k);
        });
        const from = tails.length * step,
            p = clamp01((age - from) / 600);
        if (p < 1) dissolved(d, 'rift', `${fox}sit`, x, y, ease(p));
        else if (age < from + 700) body(d, `${fox}sit`, { alpha: 0 });
        if (age > from) emberBurst(ctx, x - 20 * s, y, age - from, 24, 0.11, 950, 2);
        const mx = x + FOX_POSES[0].mark[0] * s,
            my = y + FOX_POSES[0].mark[1] * s;
        whiteFlash(d, from + 180, 140, 0.7);
        ring(d, mx, my, from + 200, {
            colour: '#ff8a2a',
            speed: 0.22,
            life: 750,
            max: 165,
            squash: 1,
        });
        if (age > from + 200)
            rays(d, mx, my, from + 200, {
                count: 12,
                reach: 1.4,
                colours: ['#fff4cc', '#ffbe55', '#ff6c2c'],
                life: 650,
            });
        embers(d, x, y, from + 150);
    },
    // 8: temporary Wave 13 placeholder until S10.2 Ember Wastes mini-boss is built.
    8(d) {
        const { x, y, age } = d,
            ctx = d.ctx,
            [sx, sy] = shake(d, 6, 0, 650);
        if (age < 650) {
            body(d, 'picket-1', { dx: sx, dy: sy, flash: flicker(d, 90, 200) });
            body(d, 'picket-d2', { dx: sx, dy: sy, alpha: clamp01(age / 400) });
            ctx.fillStyle = '#ffd060';
            for (let j = 0; j < 8; j++) {
                if (Math.floor(age / 70 + j) % 3 === 0) continue;
                const a = (j * TAU) / 8 + hash(j) * 0.3;
                for (let k = 0; k < 18; k++)
                    ctx.fillRect(
                        Math.round(x + Math.cos(a) * (54 + k * 1.5)),
                        Math.round(y + Math.sin(a) * (54 + k * 1.5)),
                        2,
                        2,
                    );
            }
        }
        whiteFlash(d, 650, 100, 0.35);
        rays(d, x, y, 650, { reach: 0.9 });
        fireball(d, x, y, 650, 0.85, FIRE, 1000);
        rubble(d, x, y, 700, { count: 7, speed: 0.8, life: 900 });
        embers(d, x, y, 700, { count: 26, spread: 150, life: 950 });
    },
};
