// Boss scene ABI. The engine (native/bridge.cpp) writes the legacy boss header at
// 512..524 and the detail block at BOSS_AT; everything the UI knows about a fight
// is decoded here so no other module carries magic offsets.
import { S, BOSS, BOSS_AT, SCENE_FLOATS } from '../runtime/scene-layout.mjs';
import sentinel from './act1/bosses/sentinel/kind.mjs';
import ringwarden from './act1/bosses/ringwarden/kind.mjs';
import bastion from './act1/bosses/bastion/kind.mjs';
import tidecaller from './act1/bosses/tidecaller/kind.mjs';
import zodiarch from './act1/bosses/zodiarch/kind.mjs';
import ninefold from './act1/bosses/ninefold/kind.mjs';
import {
    picket,
    shardling,
    kindle,
    gunnery,
    moonjelly,
    solstice,
} from './act1/minis/shared/kinds.mjs';
import { ACT2_KINDS } from './act2/kinds.mjs';
export {
    SIGNS,
    SIGN_KEY,
    SIGN_EMIT,
    SIGN_CHARGE,
    ZOD_STYLE,
    ZODIARCH,
    zodiarchPath,
    ZOD_HEAD,
    zodLocal,
} from './act1/bosses/zodiarch/geometry.mjs';
export { RAM_LANE } from './act1/bosses/bastion/kind.mjs';
export { NINEFOLD } from './act1/bosses/ninefold/kind.mjs';
export { ARBITER, JURORS, arbPoint, arbSeat, arbMask } from './act2/bosses/arbiter/geometry.mjs';
export { BOSS_AT, SCENE_FLOATS };
const PARTS_AT = BOSS_AT + BOSS.PARTS.at,
    PART_STRIDE = BOSS.PARTS.stride,
    PART_COUNT = BOSS.PARTS.count;
const SHOTS_AT = BOSS_AT + BOSS.SHOTS.at,
    SHOT_STRIDE = BOSS.SHOTS.stride,
    SHOT_COUNT = BOSS.SHOTS.count;
const HAZARDS_AT = BOSS_AT + BOSS.HAZARDS.at,
    HAZARD_STRIDE = BOSS.HAZARDS.stride,
    HAZARD_COUNT = BOSS.HAZARDS.count;

