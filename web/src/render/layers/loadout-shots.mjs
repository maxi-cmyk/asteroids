import { BLOCKS } from '../../runtime/scene-layout.mjs';
import { glow, drawFrames } from '../fx.mjs';
import { drawNovaPulse } from './nova-pulse.mjs';

// Every effect is reconstructed from the scene, including the isolated Hangar preview.
export class LoadoutShotsLayer {
    draw({ ctx, px, scene, players, time = 0, reduced = false }) {
        for (const [owner, s] of (players ? players.map((p) => p.scene) : [scene]).entries()) {
            const { at, stride, count } = BLOCKS.LOADOUT_SHOTS;
            for (let i = 0; i < count; i++) {
                const n = at + i * stride;
                if (!s[n]) continue;
                const x = Math.round(s[n + 1]),
                    y = Math.round(s[n + 2]),
                    kind = s[n + 3],
                    secondary = s[n + 4];
                if (kind === 3) {
                    drawNovaPulse(ctx, x, y, s[n + 5], s[n + 6], px?.art?.novaBlast, reduced);
                    continue;
                }
                if (kind === 2) {
                    const rocket = px?.art?.vfxStrips?.rocket;
                    if (rocket?.image) {
                        const frame = reduced ? 0 : Math.floor(time / 80) % rocket.frames;
                        ctx.save();
                        ctx.translate(x, y);
                        ctx.rotate(Math.atan2(s[n + 9], s[n + 8]));
                        ctx.drawImage(
                            rocket.image,
                            frame * rocket.w,
                            0,
                            rocket.w,
                            rocket.h,
                            -22,
                            -6,
                            28,
                            11,
                        );
                        ctx.restore();
                        continue;
                    }
                }
                if (kind === 4) {
                    if (px?.art?.sprites?.['vfx-mine-orb-0']) {
                        glow(ctx, x, y, 9, '255,183,77', 0.35);
                        drawFrames(
                            px,
                            'vfx-mine-orb',
                            reduced ? 0 : time / 120,
                            4,
                            x - 6,
                            y - 6,
                            1,
                            true,
                        );
                        continue;
                    }
                } else if (kind === 5) {
                    if (px?.art?.sprites?.['vfx-arc-bolt-0']) {
                        glow(ctx, x, y, 10, '107,229,255', 0.45);
                        drawFrames(
                            px,
                            'vfx-arc-bolt',
                            reduced ? 0 : time / 65,
                            4,
                            x - 8,
                            y - 8,
                            1,
                            true,
                        );
                        continue;
                    }
                }
                ctx.save();
                ctx.fillStyle = secondary ? '#ffd68c' : owner ? '#efb963' : '#70d9ed';
                ctx.strokeStyle = ctx.fillStyle;
                if (kind === 4) {
                    ctx.fillRect(x - 4, y - 4, 8, 8);
                    ctx.fillStyle = '#171028';
                    ctx.fillRect(x - 2, y - 2, 4, 4);
                    ctx.fillStyle = ctx.strokeStyle;
                    ctx.fillRect(x - 1, y - 1, 2, 2);
                } else if (kind === 5) {
                    ctx.fillRect(x - 5, y - 2, 10, 4);
                    ctx.fillRect(x - 2, y - 5, 4, 10);
                } else {
                    ctx.translate(x, y);
                    ctx.rotate(Math.atan2(s[n + 9], s[n + 8]));
                    ctx.fillRect(-2, -1, kind === 2 ? 8 : s[n + 7] >= 3 ? 10 : 5, 3);
                    if (kind === 2) {
                        ctx.fillStyle = '#ff8a4a';
                        ctx.fillRect(-5, 0, 3, 2);
                    }
                }
                ctx.restore();
            }
        }
    }
}
