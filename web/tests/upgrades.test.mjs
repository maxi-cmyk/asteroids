import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRuntime } from '../src/runtime/runtime.mjs';
import { S, BLOCKS, recordAt } from '../src/runtime/scene-layout.mjs';

const testBytes = await readFile(new URL('../dist/test.wasm', import.meta.url));
const seeded = (seed) => {
    let s = seed >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0);
};

async function makeSolo(seed = 101, prestige = 0) {
    const rt = await createRuntime(testBytes, { random: seeded(seed) });
    if (prestige > 0) rt.api.web_start_prestige(0, prestige);
    else rt.start();
    for (let i = 0; i < 90; i++) rt.step(2048, 2048, 0, 0, 0);
    assert.equal(rt.scene()[S.STATE], 2, 'entered playing state');
    return rt;
}

async function makeCoop(seed = 202) {
    const rt = await createRuntime(testBytes, { random: seeded(seed) });
    rt.startCoop(false);
    for (let i = 0; i < 90; i++) {
        rt.api.web_coop_input(0, 0, 0, 0, 1, 0, 0, 0, 0);
        rt.api.web_coop_input(1, 0, 0, 0, 1, 0, 0, 0, 0);
        rt.step(2048, 2048, 0, 0, 0);
    }
    assert.equal(rt.coopPlayers()[0].scene[S.STATE], 2, 'co-op entered playing state');
    return rt;
}

function activeDrops(scene) {
    const out = [];
    for (let i = 0; i < BLOCKS.UPGRADE_DROPS.count; i++) {
        const at = recordAt(BLOCKS.UPGRADE_DROPS, i);
        if (scene[at]) {
            out.push({
                kind: scene[at + 1] | 0,
                x: scene[at + 2],
                y: scene[at + 3],
                age: scene[at + 4],
            });
        }
    }
    return out;
}

test('S7: triggers fire in Endless only (never Campaign, Practice, or Demo)', async () => {
    // Campaign: defeating boss drops nothing
    const camp = await createRuntime(testBytes, { random: seeded(7) });
    camp.startLevel(1);
    for (let i = 0; i < 90; i++) camp.step(2048, 2048, 0, 0, 0);
    camp.api.web_test_boss(5, 1, 1);
    for (let i = 0; i < 80; i++) camp.step(2048, 2048, 0, 0, 0); // finish entrance
    camp.api.web_test_upgrade(0, 6, 0, 0, 0); // defeat boss
    assert.equal(activeDrops(camp.scene()).length, 0, 'campaign boss drops no upgrade');

    // Practice: spawning drop is suppressed
    const prac = await createRuntime(testBytes, { random: seeded(8) });
    prac.start(true);
    prac.api.web_test_upgrade(0, 1, 0, 200, 135);
    assert.equal(activeDrops(prac.scene()).length, 0, 'practice never drops upgrades');

    // Demo: spawning drop is suppressed
    const demo = await createRuntime(testBytes, { random: seeded(9) });
    demo.api.web_demo();
    demo.api.web_test_upgrade(0, 1, 0, 200, 135);
    assert.equal(activeDrops(demo.scene()).length, 0, 'demo never drops upgrades');
});

test('S7: boss drops Wingman alongside health drop, mini drops Overclock, auto-homes after 8s', async () => {
    const rt = await makeSolo(11);
    // Boss defeat (wave 5)
    rt.api.web_test_boss(5, 1, 1);
    for (let i = 0; i < 90; i++) rt.step(2048, 2048, 0, 0, 0);
    rt.api.web_test_upgrade(0, 6, 0, 0, 0);
    const afterBoss = rt.scene();
    assert.equal(afterBoss[S.PICKUP_ACTIVE], 1, 'health drop still appears');
    const drops = activeDrops(afterBoss);
    assert.equal(drops.length, 1, 'upgrade drop appears alongside health drop');
    assert.equal(drops[0].kind, 0, 'boss drops Wingman (kind 0)');

    // Wait >8 s without moving: drop should auto-home to pilot and trigger first-meeting card
    for (let i = 0; i < 470; i++) rt.step(2048, 2048, 0, 0, 0);
    const collected = rt.scene();
    assert.equal(collected[S.UPG_WINGMEN], 1, 'auto-homed Wingman collected');
    assert.equal(collected[S.UPG_WINGMEN_EARNED], 1);
    assert.equal(collected[S.UPG_CARD_KIND], 1, 'Wingman first-meeting card shown');
    assert.ok(collected[S.UPG_CARD_MS] > 0);

    // Mini-boss defeat (wave 3)
    rt.api.web_test_boss(3, 1, 1);
    for (let i = 0; i < 90; i++) rt.step(2048, 2048, 0, 0, 0);
    rt.api.web_test_upgrade(0, 6, 0, 0, 0);
    const miniDrops = activeDrops(rt.scene());
    assert.ok(
        miniDrops.some((d) => d.kind === 1),
        'mini-boss drops Overclock (kind 1)',
    );
});

