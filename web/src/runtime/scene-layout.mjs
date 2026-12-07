// The scene ABI: one table of float offsets shared by the engine and the UI.
// `build.mjs` turns it into native/scene_layout.h, so a field can only be moved here.
// Nothing outside this file (and the generated header) may use a bare scene offset.
export const SCENE_FLOATS = 2232;

// Single floats, in memory order. Names become SCENE_<NAME> in C++.
export const S = Object.freeze({
    LOADOUT_VX: 1588,
    LOADOUT_VY: 1589,
    LOADOUT_ENABLED: 1580,
    SHIP_TYPE: 1581,
    PRIMARY_TYPE: 1582,
    SECONDARY_TYPE: 1583,
    PRIMARY_COOLDOWN: 1584,
    SECONDARY_COOLDOWN: 1585,
    SECONDARY_WINDUP: 1586,
    LOADOUT_VERSION: 1587,

    STATE: 0,
    BROWSER_MS: 1,
    GAME_MS: 2,
    STATE_AGE_MS: 3,
    SHIP_X: 4,
    SHIP_Y: 5,
    SHIP_ALIVE: 6,
    LIVES: 7,
    INVINCIBLE_MS: 8,
    RESERVED_9: 9, // legacy heat/delay slots, always 0
    RESERVED_10: 10,
    LAST_SHOT_MS: 11,
    RESERVED_12: 12,
    RESERVED_13: 13,
    MULTISHOT_MS: 14,
    SHIELD: 15,
    SCORE: 16,
    MULTIPLIER: 17,
    CHAIN_MS: 18,
    WAVE: 19,
    PENDING_ROCKS: 20,
    SPAWN_Y: 21,
    SPAWN_WARNING: 22,
    WAVE_CUE: 23,
    COLLECT_CUE_MS: 24,
    COLLECT_X: 25,
    COLLECT_Y: 26,
    FINAL_SCORE: 27,
    SELECTED_INITIAL: 28,
    SAVED_RANK: 29,
    SAVE_FAILED: 30,
    SCORE_COUNT: 31,
    SHIP_RADIUS: 35,
    WAVE_SPEED: 36,
    VISUAL_MS: 37,
    SCREEN_W: 38,
    SCREEN_H: 39,
    SHIP_MAX_SPEED: 40,
    SHIP_MIN_X: 41,
    SHIP_MAX_X: 42,
    SHIP_MIN_Y: 43,
    SHIP_MAX_Y: 44,
    AIM_X: 45,
    AIM_Y: 46,
    CHARGING: 47,
    CHARGE_MS: 48,
    LASER_COOLDOWN_MS: 49,
    BEAM_MS: 50,
    BEAM_X: 51,
    BEAM_Y: 52,
    BEAM_DX: 53,
    BEAM_DY: 54,
    SHIELD_STORED: 55,
    PRECISION: 56,
    RUN_DESTROYED: 57,
    RUN_BEST_MULTIPLIER: 58,
    RUN_PRIOR_BEST: 59,
    PRACTICE: 60,
    SHAKE_OFFSET: 61,
    PRACTICE_GOALS: 62,
    PENDING_FAST: 63,
    PICKUP_ACTIVE: 478,
    PICKUP_X: 479,
    PICKUP_Y: 480,
    PICKUP_KIND: 481,
    COLLECT_KIND: 482, // which pickup the collect cue is for: 0 multishot, 1 shield, 2 2x fire, 3 health
    PRACTICE_ROCKS: 483, // practice range: 0 targets, 1 waves, 2 stream, 3 none
    PRACTICE_HITS: 484, // touches that would have cost a life this practice
    PRACTICE_FLAGS: 485, // 1 refill, 2 drops, 4 hold wave, speed percent from bit 8
    // legacy boss header
    BOSS_ACTIVE: 512,
    BOSS_X: 513,
    BOSS_Y: 514,
    BOSS_HEALTH: 515,
    BOSS_MAXIMUM: 516,
    BOSS_STAGE: 517,
    BOSS_STAGE_MS: 518,
    BOSS_TARGET_Y: 519,
    BOSS_CYCLE: 520,
    BOSS_PLAYERS: 521,
    BOSS_WAVE: 522,
    BOSS_KILLS: 523,
    BOSS_TARGET_X: 524,
    // campaign level (nextSteps.md C1); all 0 outside a level run
    LEVEL_INDEX: 525, // 1-6 in an Act 1 level, 0 otherwise
    LEVEL_ACT: 526,
    LEVEL_FIRST_WAVE: 527,
    LEVEL_LAST_WAVE: 528, // the wave of the level's boss
    LEVEL_TIME_MS: 529, // game time at which the level's boss fell (0 until then)
    LEVEL_LIVES_LOST: 530, // solo, or player one in co-op
    LEVEL_LIVES_LOST_2: 531, // player two in co-op
    LEVEL_HITS_TAKEN: 532, // every hit that landed, including ones a shield absorbed
    LEVEL_CLEARED: 533, // 1 once the boss has fallen
    // maximum-combo bonus cue (nextSteps.md S2); per-player in co-op
    BONUS_MS: 534, // countdown ms while the cue is visible (0 when inactive)
    BONUS_POINTS: 535, // bonus points awarded by the most recent bonus event
    BONUS_KIND: 536, // 0 none, 1 solo max-combo bonus, 2 co-op assist max-combo bonus
    BONUS_X: 537,
    BONUS_Y: 538,
    BONUS_SEQ: 539, // increments on each bonus event for edge detection
    // prestige & C2 rock telemetry (nextSteps.md C2)
    PRESTIGE: 540, // (wave - 1) / 30
    LAP_WAVE: 541, // (wave - 1) % 30 + 1
    START_PRESTIGE: 542, // prestige level this run started at
    PRESTIGE_CARD_MS: 543, // elapsed ms into active prestige / region rock intro card (0 inactive)
    PRESTIGE_CARD_DURATION: 544, // total ms of active card
    PRESTIGE_CARD_KIND: 545, // 0 none, 1..8 single rock, 9 swarm+phase (P2), 10 title-only (P3+)
    PRESTIGE_CARD_NUM: 546, // prestige number for title phase (0 for mid-lap P1 region card)
    CALM_FORCES: 547, // 1 when calm forces assist is on (disables magnet pull)
    ROCK_EVENT_SEQ: 548, // increments on special rock audio/fx event
    ROCK_EVENT_KIND: 549, // 1..8 rock kind, 9 shard, 10 mine burst, 11 iron clang
    ROCK_EVENT_X: 550,
    ROCK_EVENT_Y: 551,
    // co-op player wrapper
    COOP_VERSION: 552,
    COOP_ID: 553,
    COOP_RESPAWN_AT: 554,
    COOP_PARTICIPATION: 555,
    COOP_TEAM_SCORE: 556,
    COOP_FRIENDLY_FIRE: 557,
    // Endless special run upgrades (nextSteps.md S7); per-player in co-op
    UPG_WINGMEN: 2184, // active wingmen (0..2)
    UPG_OVERCLOCK: 2185, // overclock stacks (0..5)
    UPG_ANCHOR: 2186, // anchor held (0..1)
    UPG_WINGMEN_EARNED: 2187,
    UPG_WINGMEN_LOST: 2188,
    UPG_OVERCLOCK_EARNED: 2189,
    UPG_OVERCLOCK_LOST: 2190,
    UPG_ANCHOR_EARNED: 2191,
    UPG_EVENT_SEQ: 2192, // increments on collect / wingman loss / overflow
    UPG_EVENT_KIND: 2193, // 1 wingman, 2 overclock, 3 anchor, 4 wingman lost, 5 overflow
    UPG_EVENT_X: 2194,
    UPG_EVENT_Y: 2195,
    UPG_CARD_MS: 2196, // countdown ms for first-meeting one-line card
    UPG_CARD_KIND: 2197, // 0 none, 1 wingman, 2 overclock, 3 anchor
});

