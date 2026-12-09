import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRuntime } from '../src/runtime/runtime.mjs';
import { LEVEL_COUNT, WAVES_PER_LEVEL } from '../src/state/campaign-data.mjs';
import { actLevel } from '../src/state/act-level.mjs';
import { campaignWaveOf, waveLabel } from '../src/render/rocks-data.mjs';
import { S } from '../src/runtime/scene-layout.mjs';
import {
    CAMPAIGN_WARP_TOTAL_MS,
    WARP_TOTAL_MS,
    LaunchSequence,
} from '../src/render/presentation.mjs';
import { GameAudio } from '../src/audio/audio.mjs';
import { defaults } from '../src/state/settings.mjs';

const bytes = await readFile(new URL('../dist/game.wasm', import.meta.url));
const seeded = (seed) => {
    let s = seed >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0);
};

test('PB2: every campaign level opens on wave 1 of 5 and labels its boss wave', async () => {
    const runtime = await createRuntime(bytes, { random: seeded(42) });
    for (let level = 1; level <= LEVEL_COUNT; level++) {
        runtime.startLevel(level);
        const scene = runtime.scene();
        const info = campaignWaveOf(scene);
        assert.ok(info, `level ${level} has campaign wave info`);
        assert.equal(info.level, level);
        assert.equal(info.wave, 1, `level ${level} first wave must read 1`);
        assert.equal(info.total, WAVES_PER_LEVEL);
        assert.equal(info.boss, false);
        assert.equal(waveLabel(scene), `${actLevel(level).toUpperCase()} · WAVE 1/5`);
        assert.equal(
            waveLabel(scene, undefined, { ascii: true }),
            `${actLevel(level).toUpperCase()} - WAVE 1/5`,
        );

        // Simulate advancing to the boss wave of this level.
        const bossScene = new Float32Array(scene);
        bossScene[S.WAVE] = scene[S.LEVEL_LAST_WAVE];
        assert.equal(waveLabel(bossScene), `${actLevel(level).toUpperCase()} · WAVE 5/5 · BOSS`);
        assert.equal(
            waveLabel(bossScene, undefined, { ascii: true }),
            `${actLevel(level).toUpperCase()} - WAVE 5/5 - BOSS`,
        );
    }
});

test('PB3: Endless wave labels wrap with prestige on both DOM and ASCII canvas strings', () => {
    const scene = new Float32Array(600);
    scene[S.LEVEL_INDEX] = 0;
    scene[S.WAVE] = 1;
    assert.equal(waveLabel(scene), 'WAVE 1');
    assert.equal(waveLabel(scene, undefined, { ascii: true }), 'WAVE 1');

    scene[S.WAVE] = 30;
    assert.equal(waveLabel(scene), 'WAVE 30');

    scene[S.WAVE] = 37;
    assert.equal(waveLabel(scene), 'P1 · WAVE 7');
    assert.equal(waveLabel(scene, undefined, { ascii: true }), 'P1 - WAVE 7');

    scene[S.WAVE] = 61;
    assert.equal(waveLabel(scene), 'P2 · WAVE 1');
    assert.equal(waveLabel(scene, undefined, { ascii: true }), 'P2 - WAVE 1');
});

test('PB1: LaunchSequence supports shorter campaign warp while preserving default and reduced motion', () => {
    const seq = new LaunchSequence();
    let done = false;
    seq.begin(1000, (ok) => (done = ok), { total: CAMPAIGN_WARP_TOTAL_MS });
    assert.equal(seq.total, CAMPAIGN_WARP_TOTAL_MS);
    assert.ok(CAMPAIGN_WARP_TOTAL_MS < WARP_TOTAL_MS);
    seq.tick(1000 + CAMPAIGN_WARP_TOTAL_MS - 1);
    assert.equal(done, false);
    seq.tick(1000 + CAMPAIGN_WARP_TOTAL_MS);
    assert.equal(done, true);

    const reduced = new LaunchSequence({ reduced: true });
    reduced.begin(0, () => {}, { total: CAMPAIGN_WARP_TOTAL_MS });
    assert.equal(reduced.total, 250);
});

test('PB4: GameAudio listens for AudioContext statechange and attempts resume when interrupted', () => {
    const prevWindow = globalThis.window;
    const prevFetch = globalThis.fetch;
    let resumes = 0;
    let stateChanges = 0;
    let listener = null;
    class FakeAudioContext {
        constructor() {
            this.state = 'running';
            this.currentTime = 0;
            this.destination = {};
        }
        addEventListener(type, fn) {
            if (type === 'statechange') listener = fn;
        }
        createGain() {
            return {
                gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {} },
                connect: (n) => n,
                disconnect() {},
            };
        }
        createOscillator() {
            return {
                type: 'sine',
                frequency: { setValueAtTime() {}, setTargetAtTime() {} },
                connect: (n) => n,
                start() {},
            };
        }
        resume() {
            resumes++;
            return Promise.resolve();
        }
    }
    globalThis.window = { AudioContext: FakeAudioContext };
    globalThis.fetch = () => Promise.reject(new Error('offline'));
    try {
        const audio = new GameAudio(defaults());
        audio.onStateChange = () => stateChanges++;
        audio.unlock();
        assert.ok(listener, 'registered statechange listener');
        const beforeResumes = resumes;
        const beforeChanges = stateChanges;
        audio.context.state = 'interrupted';
        listener();
        assert.equal(resumes, beforeResumes + 1, 'attempted resume on interrupted state');
        assert.equal(stateChanges, beforeChanges + 1, 'notified UI to show blocked hint if needed');
        assert.equal(audio.running, false);
    } finally {
        globalThis.window = prevWindow;
        globalThis.fetch = prevFetch;
    }
});
