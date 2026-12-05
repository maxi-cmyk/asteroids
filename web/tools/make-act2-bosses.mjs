// Deterministic Act 2 boss & mini-boss sprite sheet generator (nextSteps.md C3).
// Zero external dependencies (pure Node.js + node:zlib).
// Writes web/assets/bosses/act2-{frontier,violet,ember,ruins,lunar,rift}.{png,json}.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/bosses');

const INK = [14, 8, 28];
const RIM = [240, 168, 72];
const L3 = [-0.42, -0.61, 0.68];

const hexc = (v) => {
    const s = v.replace('#', '');
    return [
        parseInt(s.slice(0, 2), 16),
        parseInt(s.slice(2, 4), 16),
        parseInt(s.slice(4, 6), 16),
    ];
};
const pal = (...hexes) => hexes.map(hexc);

const VIOLET = pal('#10082a', '#2a1660', '#5a36a8', '#9a70e0', '#d8c0ff');
const ICE = pal('#10164a', '#2a3c9c', '#5a8ae0', '#a4d4ff', '#f0fcff');
const FIRE = pal('#4a0a08', '#b01c10', '#f0541c', '#ffa830', '#fff0b0');
const CHAR = pal('#0a0610', '#201418', '#443034', '#7a564c', '#b88a70');
const GUN = pal('#0c0e1c', '#1c2440', '#34447a', '#5e74b0', '#a4bce8');
const MAG = pal('#2a0828', '#6a1060', '#b4249c', '#f060cc', '#ffc8f4');
const VOID = pal('#04020a', '#0c0618', '#1c1038', '#341e68', '#5a3aa8');
const REDSTAR = pal('#2a0610', '#6a1018', '#b42a1c', '#f0682c', '#ffc890');
const WHITE = pal('#1c1c34', '#4a4a74', '#9a9ac8', '#dcdcf8', '#ffffff');
const BRASS = pal('#2a1a08', '#6a4410', '#b07a1c', '#e8b440', '#fff0a0');
const GOLD = pal('#2c1604', '#74460c', '#c68818', '#f6c440', '#fff5b8');
const GLASS = pal('#0c1a2a', '#16303f', '#2c5466', '#7ab4c4', '#d0f4ff');
const PORCELAIN = pal('#1a1628', '#464060', '#8e88ae', '#dcd8f0', '#ffffff');
const LAPIS = pal('#060c28', '#122462', '#2248a8', '#4882e0', '#a4d8ff');
const OBSIDIAN = pal('#06060e', '#141424', '#282844', '#4a4a70', '#8484b0');
const LINEN = pal('#2a2418', '#5c503e', '#a89a80', '#e2d8c2', '#fffaf0');
const TURQ = pal('#042824', '#0c5c52', '#1aa494', '#54e4cc', '#c4fff4');

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function lit(nx, ny, bias = 0) {
    const n = Math.hypot(nx, ny) || 1;
    return Math.max(0, Math.min(4, Math.floor(2 + 2.2 * ((nx * -0.55 + ny * -0.8) / n) + bias + 0.5)));
}
function inside(x, y, poly) {
    let r = false;
    let a = poly[poly.length - 1];
    for (const b of poly) {
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r;
        a = b;
    }
    return r;
}

