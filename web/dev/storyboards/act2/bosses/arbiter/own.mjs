// The Arbiter's own tiles: movement, the weak point, the faces, its attacks by phase, the
// phase 3 split, the final verdict and the death. Each is draw(ctx, t, now) on a loop.

import {
    PILOT,
    H,
    TAU,
    RGB,
    SHOT,
    HALO_R,
    ease,
    lerp,
    span,
    during,
    glow,
    disc,
    dotted,
    dottedRing,
    figureAt,
    point,
    seat,
    colossus,
    floatingHead,
    FACE,
    pilot,
    label,
    lane,
    aimLine,
    along,
} from './kit.mjs';

const CY = 135;
const toPilot = (x, y, py = PILOT.y) => Math.atan2(py - y, PILOT.x - x);

// The pilot's bolts toward a target; `hit` draws what happens where they land.
function bolts(ctx, t, tx, ty, hit, { every = 180, from = 0, to = Infinity } = {}) {
    const travel = 520;
    for (let k = Math.floor(from / every); k * every < Math.min(t, to); k++) {
        const age = t - k * every;
        if (age < 0) continue;
        if (age < travel) {
            const u = age / travel;
            ctx.fillStyle = '#9fe8ff';
            ctx.fillRect(
                Math.round(lerp(PILOT.x + 10, tx, u)),
                Math.round(lerp(PILOT.y, ty, u)) - 1,
                5,
                2,
            );
        } else if (age < travel + 120) hit(tx, ty, k);
    }
}
const goldSpark = (ctx) => (x, y) => {
    ctx.fillStyle = '#ffd36a';
    for (const [dx, dy] of [
        [-2, -2],
        [2, -2],
        [-2, 2],
        [2, 2],
        [0, 0],
    ])
        ctx.fillRect(x + dx, y + dy, 1, 1);
};
const hurtFlash = (ctx) => (x, y) => glow(ctx, x, y, 6, RGB.white, 0.9);

// ---------------------------------------------------------------- movement and weak point
function movement(ctx, t, now) {
    // hold, step to the pilot's row, lean in, rise out for a summon, come back down
    let cy = CY,
        dx = 0,
        name = 'HOLD';
    if (t < 1200) name = 'HOLD';
    else if (t < 2400) {
        cy = lerp(CY, PILOT.y + 10, ease(span(t, 1200, 2200)));
        name = 'STEP TO YOUR ROW';
    } else if (t < 4600) {
        cy = PILOT.y + 10;
        dx = -30 * Math.sin(Math.PI * span(t, 2400, 4600));
        name = 'LEAN IN';
    } else if (t < 6400) {
        cy = lerp(PILOT.y + 10, -80, ease(span(t, 4800, 6000)));
        name = 'RISE (SUMMON)';
    } else {
        cy = lerp(H + 90, CY, ease(span(t, 6400, 7800)));
        name = 'DESCEND';
    }
    colossus(ctx, figureAt(cy, dx), { time: now });
    pilot(ctx, now);
    label(ctx, name);
}

const WEAK = [
    ['gavel', 'GAVEL ATTACKS: AT THE GAVEL'],
    ['heavy', 'SCALES ATTACKS: IN THE HEAVY PAN'],
    ['halo', 'HALO ATTACKS: AT THE HUB'],
    ['chest', 'ITS OWN: THE CHEST'],
];
function weakPoint(ctx, t, now) {
    const step = 2250,
        k = Math.floor(t / step) % WEAK.length,
        u = t % step;
    const twitch = u < 600 ? span(u, 0, 600) : 0,
        open = u >= 600 && u < 2100 ? 1 : 0,
        left = 1 - span(u, 600, 2100);
    // it slows to 0.6× while open
    const cy = CY + Math.sin(now / (open ? 1300 : 780)) * 10;
    const fig = figureAt(cy);
    colossus(ctx, fig, {
        rim: open ? '#ff5aa0' : null,
        weak: { at: WEAK[k][0], twitch, open, left },
        time: now,
    });
    const [wx, wy] = point(fig, WEAK[k][0]);
    if (open) bolts(ctx, u - 600, wx, wy, hurtFlash(ctx), { to: 1500 });
    else bolts(ctx, u, fig.x - 24, wy, goldSpark(ctx), { to: 600 });
    pilot(ctx, now);
    label(ctx, WEAK[k][1]);
    label(
        ctx,
        open ? 'OPEN: RIM PINK, SLOWED' : 'SHUT: ARMOURED SKIN BLOCKS (GOLD SPARK)',
        8,
        262,
        '#8fa0d8',
    );
}

