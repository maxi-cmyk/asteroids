// The Arbiter's geometry, mirroring native/boss/fights/arbiter/ (data.h, own.h, jurors.h): body
// points from the pelvis (boss x, y), the halo's ten juror seats, each juror's marked spot and key,
// and the hazard styles its walls carry in `e`. The renderer, the pilots and the tests read these;
// a test checks them against the engine (tests/boss/arbiter.test.mjs).

export const ARBITER = Object.freeze({
    kind: 17,
    rail: { x: 404, x0: 370, x1: 430, y0: 128, y1: 184, lean: 30, riseY: 100 },
    head: [0, -90],
    chest: [-6, -40],
    wristUp: [43, -91],
    wristDown: [8, -30],
    pan: [-62, 14],
    maskArc: 14,
    haloR: 30,
    seats: 10,
    jurorKey: [12, -12],
    jurorKeyR: 6,
    // Juror timings (ms from waking): the Law beam, the arc down, the attack, the way back.
    juror: { wake: 300, arrive: 900, attack: 3100, back: 500 },
    crescentHalf: 44,
    style: {
        strike: 21,
        shock: 22,
        words: 24,
        crescent: 25,
        chain: 26,
        bars: 27,
        stamp: 28,
        mark: 29,
    },
    // aux[15]: what is gathering light.
    gather: { none: 0, wrist: 2, pans: 3, halo: 4, wrath: 5, law: 6, mercy: 7 },
    // aux[11]: where the weak point has surfaced.
    at: { chest: 0, wrist: 1, pan: 2, halo: 3 },
    // aux[14]: the titan's move.
    move: { hold: 0, row: 1, away: 2, lean: 3, rise: 4 },
});

// The ten jurors, in halo-seat order: name, class (wall, ranged, field, charger), and where each
// lands ([x, y]; y null means your row). x is also kept 100 px clear of the titan.
export const JURORS = Object.freeze([
    { id: 'chain', name: 'Chain', type: 'wall', spot: [250, null] },
    { id: 'ledger', name: 'Ledger', type: 'ranged', spot: [250, 135] },
    { id: 'quill', name: 'Quill', type: 'ranged', spot: [270, 110] },
    { id: 'bell', name: 'Bell', type: 'field', spot: [250, null] },
    { id: 'blindfold', name: 'Blindfold', type: 'field', spot: [260, 60] },
    { id: 'purse', name: 'Coin purse', type: 'ranged', spot: [260, 135] },
    { id: 'sword', name: 'Sword of judgement', type: 'charger', spot: [300, null] },
    { id: 'key', name: 'Key', type: 'wall', spot: [230, 60] },
    { id: 'lantern', name: 'Lantern', type: 'ranged', spot: [280, 135] },
    { id: 'book', name: 'Oath book', type: 'ranged', spot: [260, 135] },
]);

// Where a body point is, for a boss at (x, y).
export const arbPoint = (boss, p) => [boss.x + p[0], boss.y + p[1]];
// Seat i on the halo.
export function arbSeat(boss, i) {
    const a = -Math.PI / 2 + (i / ARBITER.seats) * Math.PI * 2;
    return [
        boss.x + ARBITER.head[0] + Math.cos(a) * ARBITER.haloR,
        boss.y + ARBITER.head[1] + Math.sin(a) * ARBITER.haloR,
    ];
}
// Mask k on the carousel (0 Wrath, 1 Law, 2 Mercy) for head angle `yaw`: where, and how
// squarely it faces you (cos).
export function arbMask(boss, yaw, k) {
    const a = yaw + (k * Math.PI * 2) / 3;
    return {
        x: boss.x + ARBITER.head[0] + Math.sin(a) * ARBITER.maskArc,
        y: boss.y + ARBITER.head[1],
        c: Math.cos(a),
    };
}