class Canvas {
    constructor(w, h, seed = 1, rim = RIM) {
        this.w = w;
        this.h = h;
        this.rim = rim;
        this.groupRims = new Map();
        this.c = new Array(w * h).fill(null);
        this.g = new Int32Array(w * h);
        this.ngroups = 0;
        this.rnd = mulberry32(seed);
        this.top = [];
    }
    group(customRim = undefined) {
        this.ngroups += 1;
        if (customRim !== undefined) this.groupRims.set(this.ngroups, customRim);
        return this.ngroups;
    }
    _fill(test, colour, box, grp) {
        const g = grp || this.group();
        const x0 = Math.max(0, Math.floor(box[0]) - 1);
        const y0 = Math.max(0, Math.floor(box[1]) - 1);
        const x1 = Math.min(this.w, Math.floor(box[2]) + 2);
        const y1 = Math.min(this.h, Math.floor(box[3]) + 2);
        for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
                if (test(x + 0.5, y + 0.5)) {
                    const rgb = colour(x + 0.5, y + 0.5);
                    this.c[y * this.w + x] = [rgb[0], rgb[1], rgb[2], 255];
                    this.g[y * this.w + x] = g;
                }
            }
        }
        return g;
    }
    _speck(palette, shade, speck, stars = false) {
        return () => {
            let s = Math.max(0, Math.min(palette.length - 1, shade));
            const r = this.rnd();
            if (stars && r > 0.965) return [235, 232, 255];
            if (stars && r > 0.935) return palette[Math.min(4, s + 2)];
            if (r < speck) s = Math.max(0, s - 1);
            else if (s <= 1 && r > 1 - speck * 0.5) s = Math.min(4, 3);
            return palette[s];
        };
    }
    poly(pts, palette, shade, grp = null, speck = 0.06, stars = false) {
        let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;
        for (const p of pts) {
            if (p[0] < minX) minX = p[0];
            if (p[1] < minY) minY = p[1];
            if (p[0] > maxX) maxX = p[0];
            if (p[1] > maxY) maxY = p[1];
        }
        return this._fill(
            (x, y) => inside(x, y, pts),
            this._speck(palette, shade, speck, stars),
            [minX, minY, maxX, maxY],
            grp,
        );
    }
    ball(cx, cy, rx, ry = null, palette = GUN, sectors = 8, bias = 0, rot = 0.3, grp = null, speck = 0.06) {
        const rY = ry === null ? rx : ry;
        const step = (Math.PI * 2) / sectors;
        return this._fill(
            (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / rY) ** 2 <= 1,
            (x, y) => {
                const nx = (x - cx) / rx;
                const ny = (y - cy) / rY;
                const d = Math.hypot(nx, ny);
                const a = (Math.floor((Math.atan2(ny, nx) - rot) / step) + 0.5) * step + rot;
                const rr = d < 0.5 ? 0.25 : d < 0.85 ? 0.72 : 0.94;
                const v = Math.cos(a) * rr * L3[0] + Math.sin(a) * rr * L3[1] + Math.sqrt(Math.max(0, 1 - rr * rr)) * L3[2];
                const s = Math.max(0, Math.min(4, Math.floor(((v + 1) / 2) * 5 - 0.6 + bias + 0.5)));
                return this._speck(palette, s, speck)(x, y);
            },
            [cx - rx, cy - rY, cx + rx, cy + rY],
            grp,
        );
    }
    gem(cx, cy, r, palette, n = 6, rot = 0, bias = 0, grp = null) {
        const g = grp || this.group();
        const pts = Array.from({ length: n }, (_, i) => {
            const a = rot + (i * Math.PI * 2) / n;
            return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        });
        for (let i = 0; i < n; i++) {
            const a = pts[i],
                b = pts[(i + 1) % n];
            this.poly([[cx, cy], a, b], palette, lit((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, bias + 0.4), g, 0.03);
        }
        return g;
    }
    limb(a, b, w0, w1, palette, shade = 2, grp = null, speck = 0.05) {
        const dx = b[0] - a[0],
            dy = b[1] - a[1],
            n = Math.hypot(dx, dy) || 1;
        const px = -dy / n,
            py = dx / n;
        return this.poly(
            [
                [a[0] + px * w0, a[1] + py * w0],
                [b[0] + px * w1, b[1] + py * w1],
                [b[0] - px * w1, b[1] - py * w1],
                [a[0] - px * w0, a[1] - py * w0],
            ],
            palette,
            shade,
            grp,
            speck,
        );
    }
    blend(x, y, rgb, a) {
        const ix = Math.floor(x),
            iy = Math.floor(y);
        if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h || a <= 0) return;
        const i = iy * this.w + ix;
        const old = this.c[i];
        const ca = Math.max(0, Math.min(1, a));
        if (!old) this.c[i] = [rgb[0], rgb[1], rgb[2], Math.round(255 * ca)];
        else {
            const oa = old[3] / 255;
            const na = ca + oa * (1 - ca);
            if (na <= 0) return;
            this.c[i] = [
                Math.round((rgb[0] * ca + old[0] * oa * (1 - ca)) / na),
                Math.round((rgb[1] * ca + old[1] * oa * (1 - ca)) / na),
                Math.round((rgb[2] * ca + old[2] * oa * (1 - ca)) / na),
                Math.round(255 * na),
            ];
        }
    }
    glow(cx, cy, r, rgb, top = false, core = [255, 248, 220], alphaScale = 1) {
        const run = () => {
            const steps = [
                [1.0, 0.16 * alphaScale],
                [0.74, 0.3 * alphaScale],
                [0.5, 0.55 * alphaScale],
                [0.28, 0.95 * alphaScale],
            ];
            for (let k = 0; k < steps.length; k++) {
                const [f, a] = steps[k];
                const col = k === 3 ? core : rgb;
                const rr = r * f;
                for (let y = Math.floor(cy - rr) - 1; y <= Math.floor(cy + rr) + 1; y++) {
                    for (let x = Math.floor(cx - rr) - 1; x <= Math.floor(cx + rr) + 1; x++) {
                        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= rr) this.blend(x, y, col, a);
                    }
                }
            }
        };
        if (top) this.top.push(run);
        else run();
    }
    line(a, b, rgb, alpha = 1, width = 1, top = true, halo = null) {
        const run = () => {
            const n = Math.floor(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) + 1;
            const steep = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
            for (let i = 0; i <= n; i++) {
                const t = n === 0 ? 0 : i / n;
                const x = a[0] + (b[0] - a[0]) * t;
                const y = a[1] + (b[1] - a[1]) * t;
                if (halo) {
                    this.blend(x - 1, y, halo, 0.35 * alpha);
                    this.blend(x + 1, y, halo, 0.35 * alpha);
                    this.blend(x, y - 1, halo, 0.35 * alpha);
                    this.blend(x, y + 1, halo, 0.35 * alpha);
                }
                for (let o = 0; o < width; o++) {
                    const ox = steep ? o - Math.floor(width / 2) : 0;
                    const oy = steep ? 0 : o - Math.floor(width / 2);
                    this.blend(x + ox, y + oy, rgb, alpha);
                }
            }
        };
        if (top) this.top.push(run);
        else run();
    }
    dot(x, y, rgb, a = 1, top = true) {
        if (top) this.top.push(() => this.blend(x, y, rgb, a));
        else this.blend(x, y, rgb, a);
    }
    ring(cx, cy, rx, ry, rgb, alpha = 1, part = null, top = true) {
        const run = () => {
            const n = Math.max(12, Math.floor((rx + ry) * 4));
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2;
                if (part === 'back' && Math.sin(a) > 0) continue;
                if (part === 'front' && Math.sin(a) <= 0) continue;
                this.blend(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, rgb, alpha);
            }
        };
        if (top) this.top.push(run);
        else run();
    }
    finish({ tint = null, alphaMul = 1 } = {}) {
        const { w, h, g } = this;
        const c = this.c.slice();
        const rimSet = new Set();
        const inkSet = new Set();
        const dirs = [
            [0, -1],
            [-1, 0],
            [0, 1],
            [1, 0],
        ];
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = y * w + x;
                if (g[i]) {
                    for (const [dx, dy] of dirs) {
                        const X = x + dx,
                            Y = y + dy;
                        const ng = X >= 0 && X < w && Y >= 0 && Y < h ? g[Y * w + X] : 0;
                        if (ng === 0 && ((dx === 0 && dy === -1) || (dx === -1 && dy === 0))) rimSet.add(i);
                        else if (ng && ng !== g[i] && ng < g[i]) inkSet.add(i);
                    }
                } else {
                    for (const [dx, dy] of dirs) {
                        const X = x + dx,
                            Y = y + dy;
                        if (X >= 0 && X < w && Y >= 0 && Y < h && g[Y * w + X]) {
                            inkSet.add(i);
                            break;
                        }
                    }
                }
            }
        }
        for (const i of rimSet) {
            const rc = this.groupRims.has(g[i]) ? this.groupRims.get(g[i]) : this.rim;
            if (rc) c[i] = [rc[0], rc[1], rc[2], 255];
        }
        for (const i of inkSet) c[i] = [INK[0], INK[1], INK[2], 255];
        this.c = c;
        for (const run of this.top) run();
        if (tint || alphaMul < 1) {
            for (let i = 0; i < this.c.length; i++) {
                const p = this.c[i];
                if (!p) continue;
                let [r, gr, b, a] = p;
                if (tint) {
                    const lum = (r * 3 + gr * 4 + b) / 8;
                    r = Math.min(255, Math.round(tint[0] + lum * tint[3]));
                    gr = Math.min(255, Math.round(tint[1] + lum * tint[4]));
                    b = Math.min(255, Math.round(tint[2] + lum * tint[5]));
                }
                a = Math.round(a * alphaMul);
                this.c[i] = a > 0 ? [r, gr, b, a] : null;
            }
        }
        return this;
    }
    toBitmap(q = 2) {
        const W = this.w * q,
            H = this.h * q;
        let minX = W,
            minY = H,
            maxX = -1,
            maxY = -1;
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (this.c[y * this.w + x]?.[3]) {
                    if (x * q < minX) minX = x * q;
                    if (y * q < minY) minY = y * q;
                    if ((x + 1) * q - 1 > maxX) maxX = (x + 1) * q - 1;
                    if ((y + 1) * q - 1 > maxY) maxY = (y + 1) * q - 1;
                }
            }
        }
        if (maxX < minX) return { W, H, w: 1, h: 1, ox: 0, oy: 0, rgba: new Uint8Array(4) };
        const w = maxX - minX + 1,
            h = maxY - minY + 1;
        const rgba = new Uint8Array(w * h * 4);
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                const col = this.c[y * this.w + x];
                if (!col || !col[3]) continue;
                for (let j = 0; j < q; j++) {
                    for (let i = 0; i < q; i++) {
                        const dx = x * q + i - minX,
                            dy = y * q + j - minY;
                        const idx = (dy * w + dx) * 4;
                        rgba[idx] = col[0];
                        rgba[idx + 1] = col[1];
                        rgba[idx + 2] = col[2];
                        rgba[idx + 3] = col[3];
                    }
                }
            }
        }
        return { W, H, w, h, ox: minX, oy: minY, rgba };
    }
}

