// Act 2 boss & mini-boss entries in KINDS (src/boss/scene.mjs), mirroring BossKind 12..23.

export const syzygy = {
    id: 'syzygy',
    name: 'Syzygy',
    region: 'act2-frontier',
    mini: false,
    size: [140, 140],
    phases: [0.65, 0.35],
    hull: null,
    aux: { alive: 0, survivor: 1, align: 2, tether: 3, nova: 4, well: 5, phase: 6 },
};
export const puppeteer = {
    id: 'puppeteer',
    name: 'Puppeteer',
    region: 'act2-violet',
    mini: false,
    size: [150, 180],
    phases: [0.5],
    hull: null,
    aux: { phase2: 0, strings: 1, collapse: 2, oneHand: 3 },
};
export const reckoner = {
    id: 'reckoner',
    name: 'Reckoner',
    region: 'act2-ember',
    mini: false,
    size: [160, 204],
    phases: [0.65, 0.3],
    hull: null,
    aux: { ghost: 0, sand: 1, flip: 2, cracked: 3, slow: 4 },
};
export const ironclad = {
    id: 'ironclad',
    name: 'Ironclad',
    region: 'act2-ruins',
    mini: false,
    size: [140, 176],
    phases: [0.55, 0.25],
    hull: null,
    aux: { plates: 0, shield: 1, purged: 2, dash: 3 },
};
export const umbra = {
    id: 'umbra',
    name: 'Umbra',
    region: 'act2-lunar',
    mini: false,
    size: [88, 64],
    phases: [0.65, 0.32],
    hull: null,
    aux: { mode: 0, shield: 1, echoX: 2, echoY: 3 },
};
export const arbiter = {
    id: 'arbiter',
    name: 'Arbiter',
    region: 'act2-rift',
    mini: false,
    size: [192, 240],
    phases: [0.65, 0.35],
    hull: null,
    // Mirrors AUX_ARB_* in native/boss/fights/arbiter/data.h; x, y is the pelvis.
    aux: {
        face: 0,
        split: 1,
        contempt: 2,
        tilt: 3,
        pull: 4,
        yaw: 5,
        convict: 6,
        verdict: 7,
        weak: 8,
        weakX: 9,
        weakY: 10,
        weakAt: 11,
        gavel: 12,
        walk: 13,
        move: 14,
        gather: 15,
    },
};

export const binary = {
    id: 'binary',
    name: 'Binary',
    region: 'act2-frontier',
    mini: true,
    size: [110, 110],
    phases: [0.5],
    hull: null,
    aux: { alive: 0, survivor: 1, align: 2, tether: 3, nova: 4, well: 5, phase: 6 },
};
export const musicbox = {
    id: 'musicbox',
    name: 'Music Box',
    region: 'act2-violet',
    mini: true,
    size: [104, 128],
    phases: [],
    hull: null,
    aux: { wound: 4, open: 5 },
};
export const scarab = {
    id: 'scarab',
    name: 'Scarab',
    region: 'act2-ember',
    mini: true,
    size: [120, 112],
    phases: [],
    hull: null,
    aux: { open: 5 },
};
export const bitwing = {
    id: 'bitwing',
    name: 'Bitwing',
    region: 'act2-ruins',
    mini: true,
    size: [110, 110],
    phases: [],
    hull: null,
    aux: { alive: 4 },
};
export const shade = {
    id: 'shade',
    name: 'Shade',
    region: 'act2-lunar',
    mini: true,
    size: [88, 64],
    phases: [],
    hull: null,
    aux: { solid: 4 },
};
export const bailiff = {
    id: 'bailiff',
    name: 'Bailiff',
    region: 'act2-rift',
    mini: true,
    size: [104, 112],
    phases: [],
    hull: null,
    aux: { tilt: 3, pull: 4, wrath: 5 },
};

export const ACT2_KINDS = Object.freeze([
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
]);
