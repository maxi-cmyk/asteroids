// The Arbiter's jurors' art (nextSteps.md C3.2.3), shared by the game's painter and the storyboard:
// the Sword of judgement, the key and the quill as pixel art, and a small icon for each juror.
import { pixelIcon, glow, disc, RGB } from './art.mjs';

// Drawn on first use (no canvases are made at import).
const lazy = (make) => {
    let made = null;
    return () => (made ??= make());
};

export const art = (ctx, canvas, x, y) =>
    ctx.drawImage(canvas, Math.round(x - canvas.width / 2), Math.round(y - canvas.height / 2));
// Sword of judgement: a great two-handed blade, point up, with a fuller and runes down its
// middle, winged gold quillons, a wrapped grip and a ruby pommel. 22 x 76.
export const SWORD_W = 22,
    SWORD_H = 76,
    GRIP_Y = 63; // the pivot: the middle of the grip
const swordArt = lazy(() =>
    pixelIcon(SWORD_W, SWORD_H, (x, y) => {
        const c = SWORD_W / 2 - 0.5,
            u = x - c,
            au = Math.abs(u);
        if (y <= 55) {
            // the blade: a long point, then full width, flaring a little at the base
            const half = y < 14 ? 0.6 + (y / 14) * 3.4 : 4 + (y > 48 ? (y - 48) * 0.15 : 0);
            if (au > half) return null;
            if (au < 0.6 && y > 10 && y < 52) return y % 6 === 2 ? '#ffd36a' : '#6a7898'; // fuller, runes
            if (au > half - 0.9) return u < 0 ? '#ffffff' : '#7a88a8'; // honed edges
            return u < 0 ? '#e4ecfa' : '#a8b4cc';
        }
        if (y <= 59) {
            // winged quillons, swept up at the tips
            const wing = y === 56 ? 10.5 : y === 57 ? 9.5 : 7;
            if (au > wing) return null;
            if (y === 56 && au < 9) return null;
            if (au < 2.5) return '#ff5a6a'; // a ruby at the cross
            return y <= 57 ? '#fff0a0' : y === 58 ? '#d8a030' : '#a86a14';
        }
        if (y <= 69) {
            if (au > 1.5) return null;
            return (y + x) % 2 ? '#5a2e14' : '#8a4e24';
        }
        // pommel
        const dy = y - 72.5;
        const d = u * u + dy * dy;
        if (d <= 7) return d <= 2 ? (u < 0 && dy < 0 ? '#ffb0b0' : '#e02838') : '#d8a030';
        return null;
    }),
);
// Draw the sword turned by `angle` (0 = point up, + leans the point back) about its grip.
export function drawSword(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    ctx.scale(2, 2); // a great sword: twice the size of the other jurors' art
    const sword = swordArt();
    ctx.drawImage(sword, -sword.width / 2, -GRIP_Y - 1);
    ctx.restore();
}
// The key: a trefoil bow with a hole, a collared shaft, and a toothed bit.
const keyArt = lazy(() =>
    pixelIcon(32, 18, (x, y) => {
        const gold = (lit) =>
            lit > 0.5 ? '#fff0a0' : lit > 0 ? '#ffcc4a' : lit > -0.5 ? '#d89a28' : '#9a6014';
        const cx = 24.5,
            cy = 8.5;
        const dx = x + 0.5 - cx,
            dy = y + 0.5 - cy,
            d = Math.hypot(dx, dy);
        // the bow: a ring and three lobes, with a hole through the middle
        const lobes = [
            [cx, cy - 6.3],
            [cx + 6.3, cy],
            [cx, cy + 6.3],
        ];
        const inLobe = lobes.some(([lx, ly]) => Math.hypot(x + 0.5 - lx, y + 0.5 - ly) <= 2.6);
        if (d <= 2.2) return null;
        if (d <= 5.6 || inLobe) return gold(-(dx + dy) / 7);
        // the shaft
        if (x >= 2 && x <= 19 && y >= 7 && y <= 9) return gold(y === 7 ? 1 : y === 8 ? 0.2 : -0.6);
        // a collar near the bow
        if (x >= 15 && x <= 16 && y >= 6 && y <= 10) return gold(x === 15 ? 0.6 : -0.3);
        // the bit: teeth hanging below the shaft at the tip
        const teeth = [14, 12, 14, 14, 11, 11, 13];
        if (x >= 2 && x <= 8 && y >= 10 && y <= teeth[x - 2]) return gold(x % 2 ? -0.2 : -0.7);
        return null;
    }),
);
// The quill: a long feather, white at the top shading to violet at the base, barbs picked out
// on both vanes, a cream shaft, and a gold nib with a drop of ink at the tip.
const quillArt = lazy(() =>
    pixelIcon(20, 32, (x, y) => {
        const ax = 3.5,
            ay = 30.5,
            bx = 17,
            by = 1.5; // nib → top
        const dx = bx - ax,
            dy = by - ay,
            len = Math.hypot(dx, dy);
        const px = x + 0.5 - ax,
            py = y + 0.5 - ay;
        const t = (px * dx + py * dy) / (len * len),
            v = (px * dy - py * dx) / len; // signed distance from the shaft
        if (t < -0.02 || t > 1.02) return null;
        if (t < 0.14) {
            // the nib, split down the middle
            const half = (t / 0.14) * 1.4 + 0.3;
            if (Math.abs(v) > half) return null;
            if (t < 0.03) return '#6a4cff';
            return Math.abs(v) < 0.35 && t < 0.1 ? '#5a3a10' : v < 0 ? '#ffe08a' : '#d8a030';
        }
        if (Math.abs(v) <= 0.6) return '#f0e6c8';
        if (t < 0.26) return null;
        const u = (t - 0.26) / 0.76;
        const half = 4.4 * Math.pow(Math.sin(Math.PI * Math.min(1, u)), 0.65) * (v < 0 ? 1.1 : 0.9);
        if (Math.abs(v) > half) return null;
        // the barbs: diagonal stripes, darker toward the base and on the far vane
        const barb = Math.floor(t * 34 + Math.abs(v) * 1.1) % 3 === 0;
        const tone = u > 0.6 ? 0 : u > 0.3 ? 1 : 2;
        const near = [
            ['#ffffff', '#e8e4ff'],
            ['#dcd4fa', '#b8a8ec'],
            ['#a890e8', '#7a60c8'],
        ];
        const far = [
            ['#e0dcf4', '#c4bce8'],
            ['#b8acec', '#9484d8'],
            ['#8a70d8', '#5e44a8'],
        ];
        return (v < 0 ? near : far)[tone][barb ? 1 : 0];
    }),
);