const FACES = [
    ['WRATH FACES YOU: 1.2× DAMAGE', hurtFlash],
    ['LAW FACES YOU: NORMAL DAMAGE', hurtFlash],
    ['MERCY FACES YOU: NO DAMAGE, ADDS CONTEMPT', goldSpark],
];
function faces(ctx, t, now) {
    const fig = figureAt(CY + Math.sin(now / 900) * 6);
    colossus(ctx, fig, { time: now });
    const f = fig.front;
    const [x, y] = point(fig, FACE[f]);
    bolts(ctx, t, x, y, FACES[f][1](ctx), { every: 220 });
    pilot(ctx, now);
    label(ctx, FACES[f][0]);
    label(
        ctx,
        'THE HEAD TURNS AND SPINS UNPREDICTABLY; THE FRONT FACE WEARS ITS COLOUR',
        8,
        262,
        '#8fa0d8',
    );
}

// ---------------------------------------------------------------- phase 1
function gavelStrike(ctx, t, now) {
    const fig = figureAt(CY);
    const raise = span(t, 0, 900);
    const swing = t < 900 ? 0 : t < 1050 ? span(t, 900, 1050) : 1 - span(t, 1800, 2600);
    colossus(ctx, fig, { gather: { gavel: raise * (t < 900 ? 1 : 0) }, gavel: swing, time: now });
    const X = 150,
        Y = PILOT.y;
    lane(ctx, X, 0, Math.PI / 2, H, 10, '#ffd36a', {
        warn: raise,
        live: during(t, 900, 1150) ? 1 : 0,
    });
    if (t >= 900) {
        const age = t - 900;
        if (age < 900) {
            dottedRing(ctx, X, Y, 6 + age * 0.09, '#ffd36a', 56);
            glow(ctx, X, Y, 14, RGB.gold, 1 - age / 900);
        } else if (age < 2600) {
            // the ring splits into twelve embers that fly on outward
            const r = 6 + 900 * 0.09 + (age - 900) * 0.07;
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * TAU + 0.13;
                SHOT.ember(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r);
            }
        }
    }
    pilot(ctx, now);
    label(ctx, 'GAVEL STRIKE: STRIKE LINE, SHOCK RING, EMBERS');
}

function maskVolley(ctx, t, now) {
    const fig = figureAt(CY);
    const gather = {
        wrath: span(t, 0, 600) * (t < 1500 ? 1 : 0),
        law: span(t, 1500, 2100) * during(t, 1500, 2900),
        mercy: span(t, 3000, 3600) * during(t, 3000, 4800),
    };
    colossus(ctx, fig, { gather, time: now, face: t < 1500 ? 0 : t < 3000 ? 1 : 2 });
    const [wx, wy] = point(fig, 'wrath'),
        [lx, ly] = point(fig, 'law'),
        [mx, my] = point(fig, 'mercy');
    // Wrath: three slow fireballs that split into five embers
    for (let k = 0; k < 3; k++) {
        const age = t - 600 - k * 150;
        if (age < 0) continue;
        const a = toPilot(wx, wy) + (k - 1) * 0.2;
        if (age < 1200) SHOT.fireball(ctx, ...along(wx, wy, a, 0.12, age));
        else if (age < 2600) {
            const [x0, y0] = along(wx, wy, a, 0.12, 1200);
            for (let e = 0; e < 5; e++)
                SHOT.ember(ctx, ...along(x0, y0, a + (e - 2) * 0.5, 0.09, age - 1200));
        }
    }
    // Law: aim lines, then a fan of five fast needles
    if (during(t, 1500, 2100))
        for (let e = 0; e < 5; e++)
            aimLine(ctx, lx, ly, ...along(lx, ly, toPilot(lx, ly) + (e - 2) * 0.12, 1, 300));
    if (t >= 2100)
        for (let e = 0; e < 5; e++) {
            const a = toPilot(lx, ly) + (e - 2) * 0.12;
            SHOT.needle(ctx, ...along(lx, ly, a, 0.32, t - 2100), a);
        }
    // Mercy: a slow curtain of pellets, one gap
    if (t >= 3600)
        for (let e = 0; e < 9; e++) {
            if (e === 4) continue;
            const a = Math.PI + (e - 4) * 0.16;
            SHOT.pellet(ctx, ...along(mx, my, a, 0.07, t - 3600));
        }
    pilot(ctx, now);
    label(
        ctx,
        ['WRATH: FIREBALLS', 'LAW: NEEDLE FAN', 'MERCY: SLOW CURTAIN'][
            t < 1500 ? 0 : t < 3000 ? 1 : 2
        ],
    );
}

