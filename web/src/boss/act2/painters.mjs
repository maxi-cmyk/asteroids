// Canvas painters for the 12 Act 2 bosses & mini-bosses (BossKind 12..23).
import { PART } from '../scene.mjs';
import { arbiter } from './bosses/arbiter/painter.mjs';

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

export function bailiff(b) {
    const { ctx, art, sheet, aux, A, x, y, alpha, flash } = b;
    art.draw(ctx, sheet, aux[A.wrath] > 0.5 ? 'bailiff-wrath' : 'bailiff-calm', x, y, {
        alpha,
        flash,
    });
}

// The Arbiter has its own painter (src/boss/arbiter/painter.mjs).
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
