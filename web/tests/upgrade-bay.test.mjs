import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRuntime } from '../src/runtime/runtime.mjs';
import { ReplayPlayer, sceneHash } from '../src/runtime/replay/replay.mjs';
import { S } from '../src/runtime/scene-layout.mjs';
import {
    formatUpgradeBuild,
    modCost,
    modRank,
    readUpgradeState,
} from '../src/screens/play/upgrade-bay.mjs';

const bytes = await readFile(new URL('../dist/test.wasm', import.meta.url));

async function freshRuntime(seed = 42) {
    let s = seed;
    return createRuntime(bytes, {
        random: () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0),
    });
}

function killBoss(game) {
    for (let i = 0; i < 80; i++) game.step();
    game.api.web_test_upgrade(0, 6, 0, 0, 0);
}

test('S9: Endless boss and mini-boss defeats award points and roll a 3-card draft', async () => {
    const game = await freshRuntime(101);
    game.start();
    game.api.web_scenario(0);
    // Wave 3 mini-boss (flawless = 1 + 1 = 2 pts)
    game.api.web_test_boss(3, 1, 1);
    killBoss(game);

    const afterMini = readUpgradeState(game, 0);
    assert.equal(afterMini.points, 2);
    assert.equal(afterMini.pending, true);
    assert.equal(afterMini.lastEarned, 2);
    assert.equal(afterMini.lastFlawless, true);
    assert.equal(new Set(afterMini.draft).size, 3);
    assert.ok(afterMini.draft.every((id) => id >= 0 && id < 13));

    // Close bay clears pending while banking points
    game.api.web_upgrade_close();
    const afterClose = readUpgradeState(game, 0);
    assert.equal(afterClose.pending, false);
    assert.equal(afterClose.points, 2);

    // Wave 5 main boss (flawless = 2 + 1 = 3 pts -> total 5 pts)
    game.api.web_test_boss(5, 1, 1);
    killBoss(game);
    const afterBoss = readUpgradeState(game, 0);
    assert.equal(afterBoss.points, 5);
    assert.equal(afterBoss.pending, true);
    assert.equal(afterBoss.lastEarned, 3);
});

test('S9: buying and rerolling deduct points, enforce caps, and reject insufficient points', async () => {
    const game = await freshRuntime(202);
    game.start();
    game.api.web_scenario(0);
    game.api.web_test_boss(5, 1, 1);
    killBoss(game); // 3 pts

    let state = readUpgradeState(game, 0);
    assert.equal(state.points, 3);

    // Reroll costs 1 pt and yields a fresh 3-card draft
    assert.equal(game.api.web_upgrade_reroll(0), 1);
    state = readUpgradeState(game, 0);
    assert.equal(state.points, 2);
    assert.equal(new Set(state.draft).size, 3);

    // Buy an affordable card (find one costing <= 2 pts; if none, reroll once)
    let slot = state.draft.findIndex((id) => modCost(state, id) <= state.points);
    if (slot < 0) {
        game.api.web_upgrade_reroll(0);
        state = readUpgradeState(game, 0);
        slot = state.draft.findIndex((id) => modCost(state, id) <= state.points);
    }
    if (slot >= 0) {
        const modId = state.draft[slot];
        const beforeRank = modRank(state, modId);
        const cost = modCost(state, modId);
        const beforePts = state.points;
        assert.equal(game.api.web_upgrade_buy(0, slot), 1);
        const afterBuy = readUpgradeState(game, 0);
        assert.equal(afterBuy.points, beforePts - cost);
        assert.equal(afterBuy.bought[slot], true);
        assert.equal(modRank(afterBuy, modId), beforeRank + 1);
        // Cannot buy the same drafted card twice in one visit
        assert.equal(game.api.web_upgrade_buy(0, slot), 0);
    }

    // Drain remaining points and verify insufficient points blocks reroll
    while (readUpgradeState(game, 0).points > 0) {
        assert.equal(game.api.web_upgrade_reroll(0), 1);
    }
    assert.equal(game.api.web_upgrade_reroll(0), 0);
    assert.equal(game.api.web_upgrade_buy(0, 0), 0);
});

test('S9: Practice and Campaign never award upgrade bay points', async () => {
    const practice = await freshRuntime(303);
    practice.start(true);
    practice.api.web_boss_practice(0, 0, 0);
    killBoss(practice);
    const pState = readUpgradeState(practice, 0);
    assert.equal(pState.points, 0);
    assert.equal(pState.pending, false);

    const campaign = await freshRuntime(404);
    campaign.startLevel(1);
    campaign.api.web_test_boss(5, 1, 1);
    killBoss(campaign);
    const cState = readUpgradeState(campaign, 0);
    assert.equal(cState.points, 0);
    assert.equal(cState.pending, false);
});

