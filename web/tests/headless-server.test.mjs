import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { decodeCoopPlayer } from '../src/runtime/coop/coop-scene.mjs';
import { S, SCENE_FLOATS } from '../src/runtime/scene-layout.mjs';
import { WasmHost } from '../src/runtime/wasm-host.mjs';
import { LOADOUT_VERSION } from '../src/ship/catalogue.mjs';

const bytes = await readFile(new URL('../dist/game.wasm', import.meta.url));

function makeRng(seed = 20261218) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state;
    };
}

function readSceneCopy(host, owner) {
    const ptr = host.api.web_coop_player(owner);
    return new Float32Array(new Float32Array(host.memory.buffer, ptr, SCENE_FLOATS));
}

function readUpgradeFloats(host, owner) {
    const ptr = host.api.web_upgrade_state(owner);
    return new Float32Array(new Float32Array(host.memory.buffer, ptr, 24));
}

function driveCoopInputs(host, tick) {
    // Both pilots orbit, sweep aim, hold fire, and periodically fire/shield so weapons & tones stay active.
    const a0 = tick * 0.08;
    const a1 = tick * 0.08 + Math.PI;
    const pulse = tick % 17 === 0 ? 1 : 0;
    const shield = tick % 97 === 0 ? 1 : 0;
    host.api.web_coop_input(0, Math.cos(a0) * 0.75, Math.sin(a0) * 0.75, 1, 1, 0, pulse, 0, shield);
    host.api.web_coop_input(1, Math.cos(a1) * 0.75, Math.sin(a1) * 0.75, 1, 1, 0, pulse, 0, shield);
}

test('S3.1: WasmHost runs headless Level 12 co-op, tone capture, upgrades, and determinism in Node', async () => {
    assert.equal(typeof document, 'undefined');

    let toneA = 0;
    const toneTraceA = [];
    const hostA = await WasmHost.load(bytes, {
        storage: null,
        random: makeRng(4242),
        tone: (hz) => {
            toneA = hz;
        },
    });
    hostA.api.web_init();
    hostA.api.web_start_level(12, 2, 0);
    hostA.api.web_loadout(0, 1, 2, 1, LOADOUT_VERSION);
    hostA.api.web_loadout(1, 3, 4, 2, LOADOUT_VERSION);

    const t0 = performance.now();
    for (let tick = 0; tick < 500; tick++) {
        driveCoopInputs(hostA, tick);
        hostA.api.web_step(2048, 2048, 0, 0, 0);
        toneTraceA.push(toneA);
    }
    const elapsedMs = performance.now() - t0;
    const meanMs = elapsedMs / 500;
    assert.ok(meanMs < 5, `expected headless tick < 5 ms/tick, got ${meanMs.toFixed(3)} ms`);

    const sceneA0 = readSceneCopy(hostA, 0);
    const sceneA1 = readSceneCopy(hostA, 1);
    assert.equal(sceneA0.length, SCENE_FLOATS);
    assert.equal(sceneA0[S.LEVEL_INDEX], 12);
    assert.equal(decodeCoopPlayer(sceneA0).id, 0);
    assert.equal(decodeCoopPlayer(sceneA1).id, 1);
    assert.ok(
        toneTraceA.some((hz) => hz > 0),
        'expected browser_tone to report non-zero frequencies during co-op play',
    );

    // Determinism: a second isolated instance with the same seed + inputs must match bit-for-bit.
    let toneB = 0;
    const toneTraceB = [];
    const hostB = await WasmHost.load(bytes, {
        storage: null,
        random: makeRng(4242),
        tone: (hz) => {
            toneB = hz;
        },
    });
    hostB.api.web_init();
    hostB.api.web_start_level(12, 2, 0);
    hostB.api.web_loadout(0, 1, 2, 1, LOADOUT_VERSION);
    hostB.api.web_loadout(1, 3, 4, 2, LOADOUT_VERSION);
    for (let tick = 0; tick < 500; tick++) {
        driveCoopInputs(hostB, tick);
        hostB.api.web_step(2048, 2048, 0, 0, 0);
        toneTraceB.push(toneB);
    }
    assert.deepEqual(readSceneCopy(hostB, 0), sceneA0);
    assert.deepEqual(readSceneCopy(hostB, 1), sceneA1);
    assert.deepEqual(toneTraceB, toneTraceA);

    // Endless co-op + S9 upgrade state accessibility with no DOM.
    hostA.api.web_coop_start(0);
    hostA.api.web_loadout(0, 0, 0, 0, LOADOUT_VERSION);
    hostA.api.web_loadout(1, 0, 0, 0, LOADOUT_VERSION);
    for (let tick = 0; tick < 90; tick++) {
        driveCoopInputs(hostA, tick);
        hostA.api.web_step(2048, 2048, 0, 0, 0);
    }
    assert.equal(readUpgradeFloats(hostA, 0).length, 24);
    assert.equal(readUpgradeFloats(hostA, 1).length, 24);
    assert.equal(readSceneCopy(hostA, 0)[S.LEVEL_INDEX], 0);
});

test('S3.1: drift-corrected 20 ms timer loop steps headless server cleanly', async () => {
    const host = await WasmHost.load(bytes, { storage: null, random: makeRng(77), tone: () => {} });
    host.api.web_init();
    host.api.web_coop_start(0);
    const startMs = performance.now();
    let ticks = 0;
    await new Promise((resolve) => {
        const tickMs = 20;
        let nextAt = performance.now() + tickMs;
        const step = () => {
            host.api.web_coop_input(0, 0.5, 0, 1, 1, 0, 0, 0, 0);
            host.api.web_coop_input(1, -0.5, 0, 1, 1, 0, 0, 0, 0);
            host.api.web_step(2048, 2048, 0, 0, 0);
            ticks++;
            if (ticks >= 8) {
                resolve();
                return;
            }
            nextAt += tickMs;
            const delay = Math.max(0, nextAt - performance.now());
            setTimeout(step, delay);
        };
        setTimeout(step, tickMs);
    });
    const wallMs = performance.now() - startMs;
    assert.equal(ticks, 8);
    const scene = readSceneCopy(host, 0);
    assert.equal(scene[S.STATE], 1); // STATE_COUNTDOWN
    assert.ok(scene[S.BROWSER_MS] >= 160);
    assert.ok(wallMs >= 100 && wallMs < 1500, `unexpected timer loop duration: ${wallMs} ms`);
});
