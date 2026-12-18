import { readFile } from 'node:fs/promises';
import { BLOCKS, BOSS, BOSS_AT, S, SCENE_FLOATS, recordAt } from '../src/runtime/scene-layout.mjs';
import { WasmHost } from '../src/runtime/wasm-host.mjs';
import { LOADOUT_VERSION } from '../src/ship/catalogue.mjs';

const gameBytes = await readFile(new URL('../dist/game.wasm', import.meta.url));
const testBytes = await readFile(new URL('../dist/test.wasm', import.meta.url));

function makeRng(seed = 1987) {
    let s = seed >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0);
}

function readScene(host, owner) {
    return new Float32Array(
        new Float32Array(host.memory.buffer, host.api.web_coop_player(owner), SCENE_FLOATS),
    );
}

function readUpgPending(host, owner) {
    const ptr = host.api.web_upgrade_state(owner);
    return new Float32Array(host.memory.buffer, ptr, 24)[1] > 0.5;
}

function activeCount(scene, block, pred = (at) => scene[at] !== 0) {
    let n = 0;
    for (let i = 0; i < block.count; i++) if (pred(recordAt(block, i))) n++;
    return n;
}

function bossActiveCount(scene, sub, pred = (at) => scene[at] !== 0) {
    let n = 0;
    for (let i = 0; i < sub.count; i++) if (pred(BOSS_AT + sub.at + i * sub.stride)) n++;
    return n;
}

function measureLiveBytes(s0, s1, upgradePending, quantised) {
    const f = quantised ? 2 : 4;
    const rocks = activeCount(s0, BLOCKS.ROCKS);
    const warns = activeCount(s0, BLOCKS.ROCK_WARNS);
    const drops = activeCount(s0, BLOCKS.UPGRADE_DROPS);
    const parts = activeCount(s0, BLOCKS.PARTICLES);
    const bullets = activeCount(s0, BLOCKS.BULLETS);

    const bossOn = s0[S.BOSS_ACTIVE] > 0.5;
    const bParts = bossOn ? bossActiveCount(s0, BOSS.PARTS) : 0;
    const bShots = bossOn ? bossActiveCount(s0, BOSS.SHOTS) : 0;
    const bHazards = bossOn ? bossActiveCount(s0, BOSS.HAZARDS) : 0;
    const bBody = bossOn ? bossActiveCount(s0, BOSS.BODY, (at) => s0[at + 2] > 0) : 0;
    const bBlocks = bossOn ? bossActiveCount(s0, BOSS.BLOCKS, (at) => s0[at + 3] >= 0) : 0;

    let shared = 2 /* toneHz */ + 4 /* header/counts */ + 40 * 4;
    shared += rocks * (8 * f + 4 * 2);
    shared += warns * (4 * f);
    shared += drops * (5 * f);
    shared += parts * (5 * f);
    shared += bullets * (6 * f);
    if (bossOn) {
        shared += 32 * 4; // BOSS header + AUX
        shared += bParts * (1 + 8 * f);
        shared += bShots * (1 + 8 * f);
        shared += bHazards * (1 + 12 * f);
        shared += bBody * (3 * f);
        shared += bBlocks * (4 * f);
    }

    let players = 0;
    for (const s of [s0, s1]) {
        const shots = activeCount(s, BLOCKS.LOADOUT_SHOTS);
        const wingmen = activeCount(s, BLOCKS.WINGMEN);
        players += 40 * 4 + 11 * 4 + 2;
        players += wingmen * (4 * f);
        players += shots * (1 + 10 * f);
    }
    const upg = upgradePending ? 2 * 48 : 0;
    return shared + players + upg;
}

function stats(arr) {
    const sorted = [...arr].sort((a, b) => a - b);
    const sum = arr.reduce((a, b) => a + b, 0);
    return {
        mean: sum / arr.length,
        p95: sorted[Math.floor(arr.length * 0.95)],
        p99: sorted[Math.floor(arr.length * 0.99)],
        max: sorted[arr.length - 1],
    };
}