// PNG encoder
const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC[n] = c >>> 0;
}
function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
    const t = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([t, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([len, body, crc]);
}
function packSheet(name, cells) {
    const entries = Object.entries(cells).sort((a, b) => b[1].h - a[1].h);
    const maxW = Math.max(256, ...entries.map(([, c]) => c.w + 2));
    const atlasW = Math.min(1024, Math.max(maxW, 512));
    let x = 0,
        y = 0,
        rowH = 0;
    const placed = [];
    for (const [key, cell] of entries) {
        if (x + cell.w + 1 > atlasW) {
            x = 0;
            y += rowH + 1;
            rowH = 0;
        }
        placed.push([key, cell, x, y]);
        x += cell.w + 1;
        rowH = Math.max(rowH, cell.h);
    }
    const atlasH = Math.max(1, y + rowH);
    const rgba = new Uint8Array(atlasW * atlasH * 4);
    const meta = {};
    for (const [key, cell, px, py] of placed) {
        meta[key] = { x: px, y: py, w: cell.w, h: cell.h, ox: cell.ox, oy: cell.oy, W: cell.W, H: cell.H };
        for (let r = 0; r < cell.h; r++) {
            rgba.set(
                cell.rgba.subarray(r * cell.w * 4, (r + 1) * cell.w * 4),
                ((py + r) * atlasW + px) * 4,
            );
        }
    }
    const rowBytes = atlasW * 4 + 1;
    const raw = Buffer.alloc(rowBytes * atlasH);
    for (let r = 0; r < atlasH; r++) {
        raw[r * rowBytes] = 0;
        Buffer.from(rgba.buffer, r * atlasW * 4, atlasW * 4).copy(raw, r * rowBytes + 1);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(atlasW, 0);
    ihdr.writeUInt32BE(atlasH, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', ihdr),
        chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0)),
    ]);
    fs.writeFileSync(path.join(OUT, `${name}.png`), png);
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(meta));
}

// ---------------------------------------------------------------------------
// Helpers shared across sheets
// ---------------------------------------------------------------------------
const semi = (cx, cy, rx, ry, n = 12) =>
    Array.from({ length: n + 1 }, (_, i) => [
        cx + Math.cos((Math.PI * i) / n) * rx,
        cy + Math.sin((Math.PI * i) / n) * ry,
    ]);

function stripedLimb(c, a, b, w0, w1, grp, stripes = 3, shade = 2) {
    c.limb(a, b, w0, w1, VOID, shade, grp, 0.03);
    const dx = b[0] - a[0],
        dy = b[1] - a[1],
        n = Math.hypot(dx, dy) || 1;
    const px = -dy / n,
        py = dx / n;
    for (let k = 0; k < stripes; k++) {
        const t0 = 0.28 + k * 0.22,
            t1 = t0 + 0.1;
        if (t1 > 0.92) break;
        const wa = w0 + (w1 - w0) * t0,
            wb = w0 + (w1 - w0) * t1;
        const x0 = a[0] + dx * t0,
            y0 = a[1] + dy * t0,
            x1 = a[0] + dx * t1,
            y1 = a[1] + dy * t1;
        c.poly(
            [
                [x0 + px * wa, y0 + py * wa],
                [x1 + px * wb, y1 + py * wb],
                [x1 - px * wb, y1 - py * wb],
                [x0 - px * wa, y0 - py * wa],
            ],
            PORCELAIN,
            shade >= 2 ? 4 : 3,
            grp,
            0,
        );
    }
}

function marionetteMask(c, x, y, rx, ry, awake = true, tilt = 0) {
    const mg = c.group();
    c.ball(x, y, rx, ry, PORCELAIN, 8, 0.45, 0.2 + tilt, mg, 0.02);
    for (const sx of [-1, 1]) {
        const ex = x + sx * rx * 0.42,
            ey = y - ry * 0.18 + sx * tilt * 1.5;
        c.poly(
            [
                [ex - rx * 0.3, ey - ry * 0.22],
                [ex + rx * 0.3, ey - ry * 0.18],
                [ex + rx * 0.26, ey + ry * 0.2],
                [ex - rx * 0.26, ey + ry * 0.2],
            ],
            VOID,
            0,
            mg,
            0,
        );
        c.line([ex, ey + ry * 0.2], [x + sx * rx * 0.38, y + ry * 0.48], [185, 48, 220], 0.95);
        c.glow(x + sx * rx * 0.62, y + ry * 0.14, rx * 0.28, [235, 52, 82], true, [235, 52, 82], 0.9);
        if (awake) c.dot(ex, ey, [255, 255, 255], 1, true);
    }
    c.line([x - rx * 0.44, y + ry * 0.42], [x - rx * 0.24, y + ry * 0.52], [235, 52, 82], 0.95);
    c.line([x + rx * 0.24, y + ry * 0.52], [x + rx * 0.44, y + ry * 0.42], [235, 52, 82], 0.95);
    c.line([x - rx * 0.34, y + ry * 0.5], [x + rx * 0.34, y + ry * 0.5], INK, 1);
}

// ---------------------------------------------------------------------------
// 1. act2-frontier: Syzygy + Binary
// ---------------------------------------------------------------------------
function buildFrontier() {
    const cells = {};
    const makeRed = (r, palUse, seed) => {
        const c = new Canvas(60, 60, seed);
        c.glow(30, 30, r * 1.45, [240, 90, 40]);
        c.ball(30, 30, r, r, palUse, 10);
        for (const a of [2.2, 3.4, 5.1]) c.dot(30 + Math.cos(a) * r * 0.55, 30 + Math.sin(a) * r * 0.55, REDSTAR[0], 0.9);
        return c.finish().toBitmap(2);
    };
    cells['syzygy-red'] = makeRed(15, REDSTAR, 11);
    cells['syzygy-red-nova'] = makeRed(20, FIRE, 12);
    {
        const c = new Canvas(40, 40, 13);
        c.glow(20, 20, 14, [110, 170, 255]);
        c.gem(20, 20, 9, ICE, 6, 0.3);
        cells['syzygy-blue'] = c.finish().toBitmap(2);
    }
    {
        const c = new Canvas(24, 24, 14);
        c.glow(12, 12, 7, [110, 170, 255]);
        c.gem(12, 12, 5, ICE, 4, 0.4);
        cells['syzygy-shard'] = c.finish().toBitmap(2);
    }
    {
        const c = new Canvas(44, 36, 15);
        c.glow(22, 18, 14, [220, 220, 255]);
        c.ring(22, 18, 14, 5.5, [200, 200, 240], 0.9, 'back', false);
        c.ball(22, 18, 6.5, 6.5, WHITE, 6, 0.6);
        c.ring(22, 18, 14, 5.5, [240, 240, 255], 1, 'front');
        cells['syzygy-white'] = c.finish().toBitmap(2);
    }
    {
        const c = new Canvas(48, 36, 16);
        c.glow(24, 18, 16, [180, 140, 255]);
        c.ring(24, 18, 16, 6, [255, 230, 200], 1, 'back', false);
        c.ball(24, 18, 7.5, 7.5, VOID, 6, -1);
        c.ring(24, 18, 16, 6, [255, 240, 220], 1, 'front');
        c.ring(24, 18, 12, 4.5, [200, 150, 255], 0.8, 'front');
        cells['syzygy-well'] = c.finish().toBitmap(2);
    }
    cells['binary-red'] = makeRed(10, REDSTAR, 17);
    {
        const c = new Canvas(30, 30, 18);
        c.glow(15, 15, 10, [110, 170, 255]);
        c.gem(15, 15, 6, ICE, 6, 0.2);
        cells['binary-blue'] = c.finish().toBitmap(2);
    }
    packSheet('act2-frontier', cells);
}

