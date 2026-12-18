import { S } from '../../runtime/scene-layout.mjs';
import { WIDTH, HEIGHT, COLOUR } from '../constants.mjs';
import { smallBlast, bossBlast, glow, drawFrames } from '../fx.mjs';
import { waveLabel } from '../rocks-data.mjs';
import { deathMs, drawDeath } from '../../boss/death.mjs';
import { KINDS } from '../../boss/scene.mjs';

// The one table of effect lengths: SceneObserver expires effects by these durations too.
export const VFX_SPECS = Object.freeze({
    'blast-sm': { prefix: 'vfx-blast-sm', frames: 8, size: 20, duration: 340 },
    'blast-md': { prefix: 'vfx-blast-md', frames: 8, size: 28, duration: 380 },
    'blast-lg': { prefix: 'vfx-blast-lg', frames: 8, size: 36, duration: 420 },
    'plasma-blast': {
        prefix: 'vfx-plasma-blast',
        frames: 8,
        size: 36,
        duration: 420,
        glowRgb: '186,102,255',
        glowR: 18,
    },
    'ship-death': {
        prefix: 'vfx-ship-death',
        frames: 10,
        size: 48,
        duration: 540,
        glowRgb: '107,229,255',
        glowR: 26,
    },
    'hit-spark': { prefix: 'vfx-hit-spark', frames: 6, size: 16, duration: 210 },
    ricochet: { prefix: 'vfx-ricochet', frames: 6, size: 20, duration: 240 },
    'shield-block': {
        prefix: 'vfx-shield-block',
        frames: 8,
        size: 36,
        duration: 320,
        glowRgb: '107,229,255',
        glowR: 20,
    },
    'warp-in': {
        prefix: 'vfx-warp-in',
        frames: 8,
        size: 36,
        duration: 380,
        glowRgb: '107,229,255',
        glowR: 18,
    },
    collect: { prefix: 'vfx-collect', frames: 7, size: 32, duration: 320 },
    emp: {
        prefix: 'vfx-emp',
        frames: 8,
        size: 44,
        duration: 380,
        glowRgb: '107,229,255',
        glowR: 24,
    },
    // Drawn from the VfxSmith strip in drawVfx; only its length lives here.
    'homing-missile': { duration: 420 },
});

function drawVfx(ctx, px, effect, time, reduced) {
    if (effect.kind === 'homing-missile') {
        const strip = px.art?.vfxStrips?.['homing-missile'];
        const t = (time - effect.time) / (effect.duration || 420);
        if (t < 0 || t >= 1) return;
        if (strip?.image) {
            const start = Math.floor(strip.frames * 0.5);
            const span = Math.max(1, strip.frames - start);
            const f = reduced
                ? Math.min(strip.frames - 1, start + 3)
                : Math.min(strip.frames - 1, start + Math.floor(t * span));
            ctx.save();
            ctx.globalAlpha = reduced ? 1 - t : 1;
            ctx.drawImage(
                strip.image,
                f * strip.w,
                0,
                strip.w,
                strip.h,
                Math.round(effect.x - 31),
                Math.round(effect.y - 24),
                62,
                35,
            );
            ctx.restore();
            return;
        }
    }
    const spec = effect.kind ? VFX_SPECS[effect.kind] : null;
    if (!spec) {
        smallBlast(ctx, effect, time);
        return;
    }
    const t = (time - effect.time) / (effect.duration || spec.duration);
    if (t < 0 || t >= 1) return;
    // Fractional frame, so drawFrames can blend neighbours; the last frame holds to the end.
    const pos = reduced ? Math.min(2, spec.frames - 1) : Math.min(spec.frames - 1, t * spec.frames);
    if (!px.art?.sprites?.[`${spec.prefix}-0`]) {
        smallBlast(ctx, effect, time);
        return;
    }
    if (spec.glowRgb && t < 0.45) {
        glow(ctx, effect.x, effect.y, spec.glowR, spec.glowRgb, 0.55 * (1 - t / 0.45));
    }
    const half = spec.size / 2;
    drawFrames(
        px,
        spec.prefix,
        pos,
        spec.frames,
        Math.round(effect.x - half),
        Math.round(effect.y - half),
        reduced ? 1 - t : 1,
    );
}