function indexRangeName(idx) {
    if (idx >= BLOCKS.ROCKS.at && idx < BLOCKS.ROCKS.at + BLOCKS.ROCKS.count * BLOCKS.ROCKS.stride)
        return 'ROCKS';
    if (
        idx >= BLOCKS.ROCK_EXTRA.at &&
        idx < BLOCKS.ROCK_EXTRA.at + BLOCKS.ROCK_EXTRA.count * BLOCKS.ROCK_EXTRA.stride
    )
        return 'ROCK_EXTRA';
    if (
        idx >= BLOCKS.ROCK_WARNS.at &&
        idx < BLOCKS.ROCK_WARNS.at + BLOCKS.ROCK_WARNS.count * BLOCKS.ROCK_WARNS.stride
    )
        return 'ROCK_WARNS';
    if (
        idx >= BLOCKS.UPGRADE_DROPS.at &&
        idx < BLOCKS.UPGRADE_DROPS.at + BLOCKS.UPGRADE_DROPS.count * BLOCKS.UPGRADE_DROPS.stride
    )
        return 'UPGRADE_DROPS';
    if (
        idx >= BLOCKS.PARTICLES.at &&
        idx < BLOCKS.PARTICLES.at + BLOCKS.PARTICLES.count * BLOCKS.PARTICLES.stride
    )
        return 'PARTICLES';
    if (
        idx >= BLOCKS.BULLETS.at &&
        idx < BLOCKS.BULLETS.at + BLOCKS.BULLETS.count * BLOCKS.BULLETS.stride
    )
        return 'BULLETS';
    if (idx >= BOSS_AT && idx < BOSS_AT + 964) return 'BOSS';
    if (
        idx >= BLOCKS.LOADOUT_SHOTS.at &&
        idx < BLOCKS.LOADOUT_SHOTS.at + BLOCKS.LOADOUT_SHOTS.count * BLOCKS.LOADOUT_SHOTS.stride
    )
        return 'LOADOUT_SHOTS';
    if (
        idx >= BLOCKS.WINGMEN.at &&
        idx < BLOCKS.WINGMEN.at + BLOCKS.WINGMEN.count * BLOCKS.WINGMEN.stride
    )
        return 'WINGMEN';
    if (
        idx >= BLOCKS.COOP_STATS.at &&
        idx < BLOCKS.COOP_STATS.at + BLOCKS.COOP_STATS.count * BLOCKS.COOP_STATS.stride
    )
        return 'COOP_STATS';
    const match = Object.entries(S).find(([, at]) => at === idx);
    return match ? `S.${match[0]}` : `RAW_${idx}`;
}