// ---------------------------------------------------------------------------
// 2. act2-violet: Puppeteer + Music Box
// ---------------------------------------------------------------------------
function buildViolet() {
    const cells = {};
    const P_RIM = [216, 196, 255];
    // Puppeteer body (full Phase 1 silhouette)
    {
        const c = new Canvas(72, 86, 21, P_RIM);
        const cx = 36,
            cy = 44;
        const g = c.group();
        c.limb([cx, cy - 22], [cx, cy - 13], 1.3, 1.3, VOID, 2, g, 0);
        c.limb([cx + 7, cy - 11], [cx + 17, cy - 4], 1.6, 1.4, VOID, 2, g, 0.03);
        stripedLimb(c, [cx + 17, cy - 4], [cx + 24, cy + 5], 1.5, 1.1, g, 3, 2);
        c.limb([cx + 3, cy + 6], [cx + 8, cy + 19], 1.8, 1.35, VOID, 2, g, 0.03);
        stripedLimb(c, [cx + 8, cy + 19], [cx + 13, cy + 34], 1.35, 0.35, g, 3, 2);
        c.poly([[cx - 7.5, cy - 12], [cx + 7.5, cy - 12], [cx + 2.2, cy + 2], [cx - 2.2, cy + 2]], VOID, 2, g, 0.02);
        c.poly([[cx - 7.5, cy - 12], [cx, cy - 12], [cx, cy + 2], [cx - 2.2, cy + 2]], VOID, 3, g, 0.02);
        c.poly([[cx - 2.2, cy + 2], [cx + 2.2, cy + 2], [cx + 4.4, cy + 7], [cx - 4.4, cy + 7]], VOID, 2, g, 0.02);
        for (const by of [-9, -5, -1]) {
            c.poly([[cx - 1, cy + by - 1], [cx + 1, cy + by - 1], [cx + 1, cy + by + 1], [cx - 1, cy + by + 1]], PORCELAIN, 4, g, 0);
        }
        c.limb([cx - 7, cy - 11], [cx - 17, cy - 4], 1.7, 1.4, VOID, 3, g, 0.03);
        stripedLimb(c, [cx - 17, cy - 4], [cx - 24, cy + 6], 1.5, 1.1, g, 3, 3);
        c.limb([cx - 3, cy + 6], [cx - 8, cy + 19], 1.9, 1.35, VOID, 3, g, 0.03);
        stripedLimb(c, [cx - 8, cy + 19], [cx - 13, cy + 34], 1.35, 0.35, g, 3, 3);
        marionetteMask(c, cx, cy - 22, 6.2, 7.6, true, 0);
        cells['pup-body'] = c.finish().toBitmap(2);
    }
    // Collapsed puppet
    {
        const c = new Canvas(68, 34, 22, P_RIM);
        const cx = 34,
            cy = 18;
        const g = c.group();
        c.limb([cx + 2, cy], [cx + 15, cy - 5], 1.5, 1.2, VOID, 2, g, 0.02);
        stripedLimb(c, [cx + 15, cy - 5], [cx + 28, cy + 5], 1.2, 0.35, g, 3, 2);
        stripedLimb(c, [cx + 1, cy + 3], [cx + 25, cy + 7], 1.4, 0.35, g, 3, 2);
        c.poly([[cx - 15, cy - 3], [cx + 3, cy - 1], [cx + 2, cy + 5], [cx - 16, cy + 4]], VOID, 2, g, 0.02);
        for (const bx of [-11, -7, -3]) c.dot(cx + bx, cy + 1, PORCELAIN[4], 1, true);
        stripedLimb(c, [cx - 13, cy - 3], [cx - 26, cy - 10], 1.3, 0.7, g, 2, 3);
        marionetteMask(c, cx - 21, cy + 1, 5.4, 6.4, false, -0.35);
        cells['pup-collapsed'] = c.finish().toBitmap(2);
    }
    // Giant Puppeteer Hand (left / right)
    const makeHand = (flip, seed) => {
        const c = new Canvas(44, 52, seed, P_RIM);
        const x = 22,
            y = 18,
            f = flip ? -1 : 1;
        const grp = c.group();
        stripedLimb(c, [x, y - 14], [x, y - 3], 5, 4, grp, 2, 2);
        c.poly([[x - 5, y - 4], [x + 5, y - 4], [x + 5, y - 2], [x - 5, y - 2]], BRASS, 3, grp);
        c.poly([[x - 5.5, y - 2], [x + 5.5, y - 2], [x + 6.5, y + 5], [x, y + 7], [x - 6.5, y + 5]], PORCELAIN, 3, grp, 0.03);
        [
            [-4.8, -0.26, 16],
            [-1.6, -0.07, 19],
            [1.7, 0.07, 18],
            [4.8, 0.25, 15],
        ].forEach(([dx, ang, ln], i) => {
            const kx = x + dx + Math.sin(ang) * 7,
                ky = y + 6 + Math.cos(ang) * 7;
            const tx = kx + Math.sin(ang * 1.3) * (ln - 7),
                ty = ky + Math.cos(ang * 1.3) * (ln - 7);
            c.limb([x + dx, y + 5.5], [kx, ky], 1.5, 1.0, PORCELAIN, i < 2 ? 4 : 3, grp, 0);
            c.limb([kx, ky], [tx, ty], 1.0, 0.35, PORCELAIN, i < 2 ? 3 : 2, grp, 0);
        });
        c.limb([x - 5.5 * f, y + 2], [x - 13 * f, y + 11], 1.5, 0.5, PORCELAIN, 4, grp, 0);
        c.glow(x, y + 2.5, 4.8, [240, 80, 215], true);
        return c.finish().toBitmap(2);
    };
    cells['pup-hand-l'] = makeHand(false, 23);
    cells['pup-hand-r'] = makeHand(true, 24);
    // Music Box (closed / open + jack)
    const makeBox = (open, seed) => {
        const c = new Canvas(52, 64, seed, P_RIM);
        const x = 22,
            y = 44;
        const g = c.group();
        c.poly([[x - 14, y - 10], [x + 10, y - 10], [x + 10, y + 12], [x - 14, y + 12]], VOID, 2, g, 0.03);
        c.poly([[x + 10, y - 10], [x + 16, y - 14], [x + 16, y + 8], [x + 10, y + 12]], VOID, 1, g, 0.03);
        for (const sx of [-10, -4, 2, 8]) {
            c.poly([[x + sx, y - 9], [x + sx + 2, y - 9], [x + sx + 2, y + 11], [x + sx, y + 11]], PORCELAIN, 3, g, 0);
        }
        c.poly([[x - 14, y + 9], [x + 10, y + 9], [x + 10, y + 12], [x - 14, y + 12]], GOLD, 3, g, 0);
        c.poly([[x - 4, y - 2], [x, y - 2], [x, y + 4], [x - 4, y + 4]], GOLD, 4, g, 0);
        c.dot(x - 2, y + 1, INK);
        const lg = c.group();
        const lift = open ? 12 : 0;
        c.poly([[x - 14, y - 10], [x + 10, y - 10], [x + 16, y - 14 - lift * 0.4], [x - 8, y - 14 - lift]], PORCELAIN, 3, lg, 0.03);
        const kg = c.group();
        c.limb([x + 16, y - 1], [x + 21, y - 1], 1.4, 1.4, GOLD, 3, kg, 0);
        c.limb([x + 21, y - 1], [x + 26, y + 4], 1.2, 1.2, GOLD, 4, kg, 0);
        c.ball(x + 26, y + 4, 2.6, 2.6, GOLD, 5, 0.6, 0.3, kg);
        if (open) {
            const top = y - 34;
            for (let i = 0; i < 6; i++) {
                const y0 = y - 11 - (i / 6) * 23,
                    y1 = y - 11 - ((i + 1) / 6) * 23;
                c.line([x - 2 + (i % 2 ? 4 : -4), y0], [x - 2 + (i % 2 ? -4 : 4), y1], [200, 200, 230], 1, 1, false);
            }
            c.poly([[x - 8, top + 4], [x + 4, top + 4], [x + 2, top + 7], [x - 6, top + 7]], VIOLET, 3, c.group(), 0.02);
            marionetteMask(c, x - 2, top - 2, 5, 6, true, 0);
        }
        return c.finish().toBitmap(2);
    };
    cells['mbox-closed'] = makeBox(false, 25);
    cells['mbox-open'] = makeBox(true, 26);
    packSheet('act2-violet', cells);
}