test('S9: Power-up time and Magnet affect Endless pickups, and bay calls replay identically', async () => {
    // 1. Power-up time (mod 6) extends Endless multishot & 2x fire beyond 6000 ms
    const game = await freshRuntime(505);
    game.start();
    game.api.web_scenario(0);
    // Earn points until we can buy mod 6 (Power-up time) and mod 7 (Magnet)
    let boughtTime = false;
    let boughtMagnet = false;
    for (let attempt = 0; attempt < 20 && (!boughtTime || !boughtMagnet); attempt++) {
        game.api.web_test_boss(5, 1, 1);
        killBoss(game);
        for (let r = 0; r < 6; r++) {
            const st = readUpgradeState(game, 0);
            for (const target of [6, 7]) {
                if ((target === 6 && boughtTime) || (target === 7 && boughtMagnet)) continue;
                const slot = st.draft.indexOf(target);
                if (slot >= 0 && game.api.web_upgrade_buy(0, slot) === 1) {
                    if (target === 6) boughtTime = true;
                    if (target === 7) boughtMagnet = true;
                }
            }
            if (boughtTime && boughtMagnet) break;
            if (readUpgradeState(game, 0).points < 2) break;
            game.api.web_upgrade_reroll(0);
        }
        game.api.web_upgrade_close();
    }
    assert.equal(boughtTime, true, 'should acquire Power-up time rank 1');
    assert.equal(boughtMagnet, true, 'should acquire Magnet rank 1');

    // Power-up time (mod 6): 2x fire pickup lasts > 6000ms (base 6000 * 1.2 = 7200ms)
    game.api.web_test_pickup(2); // PICKUP_DOUBLE_FIRE
    game.step();
    const afterCollect = game.stats();
    assert.ok(
        afterCollect.doubleFireMs > 6000,
        `expected Power-up time to extend 2x fire beyond 6000ms, got ${afterCollect.doubleFireMs}`,
    );

    // Magnet (mod 7): collects an S7 Overclock drop at dx=20 (outside base radius 17, inside 17*1.4=23.8)
    const beforeOc = readUpgradeState(game, 0).ranks[3];
    const scene = game.scene();
    game.api.web_test_upgrade(0, 1, 1, scene[S.SHIP_X] + 20, scene[S.SHIP_Y]);
    game.step();
    assert.equal(
        readUpgradeState(game, 0).ranks[3],
        beforeOc + 1,
        'expected Magnet to collect drop at dx=20',
    );

    // 2. Deterministic replay with recorded upgrade bay calls
    const rec = await createRuntime(bytes, {});
    rec.start(false, { seed: '00000000000000000000000000000777' });
    for (let i = 0; i < 60; i++) rec.step({ fire: i % 4 === 0 });
    rec.api.web_upgrade_reroll(0);
    rec.api.web_upgrade_buy(0, 0);
    rec.api.web_upgrade_close();
    for (let i = 0; i < 20; i++) rec.step();
    const liveHash = sceneHash(rec.api.memory, rec.api.web_scene());
    const tape = rec.replays.finish();
    assert.ok(tape, 'recorded replay tape should exist');

    const player = await ReplayPlayer.open(bytes, tape);
    while (player.step()) {}
    const replayHash = sceneHash(player.api.memory, player.api.web_scene());
    assert.equal(replayHash, liveHash);
});

test('S9: co-op awards points independently to living pilots, formats build, and snapshots to results', async () => {
    const coop = await freshRuntime(606);
    coop.startCoop({ friendlyFire: false });
    coop.api.web_scenario(0);
    coop.api.web_test_boss(5, 1, 1);
    for (let i = 0; i < 80; i++) coop.step({ players: [{}, {}] });
    coop.api.web_test_upgrade(0, 6, 0, 0, 0);

    const p1 = readUpgradeState(coop, 0);
    const p2 = readUpgradeState(coop, 1);
    assert.equal(p1.points, 3);
    assert.equal(p2.points, 3);
    assert.equal(p1.pending, true);
    assert.equal(p2.pending, true);

    // P2 can spend independently without affecting P1's points
    const slot2 = p2.draft.findIndex((id) => modCost(p2, id) <= p2.points);
    if (slot2 >= 0) {
        assert.equal(coop.api.web_upgrade_buy(1, slot2), 1);
        assert.equal(readUpgradeState(coop, 0).points, 3);
        assert.ok(readUpgradeState(coop, 1).points < 3);
    }
    coop.api.web_upgrade_close();
    assert.equal(readUpgradeState(coop, 0).pending, false);
    assert.equal(readUpgradeState(coop, 1).pending, false);

    // Build summary formatter covers tracks, one-offs, and banked points
    const text = formatUpgradeBuild({
        points: 2,
        ranks: [2, 1, 0, 0, 0, 0, 0, 0],
        extraLivesBought: 0,
        wingmen: 1,
        anchor: 1,
        shieldReserve: 0,
        piercing: 1,
    });
    assert.equal(text, 'Damage II · Fire rate I · Wingman I · Anchor · Piercing · 2 pts');

    // Solo run end snapshots S9 build + unspent points into result.upgrades.bay
    const solo = await freshRuntime(707);
    solo.start();
    solo.api.web_scenario(0);
    solo.api.web_test_boss(3, 1, 1);
    killBoss(solo);
    solo.api.web_upgrade_close();
    for (let life = 0; life < 5 && !solo.result; life++) {
        if (solo.state === 'playing') solo.api.web_test_overlap();
        for (let i = 0; i < 120 && !solo.result; i++) {
            solo.step();
            if (solo.state === 'playing' && solo.scene()[S.INVINCIBLE_MS] === 0 && i > 0) break;
        }
    }
    assert.ok(solo.result?.upgrades?.bay, 'solo result should include S9 bay snapshot');
    assert.equal(solo.result.upgrades.bay.points, 2);
});

