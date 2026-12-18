import { SECONDARIES } from '../../ship/catalogue.mjs';
import { S, BLOCKS } from '../../runtime/scene-layout.mjs';
import { hullSprite } from '../../state/hangar.mjs';
import { WIDTH, HEIGHT, COLOUR } from '../constants.mjs';
import { glow, drawFrames } from '../fx.mjs';
import { drawNovaChargeBack, drawNovaChargeCore, drawNovaPulseCore } from './nova-pulse.mjs';

// Solo draws in the default colours; each co-op pilot has a colour and an owner index.
const SOLO = Object.freeze({ colour: null, owner: null });
const COOP = [
    { colour: COLOUR.cyan, owner: 0 },
    { colour: COLOUR.amber, owner: 1 },
];

// The ships, their charging laser and beam, and (co-op) the P1/P2 name tags.
export class PlayersLayer {
    draw(frame) {
        const { players, scene } = frame;
        if (players) {
            for (const player of players) {
                const style = COOP[player.id === 0 ? 0 : 1];
                this.laser(frame, player.scene, style);
                this.wingmen(frame, player.scene, style);
                if (player.alive) this.ship(frame, player.scene, style);
                this.novaOverlay(frame, player.scene);
            }
            this.markers(frame, players);
        } else {
            this.laser(frame, scene, SOLO);
            this.wingmen(frame, scene, SOLO);
            if (scene[S.SHIP_ALIVE]) this.ship(frame, scene, SOLO);
            this.novaOverlay(frame, scene);
        }
    }
    #isNova(scene) {
        return !!scene[S.LOADOUT_ENABLED] && scene[S.SECONDARY_TYPE] === 2;
    }
    laser({ px, ctx, reduced = false }, scene, style) {
        const colour = style.colour || COLOUR.cyan;
        const time = scene[S.VISUAL_MS] || 0;
        if (scene[S.CHARGING] && scene[S.SHIP_ALIVE]) {
            const progress = Math.min(1, scene[S.CHARGE_MS] / (scene[S.SECONDARY_WINDUP] || 700));
            if (this.#isNova(scene)) {
                drawNovaChargeBack(
                    ctx,
                    scene[S.SHIP_X],
                    scene[S.SHIP_Y],
                    progress,
                    px?.art?.novaBlast,
                    reduced,
                );
            } else {
                const x = scene[S.SHIP_X] + scene[S.AIM_X] * 13,
                    y = scene[S.SHIP_Y] + scene[S.AIM_Y] * 13;
                px.ray(
                    x,
                    y,
                    scene[S.AIM_X],
                    scene[S.AIM_Y],
                    560,
                    progress > 0.8 ? colour : '#28536b',
                    1,
                    8,
                );
                // Pillar 1: Converging charge motes + glowing core orb at muzzle
                if (!reduced) {
                    const rIn = 14 * (1 - progress) + 3;
                    ctx.fillStyle = colour;
                    for (let k = 0; k < 6; k++) {
                        const a = (k * Math.PI) / 3 + progress * 3.5;
                        ctx.fillRect(
                            Math.round(x + Math.cos(a) * rIn),
                            Math.round(y + Math.sin(a) * rIn),
                            1,
                            1,
                        );
                    }
                }
                glow(
                    ctx,
                    x,
                    y,
                    Math.round(6 + 8 * progress),
                    style.owner === 1 ? '255,211,107' : '84,226,255',
                    0.35 + 0.45 * progress,
                );
                px.box(
                    Math.round(x) - 2,
                    Math.round(y) - 2,
                    5,
                    5,
                    progress > 0.7 ? COLOUR.ink : colour,
                );
            }
            ctx.fillStyle = colour;
            ctx.fillRect(
                Math.round(scene[S.SHIP_X]) - 12,
                Math.min(HEIGHT - 3, Math.round(scene[S.SHIP_Y]) + 24),
                Math.ceil(24 * progress),
                2,
            );
        }
        if (scene[S.BEAM_MS]) {
            const bx = scene[S.BEAM_X],
                by = scene[S.BEAM_Y],
                bdx = scene[S.BEAM_DX],
                bdy = scene[S.BEAM_DY];
            const at = [bx, by, bdx, bdy];
            // Pillar 1: Multi-layer animated plasma beam + muzzle flare + scrolling chevrons
            px.ray(...at, 560, '#16447a', 11);
            px.ray(...at, 560, '#205d78', 7);
            px.ray(...at, 560, colour, 4);
            px.ray(...at, 560, COLOUR.ink, 2, style.owner === 1 ? 7 : 1);
            if (!reduced) {
                const beamStrip = px?.art?.vfxStrips?.['arcane-beam'];
                if (beamStrip?.image) {
                    const f = Math.floor(time / 55) % beamStrip.frames;
                    ctx.save();
                    ctx.translate(Math.round(bx), Math.round(by));
                    ctx.rotate(Math.atan2(bdy, bdx));
                    ctx.globalAlpha = 0.55;
                    ctx.drawImage(
                        beamStrip.image,
                        f * beamStrip.w,
                        0,
                        beamStrip.w,
                        beamStrip.h,
                        0,
                        -14,
                        140,
                        28,
                    );
                    ctx.restore();
                }
                const nx = -bdy,
                    ny = bdx;
                const shift = ((time * 0.22) | 0) % 28;
                ctx.fillStyle = COLOUR.ink;
                for (let d = shift; d < 420; d += 28) {
                    const cx = bx + bdx * d,
                        cy = by + bdy * d;
                    ctx.fillRect(Math.round(cx + nx * 3), Math.round(cy + ny * 3), 2, 2);
                    ctx.fillRect(Math.round(cx - nx * 3), Math.round(cy - ny * 3), 2, 2);
                }
            }
            glow(ctx, bx, by, 14, style.owner === 1 ? '255,211,107' : '120,235,255', 0.75);
            ctx.fillStyle = COLOUR.ink;
            ctx.fillRect(Math.round(bx) - 5, Math.round(by), 11, 1);
            ctx.fillRect(Math.round(bx), Math.round(by) - 5, 1, 11);
        }
    }
    novaOverlay({ ctx, px }, scene) {
        if (!scene[S.LOADOUT_ENABLED]) return;
        const sheet = px?.art?.novaBlast;
        if (scene[S.CHARGING] && scene[S.SHIP_ALIVE] && this.#isNova(scene)) {
            const progress = Math.min(1, scene[S.CHARGE_MS] / (scene[S.SECONDARY_WINDUP] || 600));
            drawNovaChargeCore(ctx, scene[S.SHIP_X], scene[S.SHIP_Y], progress, sheet);
        }
        const { at, stride, count } = BLOCKS.LOADOUT_SHOTS;
        for (let i = 0; i < count; i++) {
            const n = at + i * stride;
            if (scene[n] && scene[n + 3] === 3)
                drawNovaPulseCore(
                    ctx,
                    Math.round(scene[n + 1]),
                    Math.round(scene[n + 2]),
                    scene[n + 5],
                    scene[n + 6],
                    sheet,
                );
        }
    }
    wingmen({ px, ctx, hulls, paints = [] }, scene, style) {
        const { at, stride, count } = BLOCKS.WINGMEN;
        const owner = style.owner ?? 0;
        const time = scene[S.VISUAL_MS];
        const flame = 2 + (Math.floor(time / 90) % 2);
        for (let i = 0; i < count; i++) {
            const w = at + i * stride;
            if (!scene[w]) continue;
            const x = Math.round(scene[w + 1]);
            const y = Math.round(scene[w + 2]);
            const ang = scene[w + 3] || 0;
            const dx = Math.cos(ang);
            const dy = Math.sin(ang);
            const direction = ((Math.round((ang * 8) / Math.PI) % 16) + 16) % 16;
            // Dimmer escort engine trail
            glow(ctx, x - dx * 9, y - dy * 9, 7, '255,150,80', 0.3);
            px.ray(x - dx * 7, y - dy * 7, -dx, -dy, flame + 2, '#7d4126', 2);
            px.ray(x - dx * 7, y - dy * 7, -dx, -dy, flame, '#c9934c', 1);
            // Smaller version of the pilot's hull in the pilot's paint
            px.sprite(
                hullSprite(hulls[owner], direction),
                x - 10,
                y - 10,
                0.625,
                0.92,
                paints[owner] || 'cobalt',
            );
        }
    }
    ship(
        { px, ctx, hulls, paints = [], observer, players, aimMarker = true, reduced = false },
        scene,
        style,
    ) {
        const x = Math.round(scene[S.SHIP_X]),
            y = Math.round(scene[S.SHIP_Y]);
        const colour = style.colour || COLOUR.cyan;
        const time = scene[S.VISUAL_MS],
            dx = scene[S.AIM_X] || 0,
            dy = scene[S.AIM_Y] || 0;
        const direction = ((Math.round((Math.atan2(dy, dx) * 8) / Math.PI) % 16) + 16) % 16;
        if (scene[S.SHIELD]) {
            const shieldPrefix = style.owner === 1 ? 'vfx-shield-amber' : 'vfx-shield-cyan';
            if (px.art?.sprites?.[`${shieldPrefix}-0`]) {
                glow(ctx, x, y, 17, style.owner === 1 ? '255,211,107' : '107,229,255', 0.24);
                drawFrames(px, shieldPrefix, reduced ? 0 : time / 75, 8, x - 18, y - 18, 1, true);
            } else {
                ctx.fillStyle = colour;
                for (let step = 0; step < 48; step++) {
                    if (step % (style.owner === 1 ? 6 : 12) === 0) continue;
                    const angle = (step * Math.PI) / 24;
                    ctx.fillRect(
                        x + Math.round(Math.cos(angle) * 15),
                        y + Math.round(Math.sin(angle) * 15),
                        1,
                        1,
                    );
                }
            }
        }
        const visible =
            !scene[S.INVINCIBLE_MS] || Math.floor(scene[S.INVINCIBLE_MS] / 100) % 2 !== 0;
        if (visible) {
            const flame = 3 + (Math.floor(time / 80) % 3);
            glow(ctx, x - dx * 15, y - dy * 15, 13, '255,130,60', 0.6);
            glow(ctx, x - dx * 12, y - dy * 12, 6, '120,220,255', 0.5);
            glow(ctx, x, y, 13, '90,200,255', 0.18);
            px.ray(x - dx * 11, y - dy * 11, -dx, -dy, flame + 4, '#9d502e', 3);
            px.ray(x - dx * 11, y - dy * 11, -dx, -dy, flame + 2, COLOUR.amber, 1);
            px.sprite(
                hullSprite(hulls[style.owner ?? 0], direction),
                x - 16,
                y - 16,
                1,
                1,
                paints[style.owner ?? 0] || 'cobalt',
            );
            if (scene[S.PRECISION]) {
                ctx.fillStyle = '#ff4fa8';
                ctx.fillRect(x - 2, y - 2, 5, 5);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x - 1, y - 1, 3, 3);
            }
        }
        if (scene[S.MULTISHOT_MS]) {
            ctx.fillStyle = colour;
            ctx.fillRect(x - 9, y + 20, Math.ceil((18 * scene[S.MULTISHOT_MS]) / 6000), 1);
        }
        // Ability state lives in the HUD strip; only a brief flash marks the secondary coming back.
        if (!players && observer.readyUntil > scene[S.VISUAL_MS]) {
            const ability = SECONDARIES[scene[S.SECONDARY_TYPE] || 0] ?? SECONDARIES[0];
            px.text(`${ability.name.toUpperCase()} READY`, WIDTH / 2, 28, colour, 1, 'center');
        }
        if (aimMarker && visible)
            this.chevron(ctx, x, y, dx, dy, scene[S.PRECISION] ? COLOUR.ink : colour);
    }
    // A small chevron just ahead of the nose, pointing along the aim. It rides with the ship
    // (never pinned to the screen edge), keeps the pilot's colour and brightens in precision.
    chevron(ctx, x, y, dx, dy, tone) {
        if (!dx && !dy) dx = 1;
        const TIP = 24,
            ARM = 5,
            SPREAD = 0.7; // radians either side of straight back
        const tipX = x + dx * TIP,
            tipY = y + dy * TIP;
        ctx.fillStyle = tone;
        ctx.globalAlpha = 0.9;
        for (const side of [-1, 1]) {
            const c = Math.cos(Math.PI + side * SPREAD),
                s = Math.sin(Math.PI + side * SPREAD);
            const ax = dx * c - dy * s,
                ay = dx * s + dy * c;
            for (let t = 0; t <= ARM; t++)
                ctx.fillRect(Math.round(tipX + ax * t), Math.round(tipY + ay * t), 1, 1);
        }
        ctx.globalAlpha = 1;
    }
    markers({ px, ctx }, players) {
        const [a, b] = players;
        const close = Math.abs(a.x - b.x) < 45 && Math.abs(a.y - b.y) < 45;
        for (const player of players) {
            if (!player.alive) continue;
            const colour = player.id === 0 ? COLOUR.cyan : COLOUR.amber;
            const x = Math.max(15, Math.min(WIDTH - 15, player.x));
            let y = player.y < 40 ? player.y + 25 : player.y - 24;
            if (close) y += player.id === 0 ? -7 : 7;
            y = Math.max(9, Math.min(HEIGHT - 10, y));
            ctx.fillStyle = '#080f19';
            ctx.fillRect(x - 13, y - 3, 27, 13);
            px.text(`P${player.id + 1}`, x, y, colour, 1, 'center');
            if (player.id === 0) {
                ctx.fillStyle = colour;
                ctx.fillRect(x - 13, y + 2, 1, 1);
                ctx.fillRect(x - 12, y + 1, 1, 3);
                ctx.fillRect(x - 11, y + 2, 1, 1);
            } else px.box(x - 13, y + 1, 4, 4, colour);
            // A matching hull accent stays visible when two sprites overlap.
            ctx.fillStyle = colour;
            ctx.fillRect(player.x - 2, player.y - 2, 4, 4);
        }
    }
}
