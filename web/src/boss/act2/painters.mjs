// Canvas painters for the 12 Act 2 bosses & mini-bosses (BossKind 12..23).
import { PART } from '../scene.mjs';

const drawScales = (ctx, x, y, tilt) => {
    ctx.save();
    ctx.strokeStyle = '#f6c440';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 14);
    ctx.moveTo(x - 28, y + 16 + tilt * 6);
    ctx.lineTo(x + 28, y + 16 - tilt * 6);
    ctx.stroke();
    for (const [px, py] of [
        [x - 28, y + 16 + tilt * 6],
        [x + 28, y + 16 - tilt * 6],
    ]) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 10, py + 24);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 10, py + 24);
        ctx.stroke();
        ctx.fillStyle = '#e8b440';
        ctx.fillRect(Math.round(px - 12), Math.round(py + 24), 24, 6);
    }
    ctx.restore();
};

export function syzygy(b) {
    const { ctx, art, sheet, parts, aux, A, alpha, flash } = b;
    const bodies = parts.filter((p) => p.kind === PART.body);
    // Faint orbital ring
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 110, 210, 0.35)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 56, 66, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    for (const p of bodies) {
        const key =
            p.slot === 0
                ? aux[A.survivor] === 1
                    ? 'syzygy-red-nova'
                    : 'syzygy-red'
                : p.slot === 1
                  ? 'syzygy-blue'
                  : aux[A.well] > 0.5
                    ? 'syzygy-well'
                    : 'syzygy-white';
        art.draw(ctx, sheet, key, p.x, p.y, { alpha, flash });
    }
}

export function binary(b) {
    const { ctx, art, sheet, parts, alpha, flash } = b;
    const bodies = parts.filter((p) => p.kind === PART.body);
    for (const p of bodies) {
        art.draw(ctx, sheet, p.slot === 0 ? 'binary-red' : 'binary-blue', p.x, p.y, {
            alpha,
            flash,
        });
    }
}

export function puppeteer(b) {
    const { ctx, art, sheet, parts, aux, A, x, y, alpha, flash } = b;
    const p2 = aux[A.phase2] > 0.5;
    if (!p2) {
        // Crossbar + glowing strings + Pierrot marionette
        ctx.save();
        ctx.fillStyle = '#443034';
        ctx.fillRect(Math.round(x - 62), 20, 124, 6);
        ctx.strokeStyle = '#f082f5';
        ctx.lineWidth = 2;
        for (const s of parts.filter((p) => p.kind === PART.string)) {
            ctx.beginPath();
            ctx.moveTo(s.x, 26);
            ctx.lineTo(s.x, y - 16);
            ctx.stroke();
        }
        ctx.restore();
        art.draw(ctx, sheet, 'pup-body', x, y + 6, { alpha, flash });
        for (const h of parts.filter((p) => p.kind === PART.hand)) {
            art.draw(ctx, sheet, h.slot === 0 ? 'pup-hand-l' : 'pup-hand-r', h.x, h.y, {
                alpha,
                flash: 0,
            });
        }
    } else {
        art.draw(ctx, sheet, 'pup-collapsed', x, 240, { alpha: alpha * 0.85 });
        for (const h of parts.filter((p) => p.kind === PART.hand)) {
            art.draw(ctx, sheet, h.slot === 0 ? 'pup-hand-l' : 'pup-hand-r', h.x, h.y, {
                alpha,
                flash,
            });
        }
    }
}

export function musicbox(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    const open = aux[A.open] > 0.5;
    art.draw(ctx, sheet, open ? 'mbox-open' : 'mbox-closed', x, y - (open ? 12 : 0), {
        alpha,
        flash,
    });
}

export function reckoner(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    // Indigo Ka-spirit rewind ghost echo whenever ghost health is buffered
    if (aux[A.ghost] > 0.5) {
        art.draw(ctx, sheet, 'reck-ghost', x + 16, y - 4, { alpha: alpha * 0.65 });
    }
    art.draw(ctx, sheet, 'reck-body', x + 6, y, { alpha, flash });
    const rot = aux[A.flip] > 0.5 ? Math.PI : 0;
    const key = aux[A.cracked] > 0.5 ? 'reck-glass-cracked' : 'reck-glass';
    art.drawFx(ctx, sheet, key, x - 58, y + 8, { rot, alpha, flash });
}

export function scarab(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    art.draw(ctx, sheet, aux[A.open] > 0.5 ? 'scarab-open' : 'scarab-shut', x, y, {
        alpha,
        flash,
    });
}

export function ironclad(b) {
    const { ctx, art, sheet, parts, aux, A, x, y, alpha, flash } = b;
    const key =
        aux[A.purged] > 0.5 ? 'iron-purged' : aux[A.shield] > 0.5 ? 'iron-shield' : 'iron-armour';
    art.draw(ctx, sheet, key, x, y, { alpha, flash });
    for (const bit of parts.filter((p) => p.kind === PART.bit)) {
        art.draw(ctx, sheet, 'iron-bit', bit.x, bit.y, { alpha });
    }
}