test('S7: caps and overflow score bonuses for Wingman, Overclock, and Anchor', async () => {
    const rt = await makeSolo(22);
    // Wingman cap 2 -> 3rd pays overflow bonus
    rt.api.web_test_upgrade(0, 0, 0, 120, 120);
    rt.api.web_test_upgrade(0, 0, 0, 120, 120);
    assert.equal(rt.scene()[S.UPG_WINGMEN], 2);
    const scoreBeforeW = rt.scene()[S.SCORE];
    rt.api.web_test_upgrade(0, 0, 0, 120, 120);
    assert.equal(rt.scene()[S.UPG_WINGMEN], 2, 'wingman capped at 2');
    assert.ok(rt.scene()[S.SCORE] > scoreBeforeW, '3rd wingman pays score bonus');

    // Overclock cap 5 -> 6th pays overflow bonus
    for (let i = 0; i < 5; i++) rt.api.web_test_upgrade(0, 0, 1, 120, 120);
    assert.equal(rt.scene()[S.UPG_OVERCLOCK], 5);
    const scoreBeforeO = rt.scene()[S.SCORE];
    rt.api.web_test_upgrade(0, 0, 1, 120, 120);
    assert.equal(rt.scene()[S.UPG_OVERCLOCK], 5, 'overclock capped at 5');
    assert.ok(rt.scene()[S.SCORE] > scoreBeforeO, '6th overclock pays score bonus');

    // Anchor cap 1 -> 2nd pays overflow bonus
    rt.api.web_test_upgrade(0, 0, 2, 120, 120);
    assert.equal(rt.scene()[S.UPG_ANCHOR], 1);
    const scoreBeforeA = rt.scene()[S.SCORE];
    rt.api.web_test_upgrade(0, 0, 2, 120, 120);
    assert.equal(rt.scene()[S.UPG_ANCHOR], 1, 'anchor capped at 1');
    assert.ok(rt.scene()[S.SCORE] > scoreBeforeA, '2nd anchor pays score bonus');
});

test('S7: Wingman absorbs one threat without costing a life and survives pilot death', async () => {
    const rt = await makeSolo(33);
    rt.api.web_test_upgrade(0, 0, 0, 100, 100);
    rt.step(2048, 2048, 0, 0, 0);
    const before = rt.scene();
    const wx = before[recordAt(BLOCKS.WINGMEN, 0) + 1];
    const wy = before[recordAt(BLOCKS.WINGMEN, 0) + 2];
    const livesBefore = before[S.LIVES];
    const scoreBefore = before[S.SCORE];

    // Spawn a rock directly on the wingman (away from ship)
    rt.api.web_test_upgrade(0, 3, 0, wx, wy);
    rt.step(2048, 2048, 0, 0, 0);
    const afterHit = rt.scene();
    assert.equal(afterHit[S.UPG_WINGMEN], 0, 'wingman destroyed on contact');
    assert.equal(afterHit[S.UPG_WINGMEN_LOST], 1);
    assert.equal(afterHit[S.LIVES], livesBefore, 'pilot never loses a life from wingman hit');
    assert.ok(afterHit[S.SCORE] > scoreBefore, 'rock destroyed by wingman awards score');

    // Wingman survives pilot death; Overclock loses 1 stack on pilot death
    rt.api.web_test_upgrade(0, 0, 0, 100, 100);
    rt.api.web_test_upgrade(0, 0, 1, 100, 100);
    rt.api.web_test_upgrade(0, 0, 1, 100, 100);
    assert.equal(rt.scene()[S.UPG_WINGMEN], 1);
    assert.equal(rt.scene()[S.UPG_OVERCLOCK], 2);
    rt.api.web_test_upgrade(0, 5, 0, 0, 0); // kill pilot
    const afterDeath = rt.scene();
    assert.equal(afterDeath[S.UPG_WINGMEN], 1, 'wingman survives pilot death');
    assert.equal(afterDeath[S.UPG_OVERCLOCK], 1, 'overclock loses 1 stack on death');
    assert.equal(afterDeath[S.UPG_OVERCLOCK_LOST], 1);
});

test('S7: Overclock scales secondary cooldown and windup', async () => {
    const rt = await makeSolo(44);
    rt.api.web_loadout(0, 0, 0, 0, 1); // Beam: 5000ms cooldown, 1500ms windup
    // Set loadout before game_ms advances on fresh runtime
    const rt2 = await createRuntime(testBytes, { random: seeded(44) });
    rt2.start();
    rt2.api.web_loadout(0, 0, 0, 0, 1);
    for (let i = 0; i < 90; i++) rt2.step(2048, 2048, 0, 0, 0);
    const baseCd = rt2.scene()[S.SECONDARY_COOLDOWN];
    const baseWu = rt2.scene()[S.SECONDARY_WINDUP];
    assert.ok(baseCd > 0 && baseWu > 0);

    for (let i = 0; i < 5; i++) rt2.api.web_test_upgrade(0, 0, 1, 100, 100);
    const ocScene = rt2.scene();
    assert.equal(ocScene[S.SECONDARY_COOLDOWN], Math.floor((baseCd * 5) / 10));
    assert.equal(ocScene[S.SECONDARY_WINDUP], Math.floor((baseWu * 10) / 15));
});