// ---------------------------------------------------------------------------
// 3. act2-ember: Reckoner + Scarab
// ---------------------------------------------------------------------------
function buildEmber() {
    const cells = {};
    const paintGod = (c, cracked) => {
        const P = (x, y) => [x + 2, y + 2];
        c.glow(...P(46, 6), 9, [255, 185, 95]);
        c.ball(...P(46, 6), 4.6, 4.6, FIRE, 6, 0.7);
        c.poly([...semi(48, 10.5, 7.5, 5.2), ...semi(48, 9.2, 5.2, 2.6).reverse()], GOLD, 4);
        const sg = c.group();
        c.limb(P(63, 12), P(63, 96), 1, 1, GOLD, 3, sg);
        c.poly([P(60, 13), P(68, 8), P(66, 12), P(63, 15)], GOLD, 4, sg);
        const fa = c.group();
        c.limb(P(54, 40), P(62, 48), 2.2, 1.9, OBSIDIAN, 1, fa);
        c.limb(P(50, 72), P(52, 93), 2.2, 1.8, OBSIDIAN, 1, fa);
        c.poly([P(48, 93), P(56, 93), P(57, 96), P(47, 96)], GOLD, 2, fa);
        const ng = c.group();
        c.poly([P(40, 15), P(54, 15), P(59, 41), P(51, 42), P(48, 27), P(40, 26)], LAPIS, 2, ng);
        for (const [sy, xL, xR] of [
            [17, 41, 54],
            [20, 41, 55],
            [23, 41, 56],
            [27, 49, 56.5],
            [31, 50, 57.2],
            [35, 50.5, 58],
            [39, 51, 58.5],
        ]) {
            c.poly([P(xL, sy), P(xR, sy), P(xR, sy + 1.1), P(xL, sy + 1.1)], GOLD, 3, ng, 0);
        }
        const t = c.group();
        c.poly([P(37, 36), P(55, 36), P(53, 58), P(39, 58)], OBSIDIAN, 2, t);
        c.poly([P(37, 36), P(46, 36), P(46, 58), P(39, 58)], OBSIDIAN, 3, t);
        const k = c.group();
        c.poly([P(38, 58), P(54, 58), P(59, 74), P(33, 74)], LINEN, 3, k);
        c.poly([P(44, 58), P(48, 58), P(50, 74), P(42, 74)], GOLD, 3, k);
        c.poly([P(37, 57), P(55, 57), P(55, 60), P(37, 60)], GOLD, 4);
        const nl = c.group();
        c.limb(P(42, 72), P(40, 93), 2.3, 1.9, OBSIDIAN, 3, nl);
        c.poly([P(33, 93), P(43, 93), P(44, 96), P(32, 96)], GOLD, 3, nl);
        c.poly(semi(48, 36, 12, 8), GOLD, 3);
        c.poly(semi(48, 36, 9.8, 6), TURQ, 3);
        c.poly(semi(48, 36, 7.2, 4), LAPIS, 3);
        const hg = c.group();
        c.limb(P(46, 25), P(46, 34), 2.4, 3, OBSIDIAN, 2, hg);
        c.ball(...P(44, 20), 6.5, 5.4, LAPIS, 6, 0.6, 0.3, hg);
        const bg = c.group();
        c.limb(P(38, 21), P(30, 24), 1.8, 1.3, GOLD, 4, bg);
        c.limb(P(30, 24), P(22, 29), 1.3, 0.85, GOLD, 4, bg);
        c.limb(P(22, 29), P(17, 34), 0.85, 0.35, GOLD, 3, bg);
        c.glow(...P(42, 20), cracked ? 4.2 : 2.8, cracked ? [255, 90, 60] : [90, 250, 235], true);
        const na = c.group();
        c.limb(P(38, 39), P(29, 49), 2.4, 2, OBSIDIAN, 3, na);
        c.limb(P(29, 49), P(23, 52), 2, 1.6, GOLD, 3, na);
    };
    const c1 = new Canvas(74, 102, 31);
    paintGod(c1, false);
    cells['reck-body'] = c1.finish().toBitmap(2);
    const c2 = new Canvas(74, 102, 32);
    paintGod(c2, false);
    cells['reck-ghost'] = c2.finish({ tint: [85, 75, 255, 0.48, 0.48, 0], alphaMul: 0.62 }).toBitmap(2);

    const makeGlass = (cracked, seed) => {
        const c = new Canvas(28, 44, seed);
        const cx = 14,
            cy = 22;
        const g = c.group();
        c.limb([cx - 8, cy - 15], [cx - 8, cy + 15], 1, 1, GOLD, 3, g);
        c.limb([cx + 8, cy - 15], [cx + 8, cy + 15], 1, 1, GOLD, 2, g);
        const gl = c.group();
        c.poly([[cx - 6.5, cy - 14], [cx + 6.5, cy - 14], [cx + 1.5, cy - 1], [cx - 1.5, cy - 1]], GLASS, 1, gl, 0.02);
        c.poly([[cx - 1.5, cy + 1], [cx + 1.5, cy + 1], [cx + 6.5, cy + 14], [cx - 6.5, cy + 14]], GLASS, 1, gl, 0.02);
        c.poly([[cx - 1.8, cy - 2], [cx + 1.8, cy - 2], [cx + 1.8, cy + 2], [cx - 1.8, cy + 2]], GLASS, 3, gl, 0);
        const topH = cracked ? 6 : 10;
        c.poly([[cx - topH * 0.5, cy - topH], [cx + topH * 0.5, cy - topH], [cx + 1, cy - 1.5], [cx - 1, cy - 1.5]], FIRE, 3, c.group(), 0.08);
        c.poly([[cx - 6, cy + 13.5], [cx + 6, cy + 13.5], [cx, cy + (cracked ? 5 : 8)]], FIRE, 2, c.group(), 0.08);
        const cap = c.group();
        c.poly([[cx - 10, cy - 17], [cx + 10, cy - 17], [cx + 8.5, cy - 14], [cx - 8.5, cy - 14]], GOLD, 4, cap);
        c.poly([[cx - 8.5, cy + 14], [cx + 8.5, cy + 14], [cx + 10, cy + 17], [cx - 10, cy + 17]], GOLD, 3, cap);
        c.line([cx, cy - 1], [cx, cy + 10], [255, 210, 100], 1);
        c.glow(cx, cy, 5, [130, 245, 255], true, [255, 252, 225]);
        if (cracked) {
            c.line([cx + 4, cy - 12], [cx + 1, cy - 5], [240, 252, 255], 0.95);
            c.line([cx - 4, cy + 6], [cx - 1, cy + 12], [240, 252, 255], 0.95);
        }
        return c.finish().toBitmap(2);
    };
    cells['reck-glass'] = makeGlass(false, 33);
    cells['reck-glass-cracked'] = makeGlass(true, 34);

    // Scarab (shut / open)
    const makeScarab = (open, seed) => {
        const c = new Canvas(60, 56, seed);
        const x = 28,
            y = 34;
        if (!open) {
            c.glow(x - 4, y - 22, 10, [255, 140, 50]);
            c.ball(x - 4, y - 22, 6, 6, CHAR, 6, 0.2);
        }
        const lg = c.group();
        for (const [ax, ay, bx, by, cx2, cy2] of [
            [4, 4, 12, 10, 16, 16],
            [-2, 6, 2, 13, 0, 18],
            [-8, 3, -14, 8, -18, 15],
        ]) {
            c.limb([x + ax, y + ay], [x + bx, y + by], 1.2, 1, OBSIDIAN, 1, lg, 0);
            c.limb([x + bx, y + by], [x + cx2, y + cy2], 1, 0.6, GOLD, 2, lg, 0);
        }
        c.limb([x - 10, y - 4], [x - 12, y - 12], 1.3, 1, OBSIDIAN, 2, lg, 0);
        c.limb([x - 12, y - 12], [x - 8, y - 17], 1, 0.6, GOLD, 3, lg, 0);
        c.ball(x + 2, y + 1, 14, 8, GOLD, 8, 0.2, 0.3, c.group());
        const eg = c.group();
        if (!open) {
            c.ball(x + 3, y - 1, 14, 8.5, LAPIS, 10, 0.4, 0.2, eg, 0.03);
            c.line([x - 10, y - 1], [x + 16, y - 1], GOLD[3], 0.95);
        } else {
            c.poly([[x - 8, y - 4], [x + 2, y - 18], [x + 18, y - 22], [x + 12, y - 4]], LAPIS, 3, eg, 0.03);
            c.poly([[x + 8, y - 2], [x + 30, y - 18], [x + 25, y - 1], [x + 30, y + 8]], TURQ, 3, c.group(null), 0);
        }
        const hg = c.group();
        c.poly([[x - 18, y - 5], [x - 8, y - 8], [x - 6, y + 4], [x - 16, y + 3]], OBSIDIAN, 2, hg, 0.03);
        c.poly([[x - 20, y - 5], [x - 14, y - 9], [x - 12, y - 6]], GOLD, 4, hg, 0);
        c.glow(x - 12, y - 2, 2.2, [90, 250, 230], true);
        return c.finish().toBitmap(2);
    };
    cells['scarab-shut'] = makeScarab(false, 35);
    cells['scarab-open'] = makeScarab(true, 36);
    packSheet('act2-ember', cells);
}

