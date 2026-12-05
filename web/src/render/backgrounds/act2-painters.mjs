// Procedural pixel-art backgrounds for Act 2 (levels 7-12), inspired by Hubble deep-space
// photography: HP Tau (triple-star reflection cavity), Veil Nebula filaments, Mystic Mountain
// (Carina Nebula dust pillar), Crab Nebula supernova remnant, Dark Lagoon (silhouetted dust
// wall), and an Einstein Ring gravitational lens.
// Same 480x270 dithered raster aesthetic and upper-left lighting as Act 1, keeping the middle
// playfield calm so ships, bullets, rocks and tells read clearly.
import { WIDTH, HEIGHT } from '../constants.mjs';
import { rand, ramp, unpack, pack, step, bayer, fbm, Raster } from './raster.mjs';
import { starLayer } from './scenery.mjs';

// Adds a smooth or dithered radial colour lift with soft falloff (useful for star cores & jets).
function addGlow(raster, cx, cy, rx, ry, [r, g, b], strength, levels = 20) {
    const x0 = Math.max(0, Math.floor(cx - rx));
    const x1 = Math.min(raster.w - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(raster.h - 1, Math.ceil(cy + ry));
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const dx = (x - cx) / rx;
            const dy = (y - cy) / ry;
            const d2 = dx * dx + dy * dy;
            if (d2 >= 1) continue;
            const k = (1 - d2) ** 2 * strength;
            const i = y * raster.w + x;
            const [cr, cg, cb] = unpack(raster.data[i]);
            raster.data[i] = pack(
                step(cr + r * k, levels, x, y),
                step(cg + g * k, levels, x, y),
                step(cb + b * k, levels, x, y),
            );
        }
    }
}

// Draws a crisp Hubble diffraction-spike star (core + horizontal/vertical/diagonal spikes).
function drawHubbleStar(ctx, x, y, radius, core, halo, spikeLen = 0) {
    const px = Math.round(x);
    const py = Math.round(y);
    if (spikeLen > 0) {
        ctx.fillStyle = halo;
        for (let d = 1; d <= spikeLen; d++) {
            const a = (1 - d / (spikeLen + 1)) ** 1.6 * 0.72;
            ctx.globalAlpha = a;
            ctx.fillRect(px + d, py, 1, 1);
            ctx.fillRect(px - d, py, 1, 1);
            ctx.fillRect(px, py + d, 1, 1);
            ctx.fillRect(px, py - d, 1, 1);
            if (d <= spikeLen * 0.45) {
                ctx.globalAlpha = a * 0.45;
                ctx.fillRect(px + d, py + d, 1, 1);
                ctx.fillRect(px - d, py - d, 1, 1);
                ctx.fillRect(px + d, py - d, 1, 1);
                ctx.fillRect(px - d, py + d, 1, 1);
            }
        }
        ctx.globalAlpha = 1;
    }
    ctx.fillStyle = halo;
    ctx.fillRect(px - radius, py - radius + 1, radius * 2 + 1, radius * 2 - 1);
    ctx.fillRect(px - radius + 1, py - radius, radius * 2 - 1, radius * 2 + 1);
    ctx.fillStyle = core;
    ctx.fillRect(
        px - Math.max(0, radius - 1),
        py - Math.max(0, radius - 1),
        radius * 2 - 1,
        radius * 2 - 1,
    );
}

