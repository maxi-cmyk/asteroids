// Pure minimal QR Code SVG generator (ISO/IEC 18004 Byte mode, EC Level L, Versions 1-4).
const VERSIONS = [
    { version: 1, size: 21, dataBytes: 19, ecBytes: 7, align: [] },
    { version: 2, size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
    { version: 3, size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
    { version: 4, size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] },
];

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
    let x = 1;
    for (let i = 0; i < 255; i++) {
        EXP[i] = x;
        EXP[i + 255] = x;
        LOG[x] = i;
        x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
    }
}

function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const buf = new Uint8Array(data.length + ecCount);
    buf.set(data, 0);
    for (let i = 0; i < data.length; i++) {
        const coef = buf[i];
        if (coef === 0) continue;
        for (let j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], coef);
    }
    return buf.subarray(data.length);
}

function buildCodewords(textBytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(textBytes.length, 8);
    for (const b of textBytes) pushBits(b, 8);
    const capBits = spec.dataBytes * 8;
    const term = Math.min(4, capBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = new Uint8Array(spec.dataBytes);
    for (let i = 0; i < bits.length / 8; i++) {
        let byte = 0;
        for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
        data[i] = byte;
    }
    let padToggle = 0;
    for (let i = bits.length / 8; i < spec.dataBytes; i++) {
        data[i] = padToggle ? 0x11 : 0xec;
        padToggle ^= 1;
    }
    const ec = rsEncode(data, spec.ecBytes);
    const out = new Uint8Array(data.length + ec.length);
    out.set(data, 0);
    out.set(ec, data.length);
    return out;
}

function placePatterns(size, align) {
    const mod = new Uint8Array(size * size);
    const fn = new Uint8Array(size * size);
    const set = (x, y, dark) => {
        if (x < 0 || y < 0 || x >= size || y >= size) return;
        const idx = y * size + x;
        mod[idx] = dark ? 1 : 0;
        fn[idx] = 1;
    };
    const finder = (ox, oy) => {
        for (let dy = -1; dy <= 7; dy++) {
            for (let dx = -1; dx <= 7; dx++) {
                const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
                const dark =
                    inside &&
                    (dx === 0 ||
                        dx === 6 ||
                        dy === 0 ||
                        dy === 6 ||
                        (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
                set(ox + dx, oy + dy, dark);
            }
        }
    };
    finder(0, 0);
    finder(size - 7, 0);
    finder(0, size - 7);

    if (align.length >= 2) {
        const c = align[1];
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const dark = Math.max(Math.abs(dx), Math.abs(dy)) !== 1;
                set(c + dx, c + dy, dark);
            }
        }
    }

    for (let i = 8; i < size - 8; i++) {
        set(i, 6, i % 2 === 0);
        set(6, i, i % 2 === 0);
    }
    set(8, size - 8, true);

    // Reserve format strips
    for (let i = 0; i < 9; i++) {
        if (i !== 6) {
            fn[8 * size + i] = 1;
            fn[i * size + 8] = 1;
        }
    }
    for (let i = size - 8; i < size; i++) {
        fn[8 * size + i] = 1;
        if (i !== size - 8) fn[i * size + 8] = 1;
    }
    return { mod, fn };
}

function formatBits(mask) {
    // EC level L = 01
    let d = (0b01 << 3) | mask;
    let rem = d << 10;
    for (let i = 14; i >= 10; i--) {
        if ((rem >>> i) & 1) rem ^= 0b10100110111 << (i - 10);
    }
    return ((d << 10) | rem) ^ 0b101010000010010;
}

function applyFormat(mod, size, mask) {
    const bits = formatBits(mask);
    for (let i = 0; i < 15; i++) {
        const bit = (bits >>> i) & 1;
        if (i < 6) mod[i * size + 8] = bit;
        else if (i < 8) mod[(i + 1) * size + 8] = bit;
        else mod[(size - 15 + i) * size + 8] = bit;

        if (i < 8) mod[8 * size + (size - 1 - i)] = bit;
        else if (i < 9) mod[8 * size + 7] = bit;
        else mod[8 * size + (14 - i)] = bit;
    }
}

function placeData(mod, fn, size, codewords) {
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let up = true;
    for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
            const y = up ? size - 1 - step : step;
            for (const x of [col, col - 1]) {
                const idx = y * size + x;
                if (fn[idx]) continue;
                const bit =
                    bitIdx < totalBits ? (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1 : 0;
                bitIdx++;
                mod[idx] = bit;
            }
        }
        up = !up;
    }
}

function penaltyScore(mod, size) {
    let score = 0;
    for (let y = 0; y < size; y++) {
        let runH = 1;
        let runV = 1;
        for (let x = 1; x < size; x++) {
            if (mod[y * size + x] === mod[y * size + x - 1]) runH++;
            else {
                if (runH >= 5) score += 3 + (runH - 5);
                runH = 1;
            }
            if (mod[x * size + y] === mod[(x - 1) * size + y]) runV++;
            else {
                if (runV >= 5) score += 3 + (runV - 5);
                runV = 1;
            }
        }
        if (runH >= 5) score += 3 + (runH - 5);
        if (runV >= 5) score += 3 + (runV - 5);
    }
    for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
            const c = mod[y * size + x];
            if (
                c === mod[y * size + x + 1] &&
                c === mod[(y + 1) * size + x] &&
                c === mod[(y + 1) * size + x + 1]
            ) {
                score += 3;
            }
        }
    }
    return score;
}

export function encodeQrMatrix(text) {
    const bytes = new TextEncoder().encode(String(text));
    const spec = VERSIONS.find((v) => bytes.length + 2 <= v.dataBytes);
    if (!spec) throw new RangeError(`QR payload too long (${bytes.length} bytes, max 78)`);

    const codewords = buildCodewords(bytes, spec);
    const { size, align } = spec;
    const { mod: base, fn } = placePatterns(size, align);
    placeData(base, fn, size, codewords);

    const maskFns = [
        (x, y) => (x + y) % 2 === 0,
        (_x, y) => y % 2 === 0,
        (x) => x % 3 === 0,
        (x, y) => (x + y) % 3 === 0,
        (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
        (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
        (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
        (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ];

    let bestMod = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
        const trial = new Uint8Array(base);
        const rule = maskFns[m];
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const idx = y * size + x;
                if (!fn[idx] && rule(x, y)) trial[idx] ^= 1;
            }
        }
        applyFormat(trial, size, m);
        const score = penaltyScore(trial, size);
        if (score < bestScore) {
            bestScore = score;
            bestMod = trial;
        }
    }
    return { size, version: spec.version, modules: bestMod };
}

export function qrSvg(text, { margin = 2 } = {}) {
    const { size, modules } = encodeQrMatrix(text);
    const total = size + margin * 2;
    let d = '';
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (modules[y * size + x]) d += `M${x + margin},${y + margin}h1v1h-1z`;
        }
    }
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" ` +
        `shape-rendering="crispEdges" role="img" aria-label="Join QR code">` +
        `<rect width="${total}" height="${total}" fill="#eef8ff"/>` +
        `<path d="${d}" fill="#050b16"/></svg>`
    );
}