// ---------------------------------------------------------------------------
// 4. act2-ruins: Ironclad + Bitwing
// ---------------------------------------------------------------------------
function buildRuins() {
    const cells = {};
    const makeMech = (purged, shieldGlow, seed) => {
        const c = new Canvas(68, 88, seed);
        const P = (x, y) => [x + 2, y + 2];
        const armour = purged ? CHAR : GUN;
        const tg = c.group();
        c.poly([P(46, 20), P(56, 18), P(59, 40), P(49, 42)], GUN, 1, tg);
        c.poly([P(51, 40), P(57, 40), P(56, 45), P(52, 45)], GUN, 0, tg);
        c.glow(...P(54, 48), purged ? 6.5 : 4.2, [255, 140, 60]);
        const lg = c.group();
        c.limb(P(42, 54), P(46, 67), 3.2, 2.6, armour, 1, lg);
        c.limb(P(46, 67), P(45, 80), 2.6, 2.4, armour, 1, lg);
        c.poly([P(40, 79), P(51, 79), P(52, 83), P(39, 83)], armour, 1, lg);
        c.poly([P(30, 48), P(46, 48), P(44, 56), P(32, 56)], GUN, 1);
        const nl = c.group();
        c.limb(P(33, 54), P(29, 67), 3.4, 2.8, armour, 2, nl);
        c.limb(P(29, 67), P(28, 80), 2.8, 2.6, armour, 2, nl);
        c.poly([P(22, 79), P(34, 79), P(35, 83), P(21, 83)], armour, 2, nl);
        if (!purged) {
            c.poly([P(28, 52), P(37, 52), P(35, 63), P(28, 62)], GUN, 3);
            c.poly([P(25, 66), P(32, 65), P(33, 74), P(26, 75)], GUN, 3);
        }
        const t = c.group();
        if (purged) {
            c.poly([P(29, 28), P(46, 26), P(47, 47), P(31, 48)], CHAR, 1, t);
            c.glow(...P(38, 37), 8.5, [255, 120, 40], true);
            c.ball(...P(38, 37), 3.4, 3.4, FIRE, 6, 1);
        } else {
            c.poly([P(26, 26), P(38, 24), P(38, 47), P(30, 48)], GUN, 3, t);
            c.poly([P(38, 24), P(48, 23), P(50, 46), P(38, 47)], GUN, 2, t);
        }
        const h = c.group();
        c.poly([P(32, 12), P(42, 10), P(46, 17), P(41, 23), P(32, 22)], purged ? CHAR : GUN, 3, h);
        c.poly([P(40, 11), P(49, 5), P(46, 9), P(44, 13)], GUN, 2, h);
        c.line(P(33, 17), P(38, 16), [110, 240, 255], 1, 1, true, [60, 160, 220]);
        const fa = c.group();
        c.limb(P(48, 28), P(51, 39), 2.6, 2.2, armour, 1, fa);
        c.limb(P(51, 39), P(42, 42), 2.2, 2, armour, 1, fa);
        if (!purged) {
            c.limb(P(44, 42), P(14, 44), 1.8, 1.6, GUN, 1, fa);
            c.ball(...P(49, 23), 5, 5, GUN, 6, -0.6);
        }
        const na = c.group();
        c.limb(P(26, 28), P(22, 40), 3, 2.6, armour, 3, na);
        c.limb(P(22, 40), P(18, 44), 2.6, 2.4, armour, 3, na);
        if (!purged) {
            const sg = c.group();
            const sp = shieldGlow ? ICE : GUN;
            c.poly([P(6, 28), P(19, 26), P(21, 50), P(13, 58), P(5, 50)], sp, shieldGlow ? 4 : 3, sg);
            c.ring(...P(13, 42), 4, 4, [239, 185, 99], 0.9);
            c.poly([P(20, 18), P(32, 16), P(35, 28), P(22, 32)], GUN, 3);
            if (shieldGlow) c.glow(...P(13, 42), 14, [120, 225, 255], true);
        } else {
            c.line(P(18, 44), P(2, 8), [255, 120, 230], 1, 2, true, [220, 60, 200]);
            c.line(P(18, 44), P(3, 9), [255, 240, 255], 1);
        }
        return c.finish().toBitmap(2);
    };
    cells['iron-armour'] = makeMech(false, false, 41);
    cells['iron-shield'] = makeMech(false, true, 42);
    cells['iron-purged'] = makeMech(true, false, 43);
    {
        const c = new Canvas(18, 12, 44);
        c.limb([3, 6], [14, 6], 2.4, 1.0, GUN, 4);
        c.glow(15, 6, 2.6, [90, 240, 255], true);
        cells['iron-bit'] = c.finish().toBitmap(2);
    }
    const makePod = (bare, seed) => {
        const c = new Canvas(40, 36, seed);
        const x = 20,
            y = 18;
        const g = c.group();
        c.poly([[x - 12, y - 4], [x - 4, y - 11], [x + 10, y - 9], [x + 14, y], [x + 10, y + 9], [x - 4, y + 11], [x - 12, y + 4]], bare ? CHAR : GUN, 3, g, 0.05);
        c.poly([[x - 4, y - 11], [x + 10, y - 9], [x + 14, y], [x - 2, y]], bare ? CHAR : GUN, 4, g, 0.04);
        c.line([x - 9, y - 1], [x - 3, y - 2], [110, 240, 255], 1, 1, true, [60, 160, 220]);
        if (bare) {
            c.glow(x + 3, y + 2, 7, [255, 120, 40], true);
            c.ball(x + 3, y + 2, 3, 3, FIRE, 6, 1);
        }
        c.glow(x + 15, y + 2, 3.5, [255, 140, 60]);
        return c.finish().toBitmap(2);
    };
    cells['bitwing-pod'] = makePod(false, 45);
    cells['bitwing-bare'] = makePod(true, 46);
    packSheet('act2-ruins', cells);
}