export const ACT2_BUILDERS = {
    // Level 7 — Tauri Cradle (HP Tau triple-star reflection nebula cavity, Syzygy / Comet).
    // Hollowed blue-silver cavity fanned out into warm amber-ochre dust wings, lit by three
    // young T Tauri stars arranged in a tight luminous triangle.
    tauri() {
        const bg = new Raster();
        bg.gradient(ramp(['#040714', '#081028', '#0e1836', '#16142e']));
        const nCloud = fbm(201, WIDTH, HEIGHT, 76, 4);
        const nDetail = fbm(202, WIDTH, HEIGHT, 28, 3);
        const cx = 312;
        const cy = 122;
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const dx = x - cx;
                const dy = y - cy;
                const dist = Math.hypot(dx * 0.78, dy * 1.08);
                // Hollowed cavity shell: brightest along a curved fan opening upper-left/right.
                const angle = Math.atan2(dy, dx);
                const fan = 0.55 + 0.45 * Math.cos(angle + 0.55);
                const shell = Math.exp(-(((dist - 62) / 48) ** 2)) * fan;
                const inner = Math.max(0, 1 - dist / 95) ** 1.7;
                const cloud = Math.max(0, (nCloud[i] - 0.34) * 2.2) * (0.65 + 0.35 * nDetail[i]);
                // Cool sapphire-silver reflection glow in the cavity walls.
                const blueW = Math.min(1, (shell * 0.95 + inner * 0.75) * (0.55 + 0.75 * cloud));
                // Warm golden-ochre dust wings framing the lower and outer rim (HP Tau's amber dust).
                const wingDist = Math.hypot((x - 344) * 0.65, (y - 168) * 1.15);
                const warmW =
                    Math.max(0, 1 - wingDist / 165) * Math.max(0, (nCloud[i] - 0.38) * 2.5) * 0.55;
                // Dark dust lane cutting across the lower-left foreground.
                const lane =
                    Math.max(0, 1 - Math.abs(y - (188 + (x - 180) * 0.16)) / 32) *
                    Math.max(0, (nDetail[i] - 0.42) * 2.2) *
                    0.55;
                const [cr, cg, cb] = unpack(bg.data[i]);
                const r = (cr + 72 * blueW + 175 * warmW) * (1 - lane);
                const g = (cg + 128 * blueW + 115 * warmW) * (1 - lane);
                const b = (cb + 205 * blueW + 58 * warmW) * (1 - lane);
                bg.data[i] = pack(step(r, 20, x, y), step(g, 20, x, y), step(b, 20, x, y));
            }
        }
        // Soft luminous core around the HP Tau triple-star cluster.
        addGlow(bg, cx, cy, 56, 48, [145, 198, 255], 0.55);
        addGlow(bg, cx - 10, cy - 6, 26, 24, [255, 232, 185], 0.65);

        const back = bg.toCanvas();
        const stars = [
            starLayer(211, 78, ramp(['#2c3c6c', '#4a6298'])),
            starLayer(212, 44, ramp(['#96b8e8', '#e6f0ff']), 8),
        ];
        // The three HP Tau stars (HP Tau, G2, G3) pulsing gently.
        const trio = [
            { x: cx - 10, y: cy - 6, r: 2, spike: 18, phase: 0, core: '#fff8e8', halo: '#9ad0ff' },
            {
                x: cx + 14,
                y: cy + 8,
                r: 2,
                spike: 13,
                phase: 2.1,
                core: '#ffe9b8',
                halo: '#7eb8f0',
            },
            { x: cx + 6, y: cy - 15, r: 1, spike: 9, phase: 4.2, core: '#e8f4ff', halo: '#72a8e8' },
        ];
        return {
            back,
            stars,
            paint(ctx, t, m) {
                for (const s of trio) {
                    const pulse = m ? Math.round(Math.sin(t / 1400 + s.phase) * 2) : 0;
                    drawHubbleStar(ctx, s.x, s.y, s.r, s.core, s.halo, s.spike + pulse);
                }
            },
        };
    },

    // Level 8 — Veil Filament (Cygnus Loop shockwave ribbons, Puppeteer / Missile).
    // Luminous gossamer threads of crimson-magenta, violet, and cyan-blue draped across dark space.
    veil() {
        const bg = new Raster();
        bg.gradient(ramp(['#050310', '#0c0620', '#16092c', '#120822']));
        const nWarp = fbm(221, WIDTH, HEIGHT, 52, 4);
        const nFine = fbm(222, WIDTH, HEIGHT, 20, 3);
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const w = (nWarp[i] - 0.5) * 64 + (nFine[i] - 0.5) * 18;
                // Primary sweeping shockwave arc across the upper-right to lower-center.
                const arc1 = Math.abs(
                    (y - 118) * 0.85 - Math.sin((x - 40) * 0.011) * 58 - (x - 240) * 0.22 + w,
                );
                // Secondary intertwined cyan filament.
                const arc2 = Math.abs(
                    (y - 146) * 0.9 + Math.cos((x + 20) * 0.013) * 44 - (x - 260) * 0.16 - w * 0.8,
                );
                // Delicate third upper ribbon.
                const arc3 = Math.abs(y - 54 - Math.sin(x * 0.014 + 1.1) * 26 + w * 0.55);

                const rib1 = Math.exp(-((arc1 / 12) ** 2)) * (0.55 + 0.6 * nFine[i]);
                const rib1Core = Math.exp(-((arc1 / 3.2) ** 2)) * (0.4 + 0.6 * nFine[i]);
                const rib2 = Math.exp(-((arc2 / 14) ** 2)) * (0.5 + 0.55 * nWarp[i]);
                const rib2Core = Math.exp(-((arc2 / 3.5) ** 2)) * (0.35 + 0.65 * nFine[i]);
                const rib3 = Math.exp(-((arc3 / 10) ** 2)) * 0.55;

                // Weight slightly toward right & top so left spawn lane stays readable.
                const side = 0.45 + 0.55 * Math.min(1, x / 280);
                const [cr, cg, cb] = unpack(bg.data[i]);
                const r = cr + (165 * rib1 + 210 * rib1Core + 35 * rib2 + 120 * rib3) * side;
                const g =
                    cg +
                    (36 * rib1 + 88 * rib1Core + 135 * rib2 + 195 * rib2Core + 35 * rib3) * side;
                const b =
                    cb +
                    (115 * rib1 + 165 * rib1Core + 190 * rib2 + 230 * rib2Core + 150 * rib3) * side;
                bg.data[i] = pack(step(r, 20, x, y), step(g, 20, x, y), step(b, 20, x, y));
            }
        }
        const back = bg.toCanvas();
        const stars = [
            starLayer(225, 72, ramp(['#342654', '#584080'])),
            starLayer(226, 40, ramp(['#b69ce8', '#f2e6ff']), 7),
        ];
        return {
            back,
            stars,
            paint(ctx, t, m) {
                // Subtle shimmering knots along the shockwave filaments.
                const phase = m ? Math.sin(t / 1600) * 0.2 + 0.8 : 0.8;
                ctx.globalAlpha = phase * 0.55;
                drawHubbleStar(ctx, 356, 132, 1, '#fff0f8', '#ff88c8', 8);
                drawHubbleStar(ctx, 294, 178, 1, '#e8fcff', '#6cd8ff', 7);
                ctx.globalAlpha = 1;
            },
        };
    },

    // Level 9 — Mystic Pillar (Carina Nebula "Mystic Mountain", Reckoner / Cluster).
    // Sculpted towering cosmic dust pillar rising from the lower right, backlit by glowing
    // golden-amber photo-evaporation rims, turquoise ionized nebula haze, and Herbig-Haro jets.
    mystic() {
        const bg = new Raster();
        bg.gradient(ramp(['#061420', '#0c2434', '#183644', '#262432']));
        const nSky = fbm(231, WIDTH, HEIGHT, 68, 4);
        const nPillar = fbm(232, WIDTH, HEIGHT, 26, 4);
        // Backlit turquoise-blue and warm ochre Carina Nebula sky behind the pillar.
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const cloud = Math.max(0, (nSky[i] - 0.34) * 2.1);
                const warmSky = Math.max(0, 1 - Math.hypot((x - 340) / 190, (y - 60) / 140));
                const [cr, cg, cb] = unpack(bg.data[i]);
                const r = cr + 26 * cloud + 128 * warmSky * (0.45 + 0.55 * cloud);
                const g = cg + 84 * cloud + 88 * warmSky * (0.45 + 0.55 * cloud);
                const b = cb + 106 * cloud + 44 * warmSky * (0.45 + 0.55 * cloud);
                bg.data[i] = pack(step(r, 20, x, y), step(g, 20, x, y), step(b, 20, x, y));
            }
        }
        // Bright stellar wind bloom from hot off-screen stars above the pillar's peaks.
        addGlow(bg, 320, 38, 130, 82, [255, 205, 135], 0.42);
        addGlow(bg, 155, 58, 110, 74, [95, 195, 225], 0.32);

        // Sculpted Mystic Mountain pillar silhouette rising from the lower right with tapered peaks.
        const pillar = new Raster();
        const peakX = 338;
        const subPeakX = 414;
        const leftShoulderX = 248;
        // Signed distance to a tapered spire that starts at `topY` and widens downward.
        const spireSdf = (x, y, cx, topY, topR, slope, wobble) => {
            if (y < topY) return Math.hypot(x - cx, (y - topY) * 1.35) - (topR + wobble * 0.35);
            const t = (y - topY) / (HEIGHT - topY);
            const half = topR + t * slope + Math.sin(y * 0.08) * 9 + wobble;
            return Math.abs(x - cx) - half;
        };
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const n = (nPillar[i] - 0.5) * 32;
                const dMain = spireSdf(x, y, peakX + Math.sin(y * 0.03) * 8, 66, 12, 92, n * 0.65);
                const dSub = spireSdf(x, y, subPeakX, 118, 10, 66, n * 0.5);
                const dLeft = spireSdf(x, y, leftShoulderX, 178, 14, 96, n * 0.55);
                // Low cosmic dust base across the lower right half.
                const dBase = 244 + Math.sin(x * 0.025) * 10 + n * 0.45 - y;

                const sdf = Math.min(dMain, dSub, dLeft, Math.max(dBase, 140 - x));
                if (sdf > 7) continue;
                if (sdf > 0) {
                    // Photo-evaporating glowing mist rim right outside the dust pillar.
                    const rim = (1 - sdf / 7) ** 1.5;
                    if (rim * 0.85 > bayer(x, y)) {
                        pillar.put(
                            x,
                            y,
                            pack(
                                step(235 * rim + 40, 14, x, y),
                                step(172 * rim + 50, 14, x, y),
                                step(96 * rim + 60, 14, x, y),
                            ),
                        );
                    }
                    continue;
                }
                // Inside the pillar: luminous gold/amber rim near the boundary, rich dark crimson-umber core.
                const depth = Math.min(1, -sdf / 22);
                const topLit = Math.max(0, 1 - (y - 54) / 145) * (1 - depth * 0.72);
                const edgeRim = (1 - depth) ** 2.6;
                const tex = (nPillar[i] - 0.5) * 0.42;
                const r = 30 + 48 * (1 - depth) + 180 * edgeRim + 62 * topLit + 36 * tex;
                const g = 16 + 24 * (1 - depth) + 122 * edgeRim + 40 * topLit + 20 * tex;
                const b = 20 + 18 * (1 - depth) + 60 * edgeRim + 18 * topLit + 14 * tex;
                pillar.put(x, y, pack(step(r, 16, x, y), step(g, 16, x, y), step(b, 16, x, y)));
            }
        }
        const base = pillar.toCanvas();
        const back = bg.toCanvas();
        const stars = [
            starLayer(235, 62, ramp(['#3a6478', '#5c90a4'])),
            starLayer(236, 36, ramp(['#ffe2b4', '#fff6e4']), 7),
        ];
        return {
            back,
            base,
            stars,
            paint(ctx, t, m) {
                ctx.drawImage(base, 0, 0);
                // Twin Herbig-Haro star-birth jets piercing out from the summit of Mystic Mountain.
                const shimmer = m ? 0.75 + 0.25 * Math.sin(t / 1100) : 0.85;
                ctx.save();
                ctx.globalAlpha = 0.65 * shimmer;
                for (let k = 0; k < 56; k++) {
                    const fade = 1 - k / 56;
                    ctx.fillStyle = k < 14 ? '#fff4d4' : '#f2aa68';
                    ctx.globalAlpha = fade * 0.7 * shimmer;
                    // Left jet
                    ctx.fillRect(Math.round(326 - k * 1.15), Math.round(62 - k * 0.34), 2, 1);
                    // Right jet
                    ctx.fillRect(Math.round(350 + k * 1.05), Math.round(66 + k * 0.24), 2, 1);
                }
                ctx.restore();
                drawHubbleStar(ctx, 338, 63, 1, '#fff8e2', '#ffc678', 7);
            },
        };
    },

    // Level 10 — Crab Remnant (M1 Crab Nebula, Ironclad / Iron).
    // Tangled cage of rust-copper and iron-gold supernova filaments around an electric steel-blue
    // synchrotron pulsar wind nebula.
    crab() {
        const bg = new Raster();
        bg.gradient(ramp(['#050812', '#0b1022', '#13182e', '#0c1020']));
        const nWeb = fbm(241, WIDTH, HEIGHT, 36, 4);
        const nCore = fbm(242, WIDTH, HEIGHT, 54, 3);
        const cx = 326;
        const cy = 136;
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const dx = (x - cx) / 145;
                const dy = (y - cy) / 96;
                const r2 = dx * dx + dy * dy;
                const env = Math.max(0, 1 - r2);
                if (env <= 0) continue;
                // Electric blue-white synchrotron core.
                const core = env ** 1.8 * (0.55 + 0.55 * nCore[i]);
                // Ridged supernova filament cage (sharp bright tendrils where noise crosses 0.5).
                const ridge = Math.max(0, 1 - Math.abs(nWeb[i] - 0.5) * 9.5);
                const fil = ridge * ridge * Math.min(1, env * 1.9);
                const [cr, cg, cb] = unpack(bg.data[i]);
                const r = cr + 58 * core + 195 * fil;
                const g = cg + 115 * core + 110 * fil;
                const b = cb + 195 * core + 62 * fil;
                bg.data[i] = pack(step(r, 20, x, y), step(g, 20, x, y), step(b, 20, x, y));
            }
        }
        addGlow(bg, cx, cy, 42, 32, [155, 215, 255], 0.55);
        const back = bg.toCanvas();
        const stars = [
            starLayer(245, 70, ramp(['#2c3858', '#4a5c84'])),
            starLayer(246, 38, ramp(['#a8c4e4', '#e8f0ff']), 6),
        ];
        return {
            back,
            stars,
            paint(ctx, t, m) {
                // Pulsar heart + faint synchrotron wisps pulsing at the center of the Crab Nebula.
                const pulse = m ? Math.round(Math.sin(t / 900) * 2) : 0;
                drawHubbleStar(ctx, cx, cy, 2, '#f0faff', '#7ec8ff', 14 + pulse);
            },
        };
    },

    // Level 11 — Dark Lagoon (Horsehead / Barnard 68 dark nebula, Umbra / Mine).
    // Brooding twilight-indigo and rose-violet emission backdrop bisected by a dramatic
    // pitch-black dust cloud silhouette with pale silver-magenta rim light.
    lagoon() {
        const bg = new Raster();
        bg.gradient(ramp(['#060412', '#120822', '#260e34', '#38143c']));
        const nEmit = fbm(251, WIDTH, HEIGHT, 64, 4);
        const nEdge = fbm(252, WIDTH, HEIGHT, 24, 4);
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                // Luminous emission veil across the upper half.
                const topBand = Math.max(0, 1 - y / 210);
                const emit = Math.max(0, (nEmit[i] - 0.34) * 2.2) * topBand;
                // Horizontal ionized curtain ridges.
                const streak = (0.5 + 0.5 * Math.sin(y * 0.14 + nEmit[i] * 5)) * topBand * 0.35;
                const [cr, cg, cb] = unpack(bg.data[i]);
                const r = cr + 130 * emit + 68 * streak;
                const g = cg + 38 * emit + 24 * streak;
                const b = cb + 118 * emit + 78 * streak;
                bg.data[i] = pack(step(r, 20, x, y), step(g, 20, x, y), step(b, 20, x, y));
            }
        }
        addGlow(bg, 110, 44, 150, 88, [185, 115, 220], 0.28);

        // Dark silhouetted dust wall + billowing dark nebula promontory with soft dithered rim.
        const dark = new Raster();
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const n = (nEdge[i] - 0.5) * 34;
                const dRidge = 196 + Math.sin(x * 0.016 + 0.4) * 16 + n * 0.65 - y;
                const headCx = 334 - Math.max(0, 195 - y) * 0.16;
                const dHead = Math.hypot((x - headCx) / 40, (y - 118) / 46) * 40 - (40 + n * 0.55);
                const dNeck =
                    y < 122
                        ? 999
                        : Math.abs(x - (344 + (y - 122) * 0.12)) -
                          (24 + (y - 122) * 0.34 + n * 0.45);
                const sdf = Math.min(dRidge, dHead, dNeck);
                if (sdf > 6) continue;
                if (sdf > 0) {
                    // Subtle dithered rose-violet backscatter mist outside the dark cloud.
                    const rim = (1 - sdf / 6) ** 1.6;
                    if (rim * 0.65 > bayer(x, y)) {
                        dark.put(
                            x,
                            y,
                            pack(
                                step(138 * rim + 20, 14, x, y),
                                step(56 * rim + 14, 14, x, y),
                                step(152 * rim + 32, 14, x, y),
                            ),
                        );
                    }
                    continue;
                }
                const depth = Math.min(1, -sdf / 16);
                const edgeRim = (1 - depth) ** 3.0;
                const r = 8 + 72 * edgeRim + n * 0.12;
                const g = 5 + 32 * edgeRim;
                const b = 15 + 88 * edgeRim + n * 0.15;
                dark.put(x, y, pack(step(r, 14, x, y), step(g, 14, x, y), step(b, 14, x, y)));
            }
        }
        const base = dark.toCanvas();
        const back = bg.toCanvas();
        const stars = [
            starLayer(255, 68, ramp(['#3e2858', '#68488c'])),
            starLayer(256, 36, ramp(['#e4b8f0', '#fff0ff']), 6),
        ];
        return {
            back,
            base,
            stars,
            paint(ctx) {
                ctx.drawImage(base, 0, 0);
            },
        };
    },

    // Level 12 — Einstein Ring (Hubble gravitational lens, Arbiter / Magnet).
    // Deep abyssal space warped by a luminous golden-blue lensed Einstein ring and smeared
    // background galaxy arcs around a radiant central quasar.
    einstein() {
        const cx = 316;
        const cy = 132;
        const bg = new Raster();
        bg.gradient(ramp(['#03040c', '#070918', '#0d0c24', '#080716']));
        const nDeep = fbm(261, WIDTH, HEIGHT, 70, 3);
        const nRing = fbm(262, WIDTH, HEIGHT, 18, 3);
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const i = y * WIDTH + x;
                const dx = x - cx;
                const dy = y - cy;
                const dist = Math.hypot(dx, dy);
                const angle = Math.atan2(dy, dx);
                // Deep subtle indigo cosmos.
                const veil = Math.max(0, (nDeep[i] - 0.44) * 1.8) * 0.45;
                // Primary golden-blue Einstein ring (radius ~54 px) with four lensed quasar knots.
                const ringBand = Math.exp(-(((dist - 54) / 4.2) ** 2));
                const knot = 0.55 + 0.45 * Math.cos(angle * 4 - 0.6) ** 2 + 0.25 * (nRing[i] - 0.5);
                const ring = ringBand * knot;
                // Outer fainter blue-violet lensed galaxy arcs (radius ~86 px, broken into arcs).
                const arcMask = Math.max(0, Math.sin(angle * 2 + 0.9) - 0.25) * 1.3;
                const outerArc = Math.exp(-(((dist - 86) / 3.4) ** 2)) * arcMask;
                // Soft golden elliptical halo of the foreground lensing galaxy at the center.
                const coreDist = Math.hypot(dx * 0.85, dy * 1.15);
                const coreHalo = Math.exp(-((coreDist / 24) ** 1.6)) * 0.95;

                const [cr, cg, cb] = unpack(bg.data[i]);
                const r = cr + 36 * veil + 175 * ring + 78 * outerArc + 235 * coreHalo;
                const g = cg + 38 * veil + 185 * ring + 135 * outerArc + 195 * coreHalo;
                const b = cb + 84 * veil + 245 * ring + 225 * outerArc + 125 * coreHalo;
                bg.data[i] = pack(step(r, 20, x, y), step(g, 20, x, y), step(b, 20, x, y));
            }
        }
        const back = bg.toCanvas();
        const stars = [
            starLayer(265, 64, ramp(['#262c52', '#444e82'])),
            starLayer(266, 36, ramp(['#c8d4f8', '#fff4d8']), 8),
        ];
        // Tiny lensed starlets gliding slowly along the outer Einstein arc.
        const next = rand(268);
        const arcs = Array.from({ length: 8 }, () => ({
            r: 53 + (next() - 0.5) * 5,
            a: next() * Math.PI * 2,
            speed: (0.015 + next() * 0.015) * (next() > 0.5 ? 1 : -1),
            colour: next() > 0.45 ? '#9ed4ff' : '#ffe4a8',
        }));
        return {
            back,
            stars,
            paint(ctx, t, m) {
                const pulse = m ? Math.round(Math.sin(t / 1300) * 2) : 0;
                drawHubbleStar(ctx, cx, cy, 2, '#fffaf0', '#ffd280', 14 + pulse);
                for (const p of arcs) {
                    const a = p.a + (m ? (t / 1000) * p.speed : 0);
                    const x = Math.round(cx + Math.cos(a) * p.r);
                    const y = Math.round(cy + Math.sin(a) * p.r);
                    ctx.fillStyle = p.colour;
                    ctx.fillRect(x, y, 2, 1);
                }
            },
        };
    },
};
