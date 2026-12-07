// Death sequences for the rift region's boss and placeholder mini-boss.
import { bossBody, bossState } from '../../scene.mjs';
import { segmentKey } from '../../act1/bosses/zodiarch/dragon.mjs';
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
    dim,
    body,
} from '../fx.mjs';

const STAR = ['#ffffff', '#ffe6a0', '#c8d2ff'];

// A burst of loose stars flying out from (x, y), `age` ms after it began.
function starBurst(ctx, x, y, age, count = 10, reach = 0.09, life = 700, seed = 0) {
    if (age < 0 || age > life) return;
    ctx.globalAlpha = 1 - age / life;
    for (let i = 0; i < count; i++) {
        const a = ((i + seed * 0.37) / count) * TAU,
            r = age * reach * (0.6 + ((i * 7 + seed) % 5) * 0.12);
        ctx.fillStyle = STAR[i % STAR.length];
        ctx.fillRect(
            Math.round(x + Math.cos(a) * r),
            Math.round(y + Math.sin(a) * r),
            i % 3 ? 1 : 2,
            i % 3 ? 1 : 2,
        );
    }
    ctx.globalAlpha = 1;
}

export const SCRIPTS = {
    // 5: the Zodiarch comes apart from the tail: each segment bursts into its stars, the head
    // last; then the pearl flares into a short supernova.
    5(d) {
        const { ctx, age } = d,
            segs = bossBody(d.snap),
            st = bossState(d.snap),
            n = segs.length,
            step = 45;
        const [sx, sy] = shake(d, 3, 0, n * step + 400);
        for (let i = n - 1; i >= 0; i--) {
            const at = (n - 1 - i) * step,
                s = segs[i];
            if (age < at) d.art.drawFx(ctx, 'rift', segmentKey(s.r, i), s.x + sx, s.y + sy, {});
            else starBurst(ctx, s.x, s.y, age - at, 8, 0.07, 600, i);
        }
        const headAt = n * step;
        const px = st.aux[4] || d.x - 56,
            py = st.aux[5] || d.y + 24;
        if (age < headAt) {
            d.art.drawFx(ctx, 'rift', 'zod-head-1', d.x - 24 + sx, d.y + sy, {});
            d.art.drawFx(ctx, 'rift', 'zod-pearl-1', px, py, {});
        } else starBurst(ctx, d.x - 24, d.y, age - headAt, 18, 0.12, 900, 3);
        const nova = headAt + 250;
        if (age >= headAt && age < nova) d.art.drawFx(ctx, 'rift', 'zod-pearl-1', px, py, {});
        dim(d, age < nova ? clamp01(age / nova) * 0.45 : 0.45 * (1 - clamp01((age - nova) / 900)));
        whiteFlash(d, nova, 160, 0.85);
        for (const [delay, colour, speed] of [
            [0, '#ffffff', 0.32],
            [80, '#ffaad2', 0.26],
            [180, '#ffe6a0', 0.21],
        ])
            ring(d, px, py, nova + delay, { colour, speed, life: 1000, max: 320, squash: 1 });
        rays(d, px, py, nova, {
            count: 18,
            reach: 2.6,
            colours: ['#ffaad2', '#ffffff', '#ffe6a0'],
            life: 900,
        });
        if (age > nova) starBurst(ctx, px, py, age - nova, 28, 0.2, 1100, 7);
    },
    // 11: Solstice's Dyson petals blow apart and the Quasi-Star implodes in a violet-gold nova.
    11(d) {
        const { x, y, age } = d,
            [sx, sy] = shake(d, 6, 0, 650);
        if (age < 650) {
            body(d, 'solstice-core', { dx: sx, dy: sy, flash: flicker(d, 90, 200) });
        }
        whiteFlash(d, 650);
        ring(d, x, y, 650, { colour: '#ffaad2', speed: 0.24, life: 750, max: 150, squash: 1 });
        ring(d, x, y, 720, { colour: '#ffe6a0', speed: 0.19, life: 700, max: 120, squash: 1 });
        fireball(d, x, y, 650, 1.1, FIRE, 850);
        rubble(d, x, y, 800, { speed: 1.0 });
        embers(d, x, y, 800);
    },
};