// ---------------------------------------------------------------------------
// 5. act2-lunar: Umbra + Shade
// ---------------------------------------------------------------------------
function buildLunar() {
    const cells = {};
    const U_RIM = [240, 96, 204];
    const VANGUARD = [
        [0, 5], [6, 5], [4, 0], [10, 1], [15, 5], [21, 6], [24, 7],
        [24, 9], [21, 10], [15, 11], [10, 15], [4, 16], [6, 11], [0, 11],
    ];
    {
        const c = new Canvas(44, 32, 51, U_RIM);
        const P = (x, y) => [8 + (24 - x) * 1.25, 6 + y * 1.25];
        const g = c.group();
        c.poly(VANGUARD.map(([x, y]) => P(x, y)), VOID, 2, g, 0.05);
        c.poly([P(0, 5), P(6, 5), P(4, 0), P(10, 1), P(15, 5), P(21, 6), P(24, 7), P(24, 8), P(0, 8)], VOID, 4, g, 0.05);
        c.poly([P(3, 6), P(6, 6), P(6, 10), P(3, 10)], VOID, 1, g, 0);
        c.line(P(12, 7), P(17, 7), [255, 60, 90], 1, 2, true, [200, 30, 80]);
        cells['umbra-hull'] = c.finish().toBitmap(2);
    }
    {
        const c = new Canvas(44, 32, 52, U_RIM);
        const x = 18,
            y = 16;
        const P = (dx, dy) => [x + dx, y + dy];
        const g = c.group();
        c.poly([P(-12, 0), P(-2, -6), P(6, -8), P(14, -5), P(10, 0), P(14, 5), P(6, 8), P(-2, 6)], VOID, 2, g, 0.05, true);
        c.poly([P(-12, 0), P(-2, -6), P(6, -8), P(14, -5), P(10, 0)], VOID, 3, g, 0.05, true);
        c.line(P(-7, -1), P(-2, -2), [255, 60, 90], 1, 1, true, [200, 30, 80]);
        cells['shade-body'] = c.finish().toBitmap(2);
    }
    packSheet('act2-lunar', cells);
}