export const SHOT = Object.freeze({
    needle: 0,
    shard: 1,
    bolt: 2,
    sine: 3,
    pellet: 4,
    missile: 5,
    mine: 6,
    lob: 7,
    spore: 8,
    ember: 9,
    curve: 10,
    fast: 11,
    fireball: 12,
    nova: 13,
    sun: 14,
    meteor: 15,
    coin: 16, // the Arbiter's coin purse: bounces off the top and bottom edges
    letter: 17, // the oath book's spiral letters (shootable)
    ink: 18, // the quill's ink drops
});
export const HAZARD = Object.freeze({
    lane: 0,
    pool: 1,
    beam: 2,
    ring: 3,
    arm: 4,
    tell: 5,
    arc: 6,
    aim: 7,
    pull: 8,
    burn: 9,
});
export const PART = Object.freeze({
    blade: 0,
    panel: 1,
    hard: 2,
    bubble: 3,
    star: 4,
    sign: 6, // a zodiac creature the Zodiarch threw (slot = sign); r is how far it has formed
    tail: 7, // one of Ninefold's tails (slot = tail)
    decoy: 8, // one of Ninefold's illusions
    plate: 9, // one of the Sentinel's plates (slot = plate); state 1 warned, 2 thrown, 3 shed
    engine: 10, // one of the Bastion's engines (slot 0 top, 1 bottom); state 1 dead
    body: 11, // Syzygy / Binary orbiting star body
    string: 12, // Puppeteer glowing string
    hand: 13, // Puppeteer phase 2 hand
    armour: 14, // Ironclad destructible armour plate
    bit: 15, // Ironclad / Bitwing orbiting funnel bit
    head: 16, // Arbiter phase 3 floating head
    crank: 17, // Music Box brass crank
    juror: 18, // one of the Arbiter's ten jurors (slot = juror); state 0 arriving, 1 attacking, 2 back
});
export const ATTACK = Object.freeze({
    lance: 1,
    fan: 2,
    volley: 3,
    cross: 4,
    plateThrow: 5,
    burst: 10,
    prism: 11,
    halo: 12,
    collapse: 13,
    lob: 20,
    jets: 21,
    ember: 22,
    nova: 23,
    hammer: 24,
    barrage: 25,
    geyser: 26,
    vent: 27,
    cannon: 30,
    missile: 31,
    ram: 32, // the Bastion's ramming run (replaced the mines)
    broadside: 33,
    sine: 40,
    tendril: 41,
    spore: 42,
    pulse: 43,
    wall: 44,
    rain: 45,
    whirl: 46,
    spiral: 50,
    curve: 51,
    accrete: 52,
    pull: 53,
    ringBurst: 54,
    fanJets: 55,
    fireNova: 56,
    cloak: 57,
    bolts: 60,
    shards: 61,
    curve1: 62,
    blink: 63,
    sine6: 64,
    // The Zodiarch throws a sign: 70 Aries .. 81 Pisces.
    aries: 70,
    taurus: 71,
    gemini: 72,
    cancer: 73,
    leo: 74,
    virgo: 75,
    libra: 76,
    scorpio: 77,
    sagittarius: 78,
    capricorn: 79,
    aquarius: 80,
    pisces: 81,
    conjunction: 82,
    breath: 83,
    // The Zodiarch's own (P2.3, P3)
    eyes: 84,
    coilSpit: 85,
    novaStars: 86,
    blackHole: 87,
    meteors: 88,
    // Ninefold
    comets: 90,
    foxfire: 91,
    illusion: 92,
    foxBlink: 93,
    foxPounce: 95,
    foxFlare: 96,
    // Kindle & Solstice (S10.2, S10.3)
    kindleLob: 97,
    kindleDash: 98,
    solsticeSweep: 99,
    solsticeBurst: 100,
    lunge: 94,
    // Act 2 bosses & minis (100..159)
    syProminence: 100,
    syNeedles: 101,
    syPulsar: 102,
    syFlare: 103,
    syTether: 104,
    syNova: 105,
    syShards: 106,
    syWell: 107,
    syComet: 108,
    puMissiles: 110,
    puBlade: 111,
    puKick: 112,
    puSpin: 113,
    puGrab: 114,
    puFlick: 115,
    puSlam: 116,
    puSnap: 117,
    puFlail: 118,
    puJack: 119,
    reRain: 120,
    rePendulum: 121,
    reEcho: 122,
    reSlow: 123,
    reFlip: 124,
    reSunball: 125,
    reWingspread: 126,
    irRifle: 130,
    irMissiles: 131,
    irShield: 132,
    irFunnels: 133,
    irDash: 134,
    irSweep: 135,
    irPound: 136,
    umMirror: 140,
    umEcho: 141,
    umBeam: 142,
    umMines: 143,
    umShield: 144,
    arGavel: 150,
    arFury: 151,
    arCell: 152,
    arSentence: 153,
    arPardon: 154,
    arAbsolution: 155,
    arScales: 156,
    arStrike: 157,
    arVolley: 158,
    arWeigh: 159,
    arSpokes: 160,
    arLines: 161,
    arCharge: 162,
    arFlames: 163,
    arLawCell: 164,
    arLawBeam: 165,
    arCurtain: 166,
    arStamp: 167,
    arJuror: 170, // + juror 0..9 (JURORS in src/boss/arbiter/geometry.mjs)
});

// kind order matches BossKind in native/boss/core.h: six region bosses, then their six minis.
// `phases` are the health fractions at which a new phase begins (for bar notches).
// `aux` names the slots of boss.aux the engine fills for this kind (see AUX_* in
// native/boss/fights/*.h): the painters and sound cues read them by name.
// Per-boss entries live beside each boss (`<boss>/kind.mjs`, `minis/kinds.mjs`).
export const KINDS = Object.freeze([
    sentinel,
    ringwarden,
    ninefold,
    bastion,
    tidecaller,
    zodiarch,
    picket,
    shardling,
    kindle,
    gunnery,
    moonjelly,
    solstice,
    ...ACT2_KINDS,
]);
export const REGION_SHEETS = Object.freeze([
    'frontier',
    'violet',
    'ember',
    'ruins',
    'lunar',
    'rift',
]);
export const ACT2_SHEETS = Object.freeze(REGION_SHEETS.map((s) => `act2-${s}`));
export const ALL_BOSS_SHEETS = Object.freeze([...REGION_SHEETS, ...ACT2_SHEETS]);
export const TIER_NAMES = Object.freeze(['I', 'II', 'III', 'IV']);
// Kind indices by name, in BossKind order.
export const BOSS_KIND = Object.freeze(
    Object.fromEntries(KINDS.map((kind, index) => [kind.id, index])),
);
// Index of a kind's named aux slot within the boss block (for cue tables).
export const auxField = (kind, name) => BOSS.AUX + KINDS[kind].aux[name];
export const kindName = (kind) => KINDS[kind]?.name ?? 'Boss';
export const kindForWave = (wave) => {
    if (!wave || wave < 3) return -1;
    const lap = ((wave - 1) % 30) + 1;
    const prestige = Math.floor((wave - 1) / 30);
    const isFull = lap % 5 === 0;
    const isMini = lap % 5 === 3;
    if (!isFull && !isMini) return -1;
    const slot = isFull ? (lap / 5 - 1) % 6 : ((lap - 3) / 5) % 6;
    const act1 = isFull ? slot : 6 + slot;
    const act2 = isFull ? 12 + slot : 18 + slot;
    if (prestige === 1) return act2;
    if (prestige >= 2) return (slot + prestige) & 1 ? act2 : act1;
    return act1;
};
export const bossNames = (mask) => KINDS.filter((_, i) => mask & (1 << i)).map((kind) => kind.name);