function magnetRock(ctx, x, y) {
    ctx.fillStyle = '#4a4e5a';
    disc(ctx, x, y, 6);
    ctx.fillStyle = '#c83a3a';
    ctx.fillRect(Math.round(x) - 4, Math.round(y) - 3, 3, 6);
    ctx.fillStyle = '#d8dce6';
    ctx.fillRect(Math.round(x) + 1, Math.round(y) - 3, 3, 6);
}
function scales(ctx, t, now) {
    const fig = figureAt(CY);
    colossus(ctx, fig, {
        gather: { heavy: span(t, 0, 900), light: span(t, 0, 900) * 0.5 },
        time: now,
    });
    const pull = t >= 900 && t < 4200;
    // the pull: faint chevrons drifting toward the heavy (lower) side
    if (pull)
        for (let i = 0; i < 18; i++) {
            const x = 30 + (i % 6) * 50,
                y = ((Math.floor(i / 6) * 90 + (t - 900) * 0.03) % H) + 4;
            ctx.fillStyle = 'rgba(255,200,90,0.35)';
            ctx.fillRect(x - 3, y, 1, 1);
            ctx.fillRect(x + 3, y, 1, 1);
            ctx.fillRect(x - 2, y + 1, 1, 1);
            ctx.fillRect(x + 2, y + 1, 1, 1);
            ctx.fillRect(x - 1, y + 2, 3, 1);
        }
    // magnet rocks dropped from the pans drift toward you, bent by the pull
    for (const [name, at] of [
        ['heavy', 1000],
        ['light', 1500],
        ['heavy', 2200],
    ]) {
        const age = t - at;
        if (age < 0 || age > 3200) continue;
        const [x0, y0] = point(fig, name);
        magnetRock(ctx, x0 - age * 0.085, y0 + age * 0.012 + (pull ? age * 0.006 : 0));
    }
    const drift = pull ? Math.min(14, (t - 900) * 0.006) : 0;
    pilot(ctx, now, PILOT.y + drift);
    label(ctx, 'SCALES WEIGH-IN: PULL TO THE HEAVY PAN, MAGNET ROCKS');
    label(ctx, 'NO PULL UNDER CALM FORCES', 8, 262, '#8fa0d8');
}

// ---------------------------------------------------------------- phase 2
function haloSpokes(ctx, t, now) {
    const fig = figureAt(CY);
    const spin = t * 0.0006;
    colossus(ctx, fig, { gather: { halo: span(t, 0, 900) }, time: now, haloSpin: spin });
    const [hx, hy] = point(fig, 'halo');
    const seats = [8, 9, 10]; // the seats facing you
    for (let i = 0; i < 3; i++) {
        const [sx, sy] = seat(fig, seats[i]);
        glow(ctx, sx, sy, 6, RGB.gold, span(t, 0, 900));
        const base = Math.PI + (i - 1) * 0.42;
        const sweep = t < 900 ? 0 : Math.sin(span(t, 900, 3300) * Math.PI) * 0.17;
        const a = base + sweep;
        if (t < 900) dotted(ctx, sx, sy, base, 420, '#b07448', 5);
        else if (t < 3300) lane(ctx, sx, sy, a, 420, 5, '#ffd36a', { live: 1 });
    }
    glow(ctx, hx, hy, 8, RGB.gold, 0.5);
    pilot(ctx, now);
    label(ctx, 'HALO SPOKES: THREE BEAMS SWEEP 20°');
}

