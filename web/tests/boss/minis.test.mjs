// The mini-bosses (P4.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    ATTACK,
    ENTRANCE,
    HAZARD,
    KINDS,
    PART,
    SHOT,
    bossHazards,
    bossParts,
    bossShots,
    bossState,
    practiceGame,
    set,
    shoot,
    ticks,
    until,
} from './harness.mjs';

test('the minis borrow their bosses’ motion: the Shardling tilts, the Moonjelly pulses (P4.6)', async () => {
    const shard = await practiceGame(7, 0, 11);
    set(shard, 5, 1e9);
    ticks(shard, ENTRANCE);
    let flat = 99;
    for (let i = 0; i < 200; i++) {
        shard.step();
        const b = bossState(shard.scene());
        flat = Math.min(flat, Math.cos(b.aux[KINDS[7].aux.tilt]));
    }
    assert(flat < 0.5, 'the blades’ ring tips well away from flat');
    const jelly = await practiceGame(10, 0, 11);
    set(jelly, 5, 1e9);
    ticks(jelly, ENTRANCE);
    let most = 0;
    for (let i = 0; i < 100; i++) {
        jelly.step();
        most = Math.max(most, bossState(jelly.scene()).aux[KINDS[10].aux.squeeze]);
    }
    assert(most > 0.9, 'the Moonjelly contracts as it swims');
});

test('Kindle (Wave 13): lobs shootable magma, dashes with embers, and opens basalt plates (S10.2)', async () => {
    const game = await practiceGame(8, 0, 17);
    set(game, 5, 1e9);
    ticks(game, ENTRANCE);
    until(game, () => bossShots(game.scene()).some((s) => s.family === SHOT.lob), 1200);
    assert.ok(
        bossHazards(game.scene()).some((h) => h.kind === HAZARD.pool),
        'magma pool warned',
    );
    const lob = bossShots(game.scene()).find((s) => s.family === SHOT.lob);
    shoot(game, lob, 1, { from: 30 });
    assert.ok(
        bossShots(game.scene()).filter((s) => s.family === SHOT.ember).length >= 3,
        'shot-down lob splits into embers',
    );
    assert.ok(
        bossState(game.scene()).aux[KINDS[8].aux.open] > 0.45,
        'basalt plates open after lob',
    );
    until(game, (s) => s.attack === ATTACK.kindleDash, 1200);
});

test('Solstice (Wave 28): breaking a Key-Star cracks the Dyson shell open and runs sweep + burst (S10.3)', async () => {
    const game = await practiceGame(11, 0, 23);
    set(game, 5, 1e9);
    ticks(game, ENTRANCE);
    const stars = bossParts(game.scene()).filter((p) => p.kind === PART.star);
    assert.equal(stars.length, 2, 'two orbiting Key-Star siphon nodes');
    // Break one Key-Star node -> Dyson shell cracks open
    for (let i = 0; i < 6; i++) {
        const cur = bossParts(game.scene()).find((p) => p.kind === PART.star);
        if (!cur) break;
        shoot(game, cur, 1, { from: 30 });
    }
    ticks(game, 6);
    assert.ok(
        bossState(game.scene()).aux[KINDS[11].aux.cracked] > 0.45,
        'Dyson shell cracked open',
    );
    until(game, (s) => s.attack === ATTACK.solsticeSweep, 1200);
    until(game, (s) => s.attack === ATTACK.solsticeBurst, 1200);
});