test('S7: Anchor halves multiplier on death with prestige floor and survives death', async () => {
    // Prestige 0: base = 1; x5 -> x2 on death
    const rt0 = await makeSolo(55, 0);
    rt0.api.web_test_upgrade(0, 0, 2, 100, 100); // grant Anchor
    rt0.api.web_test_upgrade(0, 4, 5, 0, 0); // set multiplier x5
    rt0.api.web_test_upgrade(0, 5, 0, 0, 0); // kill pilot
    assert.equal(rt0.scene()[S.MULTIPLIER], 2, 'x5 halves to x2');
    assert.equal(rt0.scene()[S.UPG_ANCHOR], 1, 'Anchor is never lost');

    // Prestige 2: base = 3; start has no upgrades; x5 -> floor(5/2)=2 clamped to base 3
    const rt2 = await makeSolo(56, 2);
    assert.equal(rt2.scene()[S.UPG_WINGMEN], 0, 'prestige start grants no wingmen');
    assert.equal(rt2.scene()[S.UPG_OVERCLOCK], 0, 'prestige start grants no overclock');
    assert.equal(rt2.scene()[S.UPG_ANCHOR], 0, 'prestige start grants no anchor');
    rt2.api.web_test_upgrade(0, 0, 2, 100, 100);
    rt2.api.web_test_upgrade(0, 4, 5, 0, 0);
    rt2.api.web_test_upgrade(0, 5, 0, 0, 0);
    assert.equal(
        rt2.scene()[S.MULTIPLIER],
        3,
        'halved multiplier never drops below prestige base n+1',
    );
});

test('S7: flawless region clear awards Anchor; losing a life in region suppresses it', async () => {
    const rt = await makeSolo(66);
    // Advance from wave 1 -> wave 6 without losing a life -> Anchor drops!
    rt.api.web_test_upgrade(0, 2, 6, 0, 0);
    assert.ok(
        activeDrops(rt.scene()).some((d) => d.kind === 2),
        'flawless region clear drops Anchor',
    );

    // Lose a life in region 2, then advance to wave 11 -> no new Anchor drop
    const rtLost = await makeSolo(67);
    rtLost.api.web_test_upgrade(0, 5, 0, 0, 0); // die in region 1
    for (let i = 0; i < 80; i++) rtLost.step(2048, 2048, 0, 0, 0); // respawn
    rtLost.api.web_test_upgrade(0, 2, 6, 0, 0);
    assert.equal(
        activeDrops(rtLost.scene()).filter((d) => d.kind === 2).length,
        0,
        'region with life lost does not award Anchor',
    );
});

test('S7: co-op ownership and deterministic replay', async () => {
    const coop = await makeCoop(77);
    // Grant Wingman to P0 and Overclock to P1: strictly independent
    coop.api.web_test_upgrade(0, 0, 0, 100, 100);
    coop.api.web_test_upgrade(1, 0, 1, 100, 160);
    const [p0, p1] = coop.coopPlayers();
    assert.equal(p0.scene[S.UPG_WINGMEN], 1);
    assert.equal(p0.scene[S.UPG_OVERCLOCK], 0);
    assert.equal(p1.scene[S.UPG_WINGMEN], 0);
    assert.equal(p1.scene[S.UPG_OVERCLOCK], 1);

    // Flawless region clear with both pilots alive drops 2 Anchors
    coop.api.web_test_upgrade(0, 2, 6, 0, 0);
    assert.equal(
        activeDrops(coop.coopPlayers()[0].scene).filter((d) => d.kind === 2).length,
        2,
        'flawless co-op region drops Anchor for both pilots',
    );

    // Replay determinism: two fresh runs with identical steps produce identical scenes
    const rA = await makeSolo(99);
    const rB = await makeSolo(99);
    for (const r of [rA, rB]) {
        r.api.web_test_upgrade(0, 0, 0, 100, 100);
        r.api.web_test_upgrade(0, 0, 1, 100, 100);
        r.api.web_test_upgrade(0, 0, 2, 100, 100);
        for (let i = 0; i < 30; i++) r.step(2500, 1800, i % 4 === 0 ? 1 : 0, 0, 0);
    }
    assert.deepEqual(
        Array.from(rA.scene()),
        Array.from(rB.scene()),
        'upgrade state is replay-deterministic',
    );
});

test('S7: Practice mode allows explicitly testing upgrades and spawning upgrade drops', async () => {
    const prac = await createRuntime(testBytes, { random: seeded(88) });
    prac.start(true);
    prac.practiceUpgrades(2, 4, 1);
    const s = prac.scene();
    assert.equal(s[S.UPG_WINGMEN], 2);
    assert.equal(s[S.UPG_OVERCLOCK], 4);
    assert.equal(s[S.UPG_ANCHOR], 1);

    prac.practiceSpawn(4);
    prac.practiceSpawn(5);
    prac.practiceSpawn(6);
    const drops = activeDrops(prac.scene());
    assert.deepEqual(
        drops.map((d) => d.kind),
        [0, 1, 2],
        'practice spawn drops Wingman, Overclock, and Anchor pickups',
    );
});
