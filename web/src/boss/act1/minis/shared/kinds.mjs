// The mini-bosses' entries in KINDS (src/boss/scene.mjs): sheet, size and named aux slots,
// mirroring their fights' AUX_* enums (nextSteps.md R7 M7).

// Picket
export const picket = {
    id: 'picket',
    name: 'Picket',
    region: 'frontier',
    mini: true,
    size: [150, 150],
    phases: [],
    hull: 'dart',
    aux: { open: 0, busy: 1 },
};

// Shardling
export const shardling = {
    id: 'shardling',
    name: 'Shardling',
    region: 'violet',
    mini: true,
    size: [170, 170],
    phases: [],
    hull: 'lancer',
    aux: { spin: 2, tilt: 5, axis: 6 },
};

// Kindle (Wave 13 Ember Wastes mini-boss, S10.2)
export const kindle = {
    id: 'cinderling',
    name: 'Kindle',
    region: 'ember',
    mini: true,
    size: [140, 140],
    phases: [],
    hull: 'wasp',
    aux: { orbit: 0, open: 1 },
};

// Gunnery
export const gunnery = {
    id: 'gunnery',
    name: 'Gunnery',
    region: 'ruins',
    mini: true,
    size: [200, 108],
    phases: [],
    hull: 'hammer',
    aux: { firing: 0 },
};

// Moonjelly
export const moonjelly = {
    id: 'moonjelly',
    name: 'Moonjelly',
    region: 'lunar',
    mini: true,
    size: [150, 190],
    phases: [],
    hull: 'moth',
    aux: { clock: 0, squeeze: 1, lean: 2 },
};

// Solstice (Wave 28 The Rift Quasi-Star Dyson Sphere mini-boss, S10.3)
export const solstice = {
    id: 'lensimp',
    name: 'Solstice',
    region: 'rift',
    mini: true,
    size: [160, 160],
    phases: [],
    hull: 'comet',
    aux: { phase: 0, cracked: 1 },
};