const WORDS = ['GUILTY', 'BY', 'ORDER', 'OF', 'THE', 'COURT'];
function sentence(ctx, t, now) {
    const fig = figureAt(CY);
    colossus(ctx, fig, { gather: { law: span(t, 0, 900) }, time: now });
    // three columns of words, written top to bottom, each broken once; then they advance
    const cols = [
        { x: 300, gap: 70, at: 0 },
        { x: 300, gap: 170, at: 1100 },
        { x: 300, gap: 120, at: 2200 },
    ];
    ctx.font = '12px "Jersey 10", monospace';
    for (const c of cols) {
        const age = t - c.at;
        if (age < 0) continue;
        const written = span(age, 0, 900);
        const x = c.x - Math.max(0, age - 900) * 0.075;
        if (x < -20) continue;
        for (let i = 0; i < WORDS.length; i++) {
            const y = 16 + i * 44;
            if (y / H > written) break;
            if (Math.abs(y + 10 - c.gap) < 26) continue; // the break between words
            const live = age >= 900;
            ctx.fillStyle = live ? '#78c8ff' : 'rgba(120,200,255,0.4)';
            ctx.save();
            ctx.translate(Math.round(x), y);
            ctx.rotate(Math.PI / 2);
            ctx.fillText(WORDS[i], 0, 0);
            ctx.restore();
            if (live) {
                ctx.fillStyle = 'rgba(120,200,255,0.25)';
                ctx.fillRect(Math.round(x) - 12, y - 2, 12, 40);
            }
        }
    }
    pilot(ctx, now);
    label(ctx, 'SENTENCE LANES: WALLS OF WORDS; SLIP THROUGH THE BREAKS');
}

function contempt(ctx, t, now) {
    const fig = figureAt(CY);
    const filled = Math.min(3, Math.floor(span(t, 400, 1900) * 3.2));
    colossus(ctx, fig, { face: t < 2200 ? 2 : 1, gather: { law: span(t, 2200, 2900) }, time: now });
    const [mx, my] = point(fig, 'mercy'),
        [lx, ly] = point(fig, 'law');
    bolts(ctx, t, mx, my, goldSpark(ctx), { from: 0, to: 1500, every: 500 });
    // the contempt pips by the head
    for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < filled ? '#ff6046' : '#3a2030';
        ctx.fillRect(point(fig, 'crown')[0] - 11 + i * 8, point(fig, 'crown')[1] - 8, 6, 4);
    }
    if (t >= 2900)
        for (let e = 0; e < 10; e++) {
            const a = toPilot(lx, ly) + (e - 4.5) * 0.11;
            SHOT.needle(ctx, ...along(lx, ly, a, 0.3, t - 2900), a);
        }
    pilot(ctx, now);
    label(
        ctx,
        t < 2200 ? 'SHOOTING MERCY FILLS CONTEMPT' : 'FULL CONTEMPT: THE NEXT VOLLEY DOUBLES',
    );
}

// ---------------------------------------------------------------- phase 3, verdict, death
// A phase 3 head: one mask in its own halo, turning and spinning on its own.
const headAt = (ctx, k, x, y, now, opts) => floatingHead(ctx, k, x, y, now, opts);
function split(ctx, t, now) {
    const fig = figureAt(CY);
    const lift = span(t, 0, 1200);
    colossus(ctx, fig, { alpha: 1 - lift * 0.85, time: now, head: lift < 0.05 });
    const [hx, hy] = point(fig, 'halo');
    const home = [
        [hx - 70, 60],
        [hx - 20, 130],
        [hx - 70, 210],
    ];
    const pos = home.map(([x, y]) => [lerp(hx, x, ease(lift)), lerp(hy, y, ease(lift))]);
    // Wrath: a warned charge lane, then it dashes at you and back
    if (t > 1600) {
        const [x0, y0] = home[0];
        const a = toPilot(x0, y0);
        if (t < 2500) lane(ctx, x0, y0, a, 260, 18, '#ff6046', { warn: span(t, 1600, 2500) });
        else if (t < 3400) {
            const u = Math.sin(span(t, 2500, 3400) * Math.PI);
            pos[0] = along(x0, y0, a, 1, u * 200);
        }
    }
    // Law: a cell of two beams framing your row
    if (t > 2200 && t < 4200) {
        const [x0] = home[1];
        for (const dy of [-22, 22])
            lane(ctx, x0 - 20, PILOT.y + dy, Math.PI, 400, 4, '#78c8ff', {
                warn: span(t, 2200, 3100),
                live: t > 3100 ? 1 : 0,
            });
    }
    // Mercy: a slow curtain, and a healing cord to the others
    if (t > 3600) {
        const [x0, y0] = pos[2];
        for (let e = 0; e < 8; e++) {
            if (e === 3) continue;
            SHOT.pellet(ctx, ...along(x0, y0, Math.PI + (e - 3.5) * 0.17, 0.06, t - 3600));
        }
        for (const j of [0, 1]) {
            const [x1, y1] = pos[j];
            dotted(
                ctx,
                x0,
                y0,
                Math.atan2(y1 - y0, x1 - x0),
                Math.hypot(x1 - x0, y1 - y0),
                '#ffd36a',
                3,
            );
        }
    }
    for (let k = 0; k < 3; k++) headAt(ctx, k, pos[k][0], pos[k][1], now);
    pilot(ctx, now);
    label(
        ctx,
        t < 1400
            ? 'PHASE 3: THE MASKS LIFT OUT'
            : t < 3600
              ? 'WRATH CHARGES; LAW BUILDS A CELL'
              : 'MERCY HEALS THE OTHERS UNTIL ITS SEAL BREAKS',
    );
}