async function runScenario(label, bytes, setupFn, ticks, perTick = () => {}) {
    let lastTone = 0;
    const host = await WasmHost.load(bytes, {
        storage: null,
        random: makeRng(1987),
        tone: (hz) => {
            lastTone = hz;
        },
    });
    host.api.web_init();
    setupFn(host);

    const times = [];
    const floatBytes = [];
    const int16Bytes = [];
    const diffIndices = new Set();
    let nonZeroToneTicks = 0;
    let bossTicks = 0;

    for (let t = 0; t < ticks; t++) {
        const a0 = t * 0.07;
        const a1 = t * 0.07 + 2.1;
        host.api.web_coop_input(0, Math.cos(a0), Math.sin(a0), 1, 1, 0, t % 20 === 0 ? 1 : 0, 0, 0);
        host.api.web_coop_input(1, Math.cos(a1), Math.sin(a1), 1, 1, 0, t % 25 === 0 ? 1 : 0, 0, 0);
        const start = performance.now();
        perTick(host, t);
        host.api.web_step(2048, 2048, 0, 0, 0);
        const s0 = readScene(host, 0);
        const s1 = readScene(host, 1);
        const dt = performance.now() - start;
        times.push(dt);
        if (lastTone > 0) nonZeroToneTicks++;
        if (s0[S.BOSS_ACTIVE] > 0.5) bossTicks++;

        const upgPending = readUpgPending(host, 0) || readUpgPending(host, 1);
        floatBytes.push(measureLiveBytes(s0, s1, upgPending, false));
        int16Bytes.push(measureLiveBytes(s0, s1, upgPending, true));

        for (let i = 0; i < SCENE_FLOATS; i++) {
            if (s0[i] !== s1[i]) diffIndices.add(i);
        }
    }

    const tm = stats(times);
    const fb = stats(floatBytes);
    const ib = stats(int16Bytes);
    const roomsPerCore = Math.floor(10 / Math.max(tm.mean, 0.001));

    const diffRegions = [...new Set([...diffIndices].map(indexRangeName))].sort();
    console.log(`\n=== ${label} (${ticks} ticks, bossActive=${bossTicks}) ===`);
    console.log(
        `CPU ms/tick: mean=${tm.mean.toFixed(4)} p95=${tm.p95.toFixed(4)} p99=${tm.p99.toFixed(4)} max=${tm.max.toFixed(4)} | ~${roomsPerCore} rooms/core @50%`,
    );
    console.log(
        `Raw co-op (2x${SCENE_FLOATS}f): ${SCENE_FLOATS * 8} B/tick (${((SCENE_FLOATS * 8 * 50) / 1000).toFixed(1)} kB/s @50Hz)`,
    );
    console.log(
        `Live Float32 dedup: mean=${fb.mean.toFixed(0)} B p95=${fb.p95.toFixed(0)} B max=${fb.max.toFixed(0)} B (${((fb.mean * 50) / 1000).toFixed(1)} kB/s @50Hz, ${((fb.mean * 25) / 1000).toFixed(1)} kB/s @25Hz)`,
    );
    console.log(
        `Live Int16 dedup: mean=${ib.mean.toFixed(0)} B p95=${ib.p95.toFixed(0)} B max=${ib.max.toFixed(0)} B (${((ib.mean * 50) / 1000).toFixed(1)} kB/s @50Hz, ${((ib.mean * 25) / 1000).toFixed(1)} kB/s @25Hz)`,
    );
    console.log(`Non-zero toneHz ticks: ${nonZeroToneTicks}/${ticks}`);
    console.log(
        `Diff indices P0 vs P1: ${diffIndices.size}/${SCENE_FLOATS} floats (${((diffIndices.size / SCENE_FLOATS) * 100).toFixed(1)}%) | shared-world drift=${diffRegions.some((r) => ['ROCKS', 'ROCK_EXTRA', 'ROCK_WARNS', 'UPGRADE_DROPS', 'BOSS', 'PARTICLES', 'BULLETS'].includes(r)) ? 'YES' : 'NONE'}`,
    );
    console.log(`Diff regions: ${diffRegions.join(', ')}`);
}

await runScenario(
    'game.wasm: Co-op Level 12 waves',
    gameBytes,
    (host) => {
        host.api.web_start_level(12, 2, 0);
        host.api.web_loadout(0, 1, 2, 1, LOADOUT_VERSION);
        host.api.web_loadout(1, 3, 4, 2, LOADOUT_VERSION);
    },
    1000,
);

await runScenario(
    'game.wasm: Co-op Endless',
    gameBytes,
    (host) => {
        host.api.web_coop_start(0);
        host.api.web_loadout(0, 0, 0, 0, LOADOUT_VERSION);
        host.api.web_loadout(1, 2, 1, 3, LOADOUT_VERSION);
    },
    500,
);

await runScenario(
    'test.wasm: Active Arbiter Boss (Wave 60, 2 pilots)',
    testBytes,
    (host) => {
        host.api.web_coop_start(0);
        host.api.web_loadout(0, 1, 2, 1, LOADOUT_VERSION);
        host.api.web_loadout(1, 3, 4, 2, LOADOUT_VERSION);
        for (let i = 0; i < 80; i++) host.api.web_step(2048, 2048, 0, 0, 0);
        host.api.web_test_boss(60, 2, 5000);
        host.api.web_test_boss_set(5, 1);
    },
    1000,
);

await runScenario(
    'test.wasm: Max-Cap Boss Stress (48 shots + 6 hazards)',
    testBytes,
    (host) => {
        host.api.web_coop_start(0);
        host.api.web_loadout(0, 1, 2, 1, LOADOUT_VERSION);
        host.api.web_loadout(1, 3, 4, 2, LOADOUT_VERSION);
        for (let i = 0; i < 80; i++) host.api.web_step(2048, 2048, 0, 0, 0);
        host.api.web_test_boss(60, 2, 5000);
        host.api.web_test_boss_set(5, 1);
    },
    250,
    (host) => host.api.web_test_boss_stress(),
);