// ---------------------------------------------------------------------------
// 6. act2-rift: Arbiter (Living Tribunal) + Bailiff
// ---------------------------------------------------------------------------
function buildRift() {
    const cells = {};
    const FACE_COL = {
        law: { eye: [155, 248, 255], halo: [70, 195, 255], pal: GOLD },
        wrath: { eye: [255, 115, 60], halo: [255, 50, 35], pal: REDSTAR },
        mercy: { eye: [255, 235, 160], halo: [240, 185, 65], pal: GOLD },
    };
    const drawHead = (c, cx, cy, active, solo = false) => {
        const P = (dx, dy) => [cx + dx, cy + dy];
        const hg = c.group();
        c.poly([P(0, -13), P(-9, -11.5), P(-14.5, -6), P(-16.5, 2), P(-15.5, 9.5), P(-10.5, 10.5), P(-8, 7), P(0, 7.5)], VIOLET, 3, hg, 0.04, true);
        c.poly([P(0, -13), P(9, -11.5), P(14.5, -6), P(16.5, 2), P(15.5, 9.5), P(10.5, 10.5), P(8, 7), P(0, 7.5)], VIOLET, 1, hg, 0.04, true);
        c.poly([P(-10.5, -6), P(10.5, -6), P(11.5, 7.5), P(-11.5, 7.5)], VOID, 0, hg, 0);
        if (!solo) {
            const lk = active === 'law' ? 'wrath' : active === 'wrath' ? 'mercy' : 'law';
            const rk = active === 'law' ? 'mercy' : active === 'wrath' ? 'law' : 'wrath';
            c.poly([P(-6.5, -4.5), P(-11, -2.5), P(-12.8, 1.5), P(-11, 5.5), P(-9.5, 8.5), P(-6.5, 8)], FACE_COL[lk].pal, 3, c.group(), 0.02);
            c.poly([P(6.5, -4.5), P(11, -2.5), P(12.8, 1.5), P(11, 5.5), P(9.5, 8.5), P(6.5, 8)], FACE_COL[rk].pal, 1, c.group(), 0.02);
        }
        const fg = c.group();
        const fc = FACE_COL[active];
        c.poly([P(-6.5, -6), P(0, -7), P(0, 10.8), P(-4.2, 9.8), P(-6.8, 3)], fc.pal, 4, fg, 0.02);
        c.poly([P(0, -7), P(6.5, -6), P(6.8, 3), P(4.2, 9.8), P(0, 10.8)], fc.pal, 2, fg, 0.02);
        c.line(P(-5.2, -2.2), P(5.2, -2.2), GOLD[1], 0.9);
        c.line(P(-2.8, 6.5), P(2.8, 6.5), GOLD[0], 0.95);
        if (active === 'mercy') {
            c.poly([P(-7.2, -6.5), P(7.2, -6.5), P(6.8, -0.5), P(0, 0.8), P(-6.8, -0.5)], VIOLET, 2, hg, 0.03, true);
            c.line(P(-4.5, 1.2), P(-1.8, 1.2), GOLD[0], 1);
            c.line(P(1.8, 1.2), P(4.5, 1.2), GOLD[0], 1);
        } else {
            for (const sx of [-1, 1]) {
                const [ex, ey] = P(sx * 3.1, -0.2);
                c.glow(ex, ey, 2.5, fc.halo, true, [255, 255, 255]);
                c.line([ex - 2, ey], [ex + 2, ey], fc.eye, 0.95);
                c.line([ex, ey - 2], [ex, ey + 2], fc.eye, 0.95);
            }
        }
    };
    for (const kind of ['law', 'wrath', 'mercy']) {
        const c = new Canvas(40, 30, 61 + kind.length);
        drawHead(c, 20, 16, kind, true);
        cells[`arb-head-${kind}`] = c.finish().toBitmap(2);
    }
    // Full Living Tribunal Titan body (with law head as default icon / body)
    {
        const c = new Canvas(96, 120, 65);
        const cx = 48,
            cy = 52;
        const P = (dx, dy) => [cx + dx, cy + dy];
        const bg = c.group();
        c.poly([P(3, 20), P(11.5, 19), P(14.5, 41), P(7.5, 42)], GOLD, 2, bg, 0.02);
        c.poly([P(8, 43), P(15, 42.5), P(16.5, 54), P(15, 63), P(10.5, 63), P(9, 53)], GOLD, 2, bg, 0.02);
        c.poly([P(-11.5, 19), P(-3, 20), P(-7.5, 42), P(-14.5, 41)], GOLD, 4, bg, 0.02);
        c.poly([P(-15, 42.5), P(-8, 43), P(-9, 53), P(-10.5, 63), P(-15, 63), P(-16.5, 54)], GOLD, 4, bg, 0.02);
        c.poly([P(-16, -15), P(-7, -18.5), P(0, -18.5), P(0, -3), P(-13.5, -2.5), P(-18, -9)], GOLD, 4, bg, 0.02);
        c.poly([P(0, -18.5), P(7, -18.5), P(16, -15), P(18, -9), P(13.5, -2.5), P(0, -3)], GOLD, 2, bg, 0.02);
        c.poly([P(-13, -2.5), P(0, -3), P(0, 15), P(-9.5, 14)], GOLD, 3, bg, 0.02);
        c.poly([P(0, -3), P(13, -2.5), P(9.5, 14), P(0, 15)], GOLD, 2, bg, 0.02);
        c.poly([P(-10.5, 14), P(10.5, 14), P(4, 23), P(-4, 23)], GOLD, 3, bg, 0.02);
        const na = c.group();
        c.ball(...P(-17.5, -11.5), 5.2, 4.8, GOLD, 6, 0.5, 0.2, na);
        c.limb(P(-18.5, -10), P(-28, 1), 4, 3, GOLD, 4, na, 0.02);
        c.limb(P(-28, 1), P(-37, 11), 3, 2.2, GOLD, 4, na, 0.02);
        const fa = c.group();
        c.ball(...P(17.5, -11.5), 5, 4.6, GOLD, 6, -0.2, 0.2, fa);
        c.limb(P(18.5, -10), P(28, -1.5), 3.8, 2.8, GOLD, 2, fa, 0.02);
        c.limb(P(28, -1.5), P(36, 4), 2.8, 2.1, GOLD, 3, fa, 0.02);
        const [sx, sy] = P(0, -8);
        c.glow(sx, sy, 8.8, [110, 235, 255], true, [255, 255, 255]);
        c.line([sx - 12, sy], [sx + 12, sy], [225, 252, 255], 0.95);
        c.line([sx, sy - 9.5], [sx, sy + 14], [225, 252, 255], 0.95);
        cells['arb-body'] = c.finish().toBitmap(2);
    }
    // Arbiter icon (body + law head)
    {
        const c = new Canvas(96, 120, 66);
        const cx = 48,
            cy = 52;
        drawHead(c, cx, cy - 35, 'law', false);
        const P = (dx, dy) => [cx + dx, cy + dy];
        const bg = c.group();
        c.poly([P(-16, -15), P(-7, -18.5), P(7, -18.5), P(16, -15), P(12, 20), P(-12, 20)], GOLD, 3, bg, 0.02);
        c.glow(...P(0, -8), 8, [110, 235, 255], true, [255, 255, 255]);
        cells['arb-icon'] = c.finish().toBitmap(2);
    }
    // Bailiff (calm / wrath)
    const makeBailiff = (calm, seed) => {
        const c = new Canvas(52, 56, seed);
        const x = 32,
            y = 26;
        const rg = c.group();
        c.poly([[x - 8, y - 4], [x + 8, y - 4], [x + 13, y + 26], [x - 13, y + 26]], VIOLET, 2, rg, 0.04, true);
        c.poly([[x - 8, y - 4], [x, y - 4], [x, y + 26], [x - 13, y + 26]], VIOLET, 3, rg, 0.04, true);
        c.poly([[x - 13, y + 23], [x + 13, y + 23], [x + 13, y + 26], [x - 13, y + 26]], GOLD, 3, rg, 0);
        c.poly([[x - 1.5, y - 2], [x + 1.5, y - 2], [x + 2, y + 23], [x - 2, y + 23]], GOLD, 3, rg, 0);
        const hg = c.group();
        c.poly([[x, y - 22], [x - 7, y - 19], [x - 10, y - 10], [x - 9, y - 2], [x + 9, y - 2], [x + 10, y - 10], [x + 7, y - 19]], VIOLET, 2, hg, 0.04, true);
        c.poly([[x - 6, y - 15], [x + 6, y - 15], [x + 6.5, y - 3], [x - 6.5, y - 3]], VOID, 0, hg, 0);
        const fg = c.group();
        const fp = calm ? GOLD : REDSTAR;
        c.poly([[x - 4.5, y - 13], [x, y - 13.5], [x, y - 2.5], [x - 4.5, y - 6]], fp, 4, fg, 0.02);
        c.poly([[x, y - 13.5], [x + 4.5, y - 13], [x + 4.5, y - 6], [x, y - 2.5]], fp, 2, fg, 0.02);
        if (calm) {
            c.line([x - 3.2, y - 9], [x - 1.3, y - 9], GOLD[0], 1);
            c.line([x + 1.3, y - 9], [x + 3.2, y - 9], GOLD[0], 1);
        } else {
            c.glow(x - 2.2, y - 9, 1.6, [255, 80, 50], true, [255, 220, 150]);
            c.glow(x + 2.2, y - 9, 1.6, [255, 80, 50], true, [255, 220, 150]);
        }
        c.limb([x - 14, y - 20], [x - 14, y + 26], 0.9, 0.9, GOLD, 3, c.group(), 0);
        const l = [x - 24, y - 19],
            r = [x - 4, y - 19];
        c.limb(l, r, 0.8, 0.8, GOLD, 4, c.group(), 0);
        for (const e of [l, r]) {
            c.line(e, [e[0] - 4, e[1] + 9], GOLD[3], 0.9, 1, false);
            c.line(e, [e[0] + 4, e[1] + 9], GOLD[3], 0.9, 1, false);
            c.poly([[e[0] - 5, e[1] + 9], [e[0] + 5, e[1] + 9], [e[0] + 3, e[1] + 12], [e[0] - 3, e[1] + 12]], GOLD, 4);
        }
        c.glow(l[0], l[1] + 8, 3, [240, 96, 204], true);
        return c.finish().toBitmap(2);
    };
    cells['bailiff-calm'] = makeBailiff(true, 67);
    cells['bailiff-wrath'] = makeBailiff(false, 68);
    packSheet('act2-rift', cells);
}

fs.mkdirSync(OUT, { recursive: true });
buildFrontier();
buildViolet();
buildEmber();
buildRuins();
buildLunar();
buildRift();
console.log('Generated all 6 Act 2 boss sprite sheets in web/assets/bosses/');