// Arrays of records: first float, floats per record, record count.
export const BLOCKS = Object.freeze({
    LOADOUT_SHOTS: { at: 1590, stride: 10, count: 48 },
    INITIALS: { at: 32, stride: 1, count: 3 },
    ROCKS: { at: 64, stride: 8, count: 24 },
    BULLETS: { at: 256, stride: 6, count: 12 },
    PARTICLES: { at: 328, stride: 5, count: 30 },
    HIGHSCORES: { at: 486, stride: 5, count: 5 },
    COOP_STATS: { at: 560, stride: 1, count: 16 },
    // Per-rock C2 metadata parallel to ROCKS: [kind, hp, state, timer_ms].
    ROCK_EXTRA: { at: 2070, stride: 4, count: 24 },
    // Active special rock warnings (comet streak / missile lock): [active, kind, y, ms_left].
    ROCK_WARNS: { at: 2166, stride: 4, count: 4 },
    // Per-pilot active wingmen (nextSteps.md S7.1): [active, x, y, angle].
    WINGMEN: { at: 2198, stride: 4, count: 2 },
    // Uncollected Endless upgrade drops (nextSteps.md S7): [active, kind, x, y, age_ms].
    UPGRADE_DROPS: { at: 2206, stride: 5, count: 4 },
});