export const ICON = {
    chain(ctx, x, y) {
        ctx.strokeStyle = '#c8ccd8';
        for (let i = -1; i <= 1; i++)
            ctx.strokeRect(Math.round(x) - 3.5 + i * 5, Math.round(y) - 2.5 + (i & 1) * 2, 5, 4);
    },
    ledger(ctx, x, y) {
        ctx.fillStyle = '#6a3a2a';
        ctx.fillRect(x - 8, y - 6, 16, 12);
        ctx.fillStyle = '#f0e2c0';
        ctx.fillRect(x - 7, y - 5, 6, 10);
        ctx.fillRect(x + 1, y - 5, 6, 10);
    },
    quill: (ctx, x, y) => art(ctx, quillArt(), x, y),
    bell(ctx, x, y) {
        ctx.fillStyle = '#d8a040';
        ctx.fillRect(x - 3, y - 7, 6, 3);
        ctx.fillRect(x - 5, y - 4, 10, 6);
        ctx.fillRect(x - 7, y + 2, 14, 3);
        ctx.fillStyle = '#5a3a10';
        ctx.fillRect(x - 1, y + 5, 2, 2);
    },
    blindfold(ctx, x, y) {
        ctx.fillStyle = '#e8e0d0';
        disc(ctx, x, y, 7);
        ctx.fillStyle = '#20182c';
        ctx.fillRect(x - 8, y - 2, 16, 4);
        ctx.fillRect(x + 6, y + 1, 3, 5);
    },
    purse(ctx, x, y) {
        ctx.fillStyle = '#7a4a2a';
        disc(ctx, x, y + 2, 6);
        ctx.fillRect(x - 3, y - 6, 6, 3);
        ctx.fillStyle = '#ffcc4a';
        ctx.fillRect(x - 1, y - 9, 3, 3);
    },
    sword: (ctx, x, y) => drawSword(ctx, x, y, 0.25),
    key: (ctx, x, y) => art(ctx, keyArt(), x, y),
    lantern(ctx, x, y) {
        ctx.fillStyle = '#5a4a3a';
        ctx.fillRect(x - 5, y - 8, 10, 2);
        ctx.fillRect(x - 5, y + 6, 10, 2);
        ctx.fillStyle = '#ffe08a';
        ctx.fillRect(x - 4, y - 6, 8, 12);
        glow(ctx, x, y, 8, RGB.mercy, 0.5);
    },
    book(ctx, x, y) {
        ctx.fillStyle = '#2a3a7a';
        ctx.fillRect(x - 8, y - 7, 16, 14);
        ctx.fillStyle = '#ffd36a';
        ctx.fillRect(x - 1, y - 5, 2, 10);
        ctx.fillRect(x - 3, y - 2, 6, 2);
    },
};
