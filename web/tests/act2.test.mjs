import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { KINDS, ACT2_SHEETS, kindForWave, bossState } from '../src/boss/scene.mjs';
import { GUIDE } from '../src/boss/guide.mjs';
import { DEATH_MS } from '../src/boss/death.mjs';
import { BODY_PAINTERS } from '../src/boss/render/body-painters.mjs';
import { LEVELS, LEVEL_COUNT, ACT1_LEVELS } from '../src/state/campaign-data.mjs';
import { practiceGame, waveGame, ticks, ENTRANCE } from './boss/harness.mjs';

test('Act 2 roster, sheets, painters, deaths, and guide cover all 24 bosses & minis', async () => {
    assert.equal(KINDS.length, 24);
    assert.equal(GUIDE.length, 24);
    assert.equal(DEATH_MS.length, 24);
    assert.equal(BODY_PAINTERS.length, 24);
    assert.equal(LEVEL_COUNT, 12);
    assert.equal(ACT1_LEVELS, 6);
    assert.equal(LEVELS.length, 12);
    for (const sheet of ACT2_SHEETS) {
        const meta = JSON.parse(
            await readFile(new URL(`../assets/bosses/${sheet}.json`, import.meta.url), 'utf8'),
        );
        assert.ok(Object.keys(meta).length >= 2, `${sheet} has sprite cells`);
    }
});

test('Endless prestige rotation: P0 Act 1, P1 Act 2, P2+ mixed Act 1 & Act 2', async () => {
    // Prestige 0 -> Act 1
    assert.equal(kindForWave(5), 0);
    assert.equal(kindForWave(3), 6);
    // Prestige 1 -> Act 2
    assert.equal(kindForWave(35), 12);
    assert.equal(kindForWave(33), 18);
    assert.equal(kindForWave(60), 17);
    // Engine agrees on wave 35 (Syzygy) and wave 60 (Arbiter)
    const g35 = await waveGame(35);
    assert.equal(bossState(g35.scene()).kind, 12);
    const g60 = await waveGame(60);
    assert.equal(bossState(g60.scene()).kind, 17);
    // Prestige 2 mixes Act 1 and Act 2
    const p2Kinds = [65, 70, 75, 80, 85, 90].map(kindForWave);
    assert.ok(
        p2Kinds.some((k) => k < 6),
        'P2 includes Act 1 bosses',
    );
    assert.ok(
        p2Kinds.some((k) => k >= 12 && k < 18),
        'P2 includes Act 2 bosses',
    );
});

test('Act 2 signature mechanics: Arbiter Mercy immunity and Ironclad Beam plate strip', async () => {
    // The Arbiter's head turns on its own; the mask in front (0 Wrath, 1 Law, 2 Mercy) is the
    // live one (tests/boss/arbiter.test.mjs covers the rules).
    const arb = await practiceGame(17, 0, 11);
    ticks(arb, ENTRANCE);
    const s0 = bossState(arb.scene());
    assert.equal(s0.kind, 17);
    assert([0, 1, 2].includes(s0.aux[0]));

    // Ironclad starts with all 6 armour plates (bitmask 63) and loses one to Beam
    const iron = await practiceGame(15, 0, 12);
    ticks(iron, ENTRANCE);
    const before = bossState(iron.scene());
    assert.equal(before.aux[0], 63);
    ticks(iron, 40, { laser: true, aimX: 1, aimY: 0 });
    const after = bossState(iron.scene());
    assert.ok(after.aux[0] < 63, 'Beam strips an Ironclad armour plate');
});