export function bossState(scene) {
    const at = BOSS_AT;
    return {
        active: !!scene[S.BOSS_ACTIVE],
        x: scene[S.BOSS_X],
        y: scene[S.BOSS_Y],
        health: scene[S.BOSS_HEALTH],
        maximum: scene[S.BOSS_MAXIMUM],
        stage: scene[S.BOSS_STAGE],
        wave: scene[S.BOSS_WAVE],
        kills: scene[S.BOSS_KILLS],
        kind: scene[at + BOSS.KIND],
        mini: !!scene[at + BOSS.MINI],
        tier: scene[at + BOSS.TIER],
        damage: scene[at + BOSS.DAMAGE],
        flash: scene[at + BOSS.FLASH_MS],
        attack: scene[at + BOSS.ATTACK],
        attackMs: scene[at + BOSS.ATTACK_MS],
        gate: scene[at + BOSS.GATE],
        entrance: scene[at + BOSS.ENTRANCE],
        practice: !!scene[at + BOSS.PRACTICE],
        defeated: scene[at + BOSS.DEFEATED_MASK],
        hitsTaken: scene[at + BOSS.HITS_TAKEN],
        aux: scene.subarray(at + BOSS.AUX, at + BOSS.AUX + BOSS.AUX_COUNT),
    };
}
export function bossParts(scene) {
    const out = [];
    for (let i = 0; i < PART_COUNT; i++) {
        const at = PARTS_AT + i * PART_STRIDE;
        if (scene[at])
            out.push({
                index: i,
                kind: scene[at + 1],
                x: scene[at + 2],
                y: scene[at + 3],
                r: scene[at + 4],
                hp: scene[at + 5],
                state: scene[at + 6],
                slot: scene[at + 7],
            });
    }
    return out;
}
// Parts including broken ones (the forge's panels stay on the shell once blown out).
export function bossPart(scene, index) {
    const at = PARTS_AT + index * PART_STRIDE;
    return {
        index,
        exists: !!scene[at],
        kind: scene[at + 1],
        x: scene[at + 2],
        y: scene[at + 3],
        r: scene[at + 4],
        hp: scene[at + 5],
        state: scene[at + 6],
        slot: scene[at + 7],
    };
}
// Shots stopped by a hard surface in the last second: { x, y, angle, age } (P3.3).
export function bossBlocks(scene) {
    const at = BOSS_AT + BOSS.BLOCKS.at,
        out = [];
    for (let i = 0; i < BOSS.BLOCKS.count; i++) {
        const age = scene[at + i * 4 + 3];
        if (age >= 0)
            out.push({
                x: scene[at + i * 4],
                y: scene[at + i * 4 + 1],
                angle: scene[at + i * 4 + 2],
                age,
            });
    }
    return out;
}
// The Zodiarch's body segments (x, y, r), neck first; empty for every other boss.
export function bossBody(scene) {
    const at = BOSS_AT + BOSS.BODY.at,
        out = [];
    for (let i = 0; i < BOSS.BODY.count; i++) {
        const r = scene[at + i * 3 + 2];
        if (!r) break;
        out.push({ x: scene[at + i * 3], y: scene[at + i * 3 + 1], r });
    }
    return out;
}
export function bossShots(scene) {
    const out = [];
    for (let i = 0; i < SHOT_COUNT; i++) {
        const at = SHOTS_AT + i * SHOT_STRIDE;
        if (scene[at])
            out.push({
                index: i,
                family: scene[at + 1],
                x: scene[at + 2],
                y: scene[at + 3],
                angle: scene[at + 4],
                hp: scene[at + 5],
                age: scene[at + 6],
                aux: scene[at + 7],
            });
    }
    return out;
}
export function bossHazards(scene) {
    const out = [];
    for (let i = 0; i < HAZARD_COUNT; i++) {
        const at = HAZARDS_AT + i * HAZARD_STRIDE;
        if (scene[at])
            out.push({
                index: i,
                kind: scene[at + 1],
                x: scene[at + 2],
                y: scene[at + 3],
                a: scene[at + 4],
                b: scene[at + 5],
                c: scene[at + 6],
                d: scene[at + 7],
                e: scene[at + 8],
                warn: scene[at + 9],
                warnTotal: scene[at + 10],
                live: scene[at + 11],
            });
    }
    return out;
}