function verdict(ctx, t, now) {
    const cx = 300,
        cy = CY;
    // the gavel-shaped void the chest singularity becomes
    const grow = span(t, 0, 900);
    glow(ctx, cx, cy, 30 * grow + 4, RGB.void, 0.8);
    ctx.fillStyle = '#05020c';
    ctx.fillRect(cx - 14 * grow, cy - 7 * grow, 28 * grow, 14 * grow); // gavel head
    ctx.fillRect(cx - 2 * grow, cy, 4 * grow, 22 * grow); // handle
    ctx.strokeStyle = '#b49cff';
    ctx.strokeRect(cx - 14 * grow - 0.5, cy - 7 * grow - 0.5, 28 * grow + 1, 14 * grow + 1);
    dottedRing(ctx, cx, cy, 28, '#b49cff', 48, now * 0.002);
    headAt(ctx, 1, 400, 70, now, { rim: '#ff5aa0' });
    // your shots are swallowed inside 28 px
    bolts(ctx, t, cx, cy, () => {}, { from: 600, every: 260 });
    // the pull, toward the void
    if (t > 900)
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU + now * 0.0004;
            const r = 120 - ((now * 0.03 + i * 12) % 90);
            ctx.fillStyle = 'rgba(180,156,255,0.5)';
            ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 1);
        }
    // seals stamp down at marked spots, one after another
    const spots = [
        [60, 60],
        [170, 210],
        [120, 110],
        [210, 70],
    ];
    spots.forEach(([x, y], k) => {
        const at = 1200 + k * 1100,
            age = t - at;
        if (age < 0) return;
        if (age < 900) {
            ctx.strokeStyle = age > 600 ? '#ff9370' : '#b07448';
            ctx.setLineDash([2, 3]);
            ctx.strokeRect(x - 14.5, y - 14.5, 29, 29);
            ctx.setLineDash([]);
        } else if (age < 2900) {
            ctx.fillStyle = '#c0452c';
            disc(ctx, x, y, 13);
            ctx.fillStyle = '#ff8a6a';
            disc(ctx, x, y, 8);
            glow(ctx, x, y, 16, RGB.wrath, age < 1100 ? 1 : 0.4);
        }
    });
    pilot(ctx, now);
    label(ctx, 'FINAL VERDICT: THE VOID PULLS AND SWALLOWS SHOTS; SEALS STAMP DOWN');
    label(ctx, 'LAST HEAD STANDING, OR UNDER 15%', 8, 262, '#8fa0d8');
}