export function bitwing(b) {
    const { ctx, art, sheet, parts, aux, A, x, y, alpha, flash } = b;
    art.draw(ctx, sheet, aux[A.alive] > 0.5 ? 'bitwing-pod' : 'bitwing-bare', x, y, {
        alpha,
        flash,
    });
    for (const bit of parts.filter((p) => p.kind === PART.bit)) {
        art.draw(ctx, sheet, 'iron-bit', bit.x, bit.y, { alpha, flash });
    }
}

export function umbra(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    if (aux[A.mode] < 1.5) {
        ctx.save();
        ctx.strokeStyle = 'rgba(200, 195, 255, 0.32)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(240, 8);
        ctx.lineTo(240, 262);
        ctx.stroke();
        ctx.restore();
    } else if (aux[A.mode] >= 1.5) {
        // Phase 2 & 3: Solid Phantom Echo hunting along your 1.8 s delayed path
        const ex = aux[A.echoX];
        const ey = aux[A.echoY];
        art.draw(ctx, sheet, 'umbra-hull', ex, ey, { alpha: alpha * 0.72 });
        ctx.save();
        ctx.strokeStyle = 'rgba(195, 110, 255, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.ellipse(ex, ey, 22, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    art.draw(ctx, sheet, 'umbra-hull', x, y, { alpha, flash });
    if (aux[A.shield] > 0.5) {
        ctx.save();
        ctx.strokeStyle = '#f060cc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, 30, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

export function shade(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    const solid = aux[A.solid] > 0.5;
    art.draw(ctx, sheet, 'shade-body', x, y, { alpha: alpha * (solid ? 1 : 0.42), flash });
}

const drawConstruct = (ctx, c, time) => {
    const pulse = 0.75 + 0.25 * Math.sin(time / 160 + c.slot * 2);
    ctx.save();
    ctx.translate(Math.round(c.x), Math.round(c.y));
    if (c.slot === 0) {
        // Wrath Brand: glowing crimson sigil
        ctx.strokeStyle = `rgba(255, 92, 92, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.moveTo(-14, 0);
        ctx.lineTo(14, 0);
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 14);
        ctx.stroke();
    } else if (c.slot === 1) {
        // Law Pillar: cyan geometric monolith
        ctx.fillStyle = 'rgba(20, 48, 72, 0.9)';
        ctx.strokeStyle = `rgba(110, 232, 255, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.fillRect(-8, -14, 16, 28);
        ctx.strokeRect(-8, -14, 16, 28);
    } else {
        // Mercy Censer: shootable golden diamond prism
        ctx.fillStyle = 'rgba(72, 52, 14, 0.9)';
        ctx.strokeStyle = `rgba(255, 222, 118, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
};

export function arbiter(b) {
    const { ctx, art, sheet, parts, aux, A, x, y, alpha, flash, time = 0 } = b;
    const heads = ['arb-head-wrath', 'arb-head-law', 'arb-head-mercy'];
    // Autonomous Sovereign Constructs (Wrath Brand, Law Pillar, Mercy Censer)
    for (const c of parts.filter((p) => p.kind === PART.orb)) {
        drawConstruct(ctx, c, time);
    }
    // Conviction Window (2x damage) or Omnipotent Verdict aura
    if (aux[6] > 0.5 || aux[7] > 0.5) {
        ctx.save();
        ctx.strokeStyle = aux[7] > 0.5 ? 'rgba(255, 110, 110, 0.7)' : 'rgba(255, 228, 130, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(x, y - 4, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    if (aux[A.split] > 0.5) {
        for (const h of parts.filter((p) => p.kind === PART.head)) {
            art.draw(ctx, sheet, heads[h.slot % 3], h.x, h.y, { alpha, flash });
        }
        drawScales(ctx, x + 64, y - 8, aux[A.tilt]);
        return;
    }
    art.draw(ctx, sheet, 'arb-body', x, y + 6, { alpha, flash });
    const f = Math.max(0, Math.min(2, Math.round(aux[A.face])));
    art.draw(ctx, sheet, heads[f], x, y - 54, { alpha, flash });
    // Orbiting Absolution Seals during Mercy
    for (const s of parts.filter((p) => p.kind === PART.star)) {
        ctx.save();
        ctx.fillStyle = '#fff2c2';
        ctx.strokeStyle = '#ffbe44';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    drawScales(ctx, x + 64, y + 10, aux[A.tilt]);
}

export function bailiff(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    art.draw(ctx, sheet, aux[A.wrath] > 0.5 ? 'bailiff-wrath' : 'bailiff-calm', x, y, {
        alpha,
        flash,
    });
}

export const ACT2_PAINTERS = [
    syzygy,
    puppeteer,
    reckoner,
    ironclad,
    umbra,
    arbiter,
    binary,
    musicbox,
    scarab,
    bitwing,
    shade,
    bailiff,
];