// Sprite-sheet explosions, impacts, warps, shields, plus brief floating score pops on rock kills.
export class EffectsLayer {
    draw({ ctx, px, observer, time, reduced }) {
        for (const effect of observer.effects) drawVfx(ctx, px, effect, time, reduced);
        for (const pop of observer.pops) {
            const age = time - pop.time;
            if (age < 0 || age >= 550) continue;
            const t = age / 550;
            const x = Math.max(24, Math.min(WIDTH - 24, Math.round(pop.x)));
            const y = Math.max(12, Math.round(pop.y - 6 - (reduced ? 0 : t * 14)));
            ctx.globalAlpha = t > 0.65 ? (1 - t) / 0.35 : 1;
            px.text(pop.text, x + 1, y + 1, '#1a0c2c', 1, 'center');
            px.text(pop.text, x, y, pop.colour, 1, 'center');
            ctx.globalAlpha = 1;
        }
    }
}

// The boss death in progress, with its banner.
export class FinaleLayer {
    draw({ ctx, px, observer, bossArt, time, reduced, noFlash }) {
        const { finale } = observer;
        if (!finale) return;
        // Each boss has its own death (boss/death.mjs); the plain blast is the fallback
        // while its art is still loading.
        if (!drawDeath(ctx, bossArt, finale, time, { reduced, noFlash })) {
            const info = KINDS[finale.kind];
            bossBlast(ctx, finale, time, {
                width: WIDTH,
                height: HEIGHT,
                reduced,
                noFlash,
                sprite: (name, x, y, scale) => px.sprite(name, x, y, scale),
                chunks: bossArt.rubble(finale.kind),
                scale: finale.mini ? 0.6 : Math.max(1, Math.max(...(info?.size || [220])) / 200),
            });
        }
        this.banner(ctx, px, finale, time);
    }
    banner(ctx, px, finale, time) {
        const age = time - finale.time;
        const end = deathMs(finale.kind) - 200;
        if (age < 350 || age > end) return;
        ctx.globalAlpha = Math.min(1, (age - 350) / 250, (end - age) / 250);
        const line = `${(KINDS[finale.kind]?.name || 'BOSS').toUpperCase()} DESTROYED`;
        px.text(line, WIDTH / 2 + 1, 191, '#1a0c2c', 2, 'center');
        px.text(line, WIDTH / 2, 190, '#ffe2aa', 2, 'center');
        ctx.globalAlpha = 1;
    }
}

// "WAVE n" on mid-run wave advances, the region name when crossing regions in Endless,
// and brief max-combo bonus pops. Initial level load stays clean after the warp transition.
export class CueLayer {
    draw({ ctx, px, scene, players, cue, reduced }) {
        const firstWave = scene[S.LEVEL_FIRST_WAVE] || 1;
        if (
            !scene[S.PRACTICE] &&
            scene[S.WAVE_CUE] &&
            scene[S.STATE] === 2 &&
            scene[S.WAVE] > firstWave
        )
            px.text(
                waveLabel(scene, undefined, { ascii: true }),
                WIDTH / 2,
                14,
                COLOUR.muted,
                1,
                'center',
            );
        if (
            cue &&
            !scene[S.PRACTICE] &&
            !scene[S.LEVEL_INDEX] &&
            scene[S.STATE] === 2 &&
            scene[S.WAVE] > 1
        ) {
            ctx.globalAlpha = cue.alpha;
            px.text(cue.name.toUpperCase(), WIDTH / 2, 44, COLOUR.cyan, 1, 'center');
            ctx.globalAlpha = 1;
        }
        const scenes = players?.length ? players.map((p) => p.scene) : [scene];
        for (let i = 0; i < scenes.length; i++) {
            const s = scenes[i];
            const left = s[S.BONUS_MS],
                points = s[S.BONUS_POINTS];
            if (!left || !points || ![2, 3].includes(s[S.STATE])) continue;
            const t = Math.min(1, Math.max(0, 1 - left / 900));
            const offset = i * 10;
            const x = Math.max(40, Math.min(WIDTH - 40, Math.round(s[S.BONUS_X])));
            const y = Math.max(
                20,
                Math.min(
                    HEIGHT - 16,
                    Math.round(s[S.BONUS_Y] - 10 - offset - (reduced ? 0 : t * 14)),
                ),
            );
            const label = s[S.BONUS_KIND] === 2 ? `+${points} ASSIST` : `+${points}`;
            const colour = s[S.BONUS_KIND] === 2 ? COLOUR.cyan : '#efb963';
            ctx.globalAlpha = Math.min(1, left / 250);
            px.text(label, x + 1, y + 1, '#1a0c2c', 1, 'center');
            px.text(label, x, y, colour, 1, 'center');
            ctx.globalAlpha = 1;
        }
    }
}