test('the bay waits for the boss death to play out before it opens (and freezes the sim)', async () => {
    // Every element is a do-nothing stand-in; only the open/closed decision is under test.
    const fake = () =>
        new Proxy(function () {}, {
            get: (t, k) =>
                k === Symbol.iterator
                    ? function* () {}
                    : k === Symbol.toPrimitive
                      ? () => ''
                      : k in t
                        ? t[k]
                        : (t[k] = fake()),
            set: (t, k, v) => ((t[k] = v), true),
            apply: () => fake(),
        });
    const nodes = new Map();
    globalThis.document ??= {
        getElementById: (id) => nodes.get(id) ?? nodes.set(id, fake()).get(id),
        createElement: () => fake(),
    };
    const { UpgradeBay } = await import('../src/screens/play/upgrade-bay.mjs');
    // The state record starts 4 bytes in, since a zero pointer means "no state".
    const raw = new Float32Array(new ArrayBuffer(4 + 24 * 4), 4, 24);
    raw[0] = 2; // points
    raw[1] = 1; // pending
    const app = {
        navigation: { screen: 'play' },
        runtime: {
            state: 'playing',
            api: { web_upgrade_state: () => 4, memory: { buffer: raw.buffer } },
        },
        renderer: { observer: { finale: { kind: 0, time: 0 } } },
    };
    const bay = new UpgradeBay(app);
    assert.equal(bay.sync(), false, 'boss death playing: the sim keeps running');
    assert.equal(bay.open, false);
    app.renderer.observer.finale = null;
    assert.equal(bay.sync(), true, 'death over: the bay opens and holds the sim');
    assert.equal(bay.open, true);
});

test('S9: Endless holds next wave while bay is pending and advances after close', async () => {
    const game = await freshRuntime(808);
    game.start();
    game.api.web_scenario(0);
    game.api.web_test_boss(5, 1, 1);
    killBoss(game);
    assert.equal(readUpgradeState(game, 0).pending, true);
    assert.equal(game.scene()[S.WAVE], 5);

    // Even after 5 seconds (well past BOSS_RECOVERY_MS = 1.2s), wave 6 and its rocks wait.
    for (let i = 0; i < 250; i++) game.step();
    assert.equal(game.scene()[S.WAVE], 5);
    assert.equal(game.scene()[S.PENDING_ROCKS], 0);

    game.api.web_upgrade_close();
    for (let i = 0; i < 80; i++) game.step();
    assert.ok(game.scene()[S.WAVE] >= 6, 'wave advances once bay closes');
});

test('S9: Combo Window upgrade extends multiplier expiry and SCENE_CHAIN_MS past 3000 ms', async () => {
    const game = await freshRuntime(909);
    game.start();
    game.api.web_scenario(0);
    for (let round = 0; round < 5; round++) {
        game.api.web_test_boss(5, 1, 1);
        killBoss(game);
    }
    let state = readUpgradeState(game, 0);
    while (!state.draft.includes(5) && state.points > 1) {
        assert.equal(game.api.web_upgrade_reroll(0), 1);
        state = readUpgradeState(game, 0);
    }
    const slot = state.draft.indexOf(5);
    assert.ok(slot >= 0, 'Combo Window (id 5) drafted');
    assert.equal(game.api.web_upgrade_buy(0, slot), 1);
    assert.equal(modRank(readUpgradeState(game, 0), 5), 1);
    game.api.web_upgrade_close();

    game.api.web_scenario(0);
    game.api.web_test_upgrade(0, 4, 2, 0, 0); // x2 multiplier at current game_ms
    for (let i = 0; i < 160; i++) game.step(); // 3200 ms > default 3000 ms, < 3400 ms
    assert.equal(game.scene()[S.MULTIPLIER], 2);
    assert.ok(game.scene()[S.CHAIN_MS] > 0 && game.scene()[S.CHAIN_MS] <= 400);

    for (let i = 0; i < 15; i++) game.step(); // 3500 ms >= 3400 ms
    assert.equal(game.scene()[S.MULTIPLIER], 1);
    assert.equal(game.scene()[S.CHAIN_MS], 0);
});
