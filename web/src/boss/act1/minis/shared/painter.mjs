// The minis' painters (nextSteps.md P4.6): each borrows its boss's new motion or tell. The
// Picket's eye follows you and narrows before it fires; the Shardling's blades orbit on a
// tilting ring; the Cinderling is a small furnace golem that heats up and vents; the Gunnery
// banks as it moves, an engine trail left behind it. (The Moonjelly's pulse swim is drawn
// with the Tidecaller's, in tidecaller/painter.mjs.)
import { pixelGlow as glow } from '../../../../render/fx.mjs';
import { S } from '../../../../runtime/scene-layout.mjs';
import { dottedOrbit, px, TAU } from '../../../render/draw-kit.mjs';

export const picket = (b) => {
    const { ctx, art, scene, x, y, aux, alpha, A } = b;
    const open = aux[A.open],
        busy = aux[A.busy] > 0.5;
    const frame = Math.round(open * 2);
    b.frame(`picket-${frame}`);
    // Its eye, inside the gate, rolled toward the pilot; narrowed while it is about to fire.
    const gx = scene[S.SHIP_X] - x,
        gy = scene[S.SHIP_Y] - y,
        d = Math.hypot(gx, gy) || 1;
    const mood = busy && open < 0.5 ? 'narrow' : open > 0.5 ? 'wide' : 'calm';
    // Only what shows between the shutters: their inner edges sit 2 + 15·open px either side
    // of the centre in the sprite (boss_sprites.picket_gate), so a shut gate hides the eye.
    const gap = 2 + frame * 7.5;
    if (frame === 0) {
        b.overlay('picket');
        return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(Math.round(x), Math.round(y), 22, 0, TAU);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(Math.round(x) - 30, Math.round(y - gap), 60, Math.round(gap * 2));
    ctx.clip();
    ctx.translate(Math.round(x + (gx / d) * 5), Math.round(y + (gy / d) * 5));
    ctx.scale(0.52, 0.52);
    art.draw(ctx, 'frontier', `sentinel-eye-${mood}`, 0, 0, { alpha });
    ctx.restore();
    b.overlay('picket');
    if (open > 0.5) glow(ctx, x, y, 28, '255,200,120', 0.35);
};

export const shardling = (b) => {
    const { ctx, art, x, y, aux, alpha, state, A } = b;
    const tilt = aux[A.tilt],
        axis = aux[A.axis];
    dottedOrbit(ctx, x, y, 46, 46 * Math.cos(tilt), axis, '#6a52c0');
    const c = Math.cos(axis),
        s = Math.sin(axis);
    const blades = [0, 1, 2].map((k) => {
        const a = aux[A.spin] + (k * TAU) / 3,
            bx = Math.cos(a) * 46,
            by = Math.sin(a) * 46 * Math.cos(tilt);
        return { x: x + bx * c - by * s, y: y + bx * s + by * c, z: Math.sin(a) };
    });
    const draw = (bl) =>
        art.draw(
            ctx,
            'violet',
            `blade-inner-${((Math.round(Math.atan2(bl.y - y, bl.x - x) / (Math.PI / 8)) % 16) + 16) % 16}`,
            bl.x,
            bl.y,
            { alpha: bl.z < 0 ? alpha * 0.55 : alpha },
        );
    blades.filter((bl) => bl.z < 0).forEach(draw);
    b.frame(`shardling-${state.attack ? 1 : 0}`);
    b.overlay('shardling');
    blades.filter((bl) => bl.z >= 0).forEach(draw);
};

// The Gunnery banks with its climb and dive, and leaves an engine trail in space behind it.
const wake = [];
let gunLast = 0,
    gunY = 0,
    gunRoll = 0;
export const gunnery = (b) => {
    const { ctx, art, sheet, x, y, time, aux, alpha, flash, A } = b;
    if (time < gunLast || time - gunLast > 500) {
        wake.length = 0;
        gunY = y;
    }
    const dt = Math.max(1, time - gunLast);
    gunLast = time;
    const vy = (y - gunY) / dt; // px per ms
    gunY = y;
    gunRoll += (Math.max(-0.2, Math.min(0.2, vy * 1.2)) - gunRoll) * 0.1;
    const c = Math.cos(gunRoll),
        s = Math.sin(gunRoll);
    const nozzle = [x + 96 * c, y + 96 * s + 2];
    wake.push([...nozzle, time]);
    while (wake.length && time - wake[0][2] > 700) wake.shift();
    for (const [wx, wy, t] of wake) {
        const age = time - t,
            u = age / 700,
            X = wx + age * 0.15;
        if (X > 482) continue;
        ctx.globalAlpha = (1 - u) * alpha;
        ctx.fillStyle = u < 0.2 ? '#ffffff' : '#ffb070';
        px(ctx, X - 1, wy - 1, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(gunRoll);
    art.draw(ctx, sheet, aux[A.firing] > 0.5 ? 'gunnery-1' : 'gunnery-0', 0, 0, { alpha, flash });
    ctx.restore();
    b.overlay('gunnery');
    glow(ctx, ...nozzle, 12, '255,170,90', 0.7);
    glow(ctx, x + 68, y, 18, '255,120,80', 0.2 + (aux[A.firing] ? 0.3 : 0));
};

// Kindle (Wave 13 Ember Wastes mini-boss, S10.2): molten spirit heart, flickering fire mane,
// and 3 orbiting basalt armor plates that flare outward after every attack.
export const kindle = (b) => {
    const { ctx, x, time, aux, alpha, flash, A } = b;
    const orbit = aux[A.orbit] || time * 0.0028;
    const open = aux[A.open] || 0;
    const y = b.y + Math.round(Math.sin(time / 240) * 3);
    const phase = time * 0.006;
    ctx.save();
    ctx.globalAlpha = alpha;
    glow(ctx, x, y, 42, '255,118,32', 0.42 + 0.2 * open);
    // Flickering flame mane streaming right
    const bands = ['#fffae0', '#ffd060', '#f48622', '#c64016', '#7a1a12'];
    for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const len = 14 + 8 * Math.sin(phase * 1.4 + k * 1.3);
        const mx = x + Math.cos(a) * 9 + 10;
        const my = y + Math.sin(a) * 12;
        for (let s = 0; s < len; s += 2) {
            const u = s / len;
            ctx.fillStyle = bands[Math.min(4, Math.floor(u * 5))];
            px(ctx, mx + s, my - u * 7 + Math.sin(phase * 2 + s * 0.25 + k) * 2.5, 2, 2);
        }
    }
    // Molten spirit heart
    const circle = (cx, cy, r, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
        ctx.fill();
    };
    circle(x, y, 20, '#140608');
    circle(x, y, 18, flash > 0.3 ? '#ffffff' : '#a82a14');
    circle(x, y, 14, flash > 0.3 ? '#ffffff' : '#f48622');
    circle(x, y, 9 + open * 3, '#ffd456');
    circle(x, y, 5 + open * 2, '#fff8d2');
    // Fierce glowing fox-spirit eyes facing left
    ctx.fillStyle = '#140608';
    px(ctx, x - 10, y - 5, 4, 3);
    px(ctx, x - 3, y - 5, 4, 3);
    ctx.fillStyle = '#fffad7';
    px(ctx, x - 9, y - 4, 2, 2);
    px(ctx, x - 2, y - 4, 2, 2);
    // 3 orbiting volcanic basalt plates with glowing magma cracks
    const orbitR = 26 + open * 16;
    for (let i = 0; i < 3; i++) {
        const a = orbit + (i * Math.PI * 2) / 3;
        const bx = x + Math.cos(a) * orbitR;
        const by = y + Math.sin(a) * orbitR;
        circle(bx, by, 10, '#140608');
        circle(bx, by, 8, '#381818');
        circle(bx - 2, by - 2, 5, '#60241a');
        ctx.fillStyle = '#ffa838';
        px(ctx, bx - 4, by, 8, 2);
        ctx.fillStyle = '#fff0b4';
        px(ctx, bx - 1, by, 2, 2);
    }
    ctx.restore();
};

// Solstice (Wave 28 The Rift mini-boss, S10.3): Dyson Sphere around a Quasi-Star —
// central black-hole singularity, blazing accretion ring, turbulent amber-to-violet
// plasma envelope, 6 sliding brass-and-navy collector petals, and 2 Key-Star siphon nodes.
export const solstice = (b) => {
    const { ctx, x, time, aux, parts, alpha, flash, A } = b;
    const phase = aux[A.phase] || time * 0.0018;
    const cracked = aux[A.cracked] || 0;
    const y = b.y + Math.round(Math.sin(time / 340) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    glow(ctx, x, y, cracked > 0.3 ? 62 : 52, '255,168,86', 0.32 + 0.2 * cracked);
    glow(ctx, x, y, 40, '180,110,255', 0.25);

    const circle = (cx, cy, r, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
        ctx.fill();
    };
    // Quasi-Star envelope + central black-hole singularity
    const starR = 26 + cracked * 4;
    circle(x, y, starR, '#70266c');
    circle(x, y, starR * 0.84, '#bc4262');
    circle(x, y, starR * 0.68, '#f28440');
    circle(x, y, starR * 0.52, flash > 0.3 ? '#ffffff' : '#ffd476');
    circle(x, y, 10 + cracked * 2, '#ffefc8');
    circle(x, y, 7 + cracked * 1.5, '#08040e');

    // Tilted relativistic accretion disk
    ctx.strokeStyle = 'rgba(255, 224, 160, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), 33, 7, 0.28, 0, Math.PI * 2);
    ctx.stroke();

    // 6 interlocking Dyson Sphere collector petals (slide apart when cracked)
    const shellR = 37 + cracked * 9;
    const gap = 0.14 + cracked * 0.26;
    for (let s = 0; s < 6; s++) {
        const a0 = phase * 0.6 + (s * Math.PI * 2) / 6 + gap;
        const a1 = phase * 0.6 + ((s + 1) * Math.PI * 2) / 6 - gap;
        ctx.strokeStyle = '#100a1a';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(Math.round(x), Math.round(y), shellR, a0, a1);
        ctx.stroke();
        ctx.strokeStyle = '#202e62';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(Math.round(x), Math.round(y), shellR, a0, a1);
        ctx.stroke();
        ctx.strokeStyle = '#f8c660';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(Math.round(x), Math.round(y), shellR + 2, a0, a1);
        ctx.stroke();
        const amid = (a0 + a1) / 2;
        const sx = x + Math.cos(amid) * (shellR + 6);
        const sy = y + Math.sin(amid) * (shellR + 6);
        ctx.fillStyle = '#ffe08c';
        px(ctx, sx - 1, sy - 1, 3, 3);
    }

    // Orbiting Key-Star siphon nodes (live parts[0..1])
    for (const p of parts) {
        if (p.kind !== 4) continue; // PART.star
        ctx.strokeStyle = 'rgba(130, 200, 255, 0.6)';
        ctx.lineWidth = 1;
        const ang = Math.atan2(p.y - y, p.x - x);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * shellR, y + Math.sin(ang) * shellR);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        glow(ctx, p.x, p.y, 13, '255,214,120', 0.72);
        circle(p.x, p.y, 5, '#100a1a');
        ctx.fillStyle = '#ffe082';
        px(ctx, p.x - 6, p.y - 1, 13, 2);
        px(ctx, p.x - 1, p.y - 6, 2, 13);
        ctx.fillStyle = '#ffffff';
        px(ctx, p.x - 2, p.y - 2, 4, 4);
    }
    ctx.restore();
};