function crack(ctx, x, y, u) {
    ctx.strokeStyle = '#fff4e0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 8 * u);
    ctx.lineTo(x - 2, y - 2);
    ctx.lineTo(x + 2, y + 2);
    ctx.lineTo(x - 1, y + 8 * u);
    ctx.stroke();
}
function death(ctx, t, now) {
    const fig = figureAt(CY + span(t, 4800, 6000) * 30);
    const fade = 1 - span(t, 3800, 6000);
    colossus(ctx, fig, {
        alpha: Math.max(0, fade),
        flash: during(t, 0, 2400) ? 0.25 + 0.25 * Math.sin(t / 60) : 0,
        time: now,
    });
    ['mercy', 'law', 'wrath'].forEach((name, k) => {
        const u = span(t, k * 800, k * 800 + 600);
        if (u <= 0) return;
        const [x, y] = point(fig, name);
        crack(ctx, x, y, u);
        if (u < 1) glow(ctx, x, y, 10, [RGB.mercy, RGB.law, RGB.wrath][k], 1 - u);
    });
    // the halo falls and rolls away
    if (t > 2400 && t < 4400) {
        const u = span(t, 2400, 4400);
        const [hx, hy] = point(fig, 'halo');
        const x = hx - u * 140,
            y = hy + Math.min(1, u * 2) * (H - 40 - hy);
        dottedRing(ctx, x, y, HALO_R, '#ffd36a', 36, -u * 12);
    }
    // the singularity collapses, then rays
    const [cx, cy] = point(fig, 'chest');
    if (t > 3800 && t < 4800) glow(ctx, cx, cy, 26 * (1 - span(t, 3800, 4800)) + 2, RGB.void, 1);
    if (t > 4800) {
        const u = span(t, 4800, 6200);
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU;
            dotted(ctx, cx, cy, a, 20 + u * 200, '#fff0a0', 3, 1, u * 60);
        }
    }
    pilot(ctx, now);
    label(
        ctx,
        t < 2400
            ? 'MASKS CRACK: MERCY, LAW, WRATH'
            : t < 3800
              ? 'THE HALO FALLS AND ROLLS'
              : 'THE SINGULARITY COLLAPSES, THEN RAYS',
    );
}

export const OWN = [
    [
        'Movement',
        'The colossus walks the bench',
        movement,
        8000,
        'Weighted steps on a rail at the right, chosen from where you are, never the same move twice running: hold, step to your row, lean in, rise out for a summon, descend.',
    ],
    [
        'Movement',
        'The weak point moves',
        weakPoint,
        9000,
        'The chest singularity surfaces where the current attack comes from: it twitches for 600 ms, opens 2.2-3 s with a countdown ring, the rim turns pink and the colossus slows. Shut, its armoured gold skin blocks with a gold spark. The laser reaches it any time.',
    ],
    [
        'Movement',
        'The turned face',
        faces,
        6000,
        'The head floats free (no neck) and turns or spins on its own: smooth, but never on a fixed beat. Only the face at the front can be hurt: Wrath takes 1.2×, Law normal, Mercy nothing but adds contempt.',
    ],
    [
        'Phase 1',
        'Gavel strike',
        gavelStrike,
        4600,
        'The gavel rises and gathers light; a strike line is warned down the field; the strike throws a shock ring that splits into twelve embers.',
    ],
    [
        'Phase 1',
        'Three-mask volley',
        maskVolley,
        4800,
        'Each mask fires from its own mouth in turn: Wrath three fireballs that split into embers, Law a fan of five needles after aim lines, Mercy a slow curtain with one gap.',
    ],
    [
        'Phase 1',
        'Scales weigh-in',
        scales,
        4600,
        'The pans gather light and the field tips toward the heavy pan (a gentle pull, off under calm forces). The pans drop magnet rocks, the level’s rock as support.',
    ],
    [
        'Phase 2',
        'Halo spokes',
        haloSpokes,
        4200,
        'The halo turns; three seats light and become beams sweeping 20°, warned first as dotted lines from the seats.',
    ],
    [
        'Phase 2',
        'Sentence lanes',
        sentence,
        6000,
        'The Law mask writes three columns of words top to bottom, each with one break; once written they march toward you. Slip through the breaks.',
    ],
    [
        'Phase 2',
        'Contempt',
        contempt,
        5200,
        'Shooting Mercy deals nothing and fills three contempt pips; at full contempt the next volley is doubled (here: ten needles instead of five).',
    ],
    [
        'Phase 3',
        'The split',
        split,
        7200,
        'At 35% the three masks lift out as heads, each in its own halo with its own attacks: Wrath charges down a warned lane, Law frames your row in a beam cell, Mercy fires curtains and heals the other two until its seal breaks.',
    ],
    [
        'Phase 3',
        'Final verdict',
        verdict,
        7000,
        'The last head (or under 15%): the chest singularity becomes a gavel-shaped void that pulls gently and swallows shots in 28 px, while wax seals stamp down at warned squares one after another.',
    ],
    [
        'Phase 3',
        'Death',
        death,
        6500,
        'The masks crack in turn (Mercy, Law, Wrath), the halo falls and rolls away, the singularity collapses, then rays. About as long as the Zodiarch’s death.',
    ],
];