// Boss detail block. Offsets inside it are relative to BOSS.at.
export const BOSS = Object.freeze({
    at: 600,
    KIND: 0,
    MINI: 1,
    TIER: 2,
    DAMAGE: 3,
    FLASH_MS: 4,
    ATTACK: 5,
    ATTACK_MS: 6,
    GATE: 7,
    ENTRANCE: 8,
    PRACTICE: 9,
    DEFEATED_MASK: 10,
    HITS_TAKEN: 11,
    VIOLATIONS: 12,
    MAX_SHOTS: 13,
    MAX_HAZARDS: 14,
    MIN_CORRIDOR: 15,
    AUX: 16, // 16 floats of per-boss state
    AUX_COUNT: 16,
    PARTS: { at: 32, stride: 8, count: 32 },
    SHOTS: { at: 288, stride: 8, count: 48 },
    HAZARDS: { at: 672, stride: 12, count: 16 },
    BODY: { at: 864, stride: 3, count: 28 }, // the Zodiarch's segments: x, y, r, neck first
    BLOCKS: { at: 948, stride: 4, count: 4 }, // shots stopped by a hard surface: x, y, angle, age ms (-1: none)
});

export const BOSS_AT = BOSS.at;
/** Absolute index of a field inside the boss block, e.g. `boss(BOSS.KIND)`. */
export const boss = (field) => BOSS.at + field;

/** First float of record `i` in a block. */
export const recordAt = (block, i) => block.at + i * block.stride;
/** Every record of a block as a view into the scene. */
export const records = (scene, block) =>
    Array.from({ length: block.count }, (_, i) =>
        scene.subarray(recordAt(block, i), recordAt(block, i + 1)),
    );
/** The three initials stored at `at`, as text. */
export const initialsAt = (scene, at) => String.fromCharCode(...scene.subarray(at, at + 3));
/** Initials being edited on the score entry screen. */
export const enteredInitials = (scene) => initialsAt(scene, BLOCKS.INITIALS.at);
/** The saved leaderboard: [{ initials, score }] for the first `count` entries. */
export function leaderboardEntries(scene, count = scene[S.SCORE_COUNT]) {
    return Array.from({ length: Math.min(count, BLOCKS.HIGHSCORES.count) }, (_, i) => {
        const at = recordAt(BLOCKS.HIGHSCORES, i);
        return { score: scene[at], initials: initialsAt(scene, at + 1) };
    });
}

/** The C++ side of the table: `#define`-free enum text for native/scene_layout.h. */
export function sceneHeader() {
    const lines = [
        '// Generated from scene-layout.mjs by build.mjs. Do not edit.',
        '#pragma once',
        '',
    ];
    lines.push(`static const unsigned SCENE_FLOATS = ${SCENE_FLOATS};`);
    lines.push('enum SceneField {');
    for (const [name, at] of Object.entries(S)) lines.push(`    SCENE_${name} = ${at},`);
    lines.push('};');
    for (const [name, b] of Object.entries(BLOCKS))
        lines.push(
            `enum { SCENE_${name}_AT = ${b.at}, SCENE_${name}_STRIDE = ${b.stride}, SCENE_${name}_COUNT = ${b.count} };`,
        );
    lines.push('enum BossSceneField {', `    SCENE_BOSS_AT = ${BOSS.at},`);
    for (const [name, v] of Object.entries(BOSS)) {
        if (name === 'at' || typeof v !== 'number') continue;
        lines.push(`    SCENE_BOSS_${name} = ${v},`);
    }
    lines.push('};');
    for (const name of ['PARTS', 'SHOTS', 'HAZARDS', 'BODY', 'BLOCKS']) {
        const b = BOSS[name];
        lines.push(
            `enum { SCENE_BOSS_${name}_AT = ${BOSS.at + b.at}, SCENE_BOSS_${name}_STRIDE = ${b.stride}, SCENE_BOSS_${name}_COUNT = ${b.count} };`,
        );
    }
    return lines.join('\n') + '\n';
}
