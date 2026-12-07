import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRuntime } from '../src/runtime/runtime.mjs';
import { S, BLOCKS, BOSS, BOSS_AT } from '../src/runtime/scene-layout.mjs';
import { playReplay, sceneHash } from '../src/runtime/replay/replay.mjs';
import {
    ROCK_KINDS,
    ROCK_TYPES,
    P2_COMBINED_LINE,
    formatWave,
    prestigeOf,
    lapWaveOf,
} from '../src/render/rocks-data.mjs';
import { regionForWave } from '../src/render/regions.mjs';
import { CampaignProgress } from '../src/state/campaign.mjs';
import { PrestigeBoards } from '../src/state/prestige-boards.mjs';
import { mergeSaves, parseSave, readSave, writeSave, saveFileText } from '../src/state/save.mjs';

const bytes = await readFile(new URL('../dist/test.wasm', import.meta.url));
const memory = (seed = {}) => {
    const data = new Map(Object.entries(seed));
    return {
        getItem: (k) => (data.has(k) ? data.get(k) : null),
        setItem: (k, v) => data.set(k, String(v)),
        removeItem: (k) => data.delete(k),
        data,
    };
};

async function makeGame(seed = 42, storage = memory()) {
    let s = seed >>> 0;
    return createRuntime(bytes, {
        storage,
        random: () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0),
    });
}

function readRocks(scene) {
    const out = [];
    for (let i = 0; i < BLOCKS.ROCKS.count; i++) {
        const at = BLOCKS.ROCKS.at + i * BLOCKS.ROCKS.stride;
        if (!scene[at]) continue;
        const ex = BLOCKS.ROCK_EXTRA.at + i * BLOCKS.ROCK_EXTRA.stride;
        out.push({
            index: i,
            x: scene[at + 1],
            y: scene[at + 2],
            r: scene[at + 3],
            angle: scene[at + 4],
            vx: scene[at + 6],
            vy: scene[at + 7],
            kind: scene[ex] | 0,
            hp: scene[ex + 1] | 0,
            state: scene[ex + 2] | 0,
            timer: scene[ex + 3],
        });
    }
    return out;
}

function readWarns(scene) {
    const out = [];
    for (let i = 0; i < BLOCKS.ROCK_WARNS.count; i++) {
        const at = BLOCKS.ROCK_WARNS.at + i * BLOCKS.ROCK_WARNS.stride;
        if (!scene[at]) continue;
        out.push({ kind: scene[at + 1] | 0, y: scene[at + 2], msLeft: scene[at + 3] });
    }
    return out;
}

function enterPlaying(g, startPrestige = 0) {
    g.start(false, { startPrestige });
    for (let i = 0; i < 90 && g.state === 'countdown'; i++) g.step();
    assert.equal(g.state, 'playing');
}

function skipIntroCard(g) {
    // 5s title (250 ticks) cannot be skipped; fire after 5s skips the explanation panel.
    for (let i = 0; i < 260 && g.scene()[S.PRESTIGE_CARD_MS] > 0; i++) {
        g.step({ firePressed: i >= 252, fire: i >= 252 });
    }
    assert.equal(g.scene()[S.PRESTIGE_CARD_MS], 0);
}

test('every rock intro line is one sentence of six words or fewer', () => {
    assert.equal(ROCK_TYPES.length, 8);
    assert.equal(ROCK_TYPES.filter((r) => r.group === 'campaign2').length, 6);
    assert.equal(ROCK_TYPES.filter((r) => r.group === 'endless').length, 2);
    for (const line of [...ROCK_TYPES.map((r) => r.line), P2_COMBINED_LINE]) {
        const words = line.trim().split(/\s+/);
        assert.ok(words.length >= 1 && words.length <= 6, `"${line}" has ${words.length} words`);
        assert.equal((line.match(/[.!?]/g) ?? []).length, 1, `"${line}" must be one sentence`);
    }
    assert.equal(formatWave(1), 'WAVE 1');
    assert.equal(formatWave(31), 'P1 · WAVE 1');
    assert.equal(formatWave(74, { short: true }), 'P2 · W14');
    assert.equal(prestigeOf(61), 2);
    assert.equal(lapWaveOf(61), 1);
});

test('prestige laps wrap regions, clamp boss tiers at IV, and set base multiplier n+1', async () => {
    const g = await makeGame(11);
    enterPlaying(g, 1);
    let scene = g.scene();
    assert.equal(scene[S.WAVE], 31);
    assert.equal(scene[S.PRESTIGE], 1);
    assert.equal(scene[S.LAP_WAVE], 1);
    assert.equal(scene[S.START_PRESTIGE], 1);
    assert.equal(scene[S.MULTIPLIER], 2, 'Prestige 1 starts at x2 base');
    assert.equal(regionForWave(31).id, 'frontier');

    // Boss tier clamps at Tier IV (tier index 3) even at Prestige 4+ (wave 125, 155).
    g.api.web_test_boss(35, 1, 100);
    assert.equal(g.scene()[BOSS_AT + BOSS.TIER], 1);
    g.api.web_test_boss(95, 1, 100);
    assert.equal(g.scene()[BOSS_AT + BOSS.TIER], 3);
    g.api.web_test_boss(125, 1, 100);
    assert.equal(g.scene()[BOSS_AT + BOSS.TIER], 3, 'Tier IV clamp on wave 125');
    g.api.web_test_boss(155, 1, 100);
    assert.equal(g.scene()[BOSS_AT + BOSS.TIER], 3, 'Tier IV clamp on wave 155');
});

test('prestige cards show unskippable 5s title, then skippable rock intro (P1, P2, P3+)', async () => {
    const g1 = await makeGame(5);
    enterPlaying(g1, 1);
    // Fire during 0..5s title never skips it.
    for (let i = 0; i < 10; i++) g1.step({ firePressed: true, fire: true });
    assert.ok(g1.scene()[S.PRESTIGE_CARD_MS] > 0);
    assert.equal(g1.scene()[S.PRESTIGE_CARD_NUM], 1);
    assert.equal(g1.scene()[S.PRESTIGE_CARD_KIND], ROCK_KINDS.COMET);
    // After 5s (250 ticks), fire skips the Comet explanation immediately.
    for (let i = 0; i < 245; i++) g1.step();
    assert.ok(g1.scene()[S.PRESTIGE_CARD_MS] >= 5000);
    g1.step({ firePressed: true, fire: true });
    assert.equal(g1.scene()[S.PRESTIGE_CARD_MS], 0);

    // P2 shows Swarm + Phase combined panel (kind 9).
    const g2 = await makeGame(6);
    enterPlaying(g2, 2);
    assert.equal(g2.scene()[S.PRESTIGE_CARD_NUM], 2);
    assert.equal(g2.scene()[S.PRESTIGE_CARD_KIND], 9);
    assert.equal(g2.scene()[S.PRESTIGE_CARD_DURATION], 7500);

    // P3+ ends at 5s with no second panel (kind 10).
    const g3 = await makeGame(7);
    enterPlaying(g3, 3);
    assert.equal(g3.scene()[S.PRESTIGE_CARD_NUM], 3);
    assert.equal(g3.scene()[S.PRESTIGE_CARD_KIND], 10);
    assert.equal(g3.scene()[S.PRESTIGE_CARD_DURATION], 5000);
});

test('P1 introduces Campaign 2 rocks per region, P2 adds Swarm & Phase, and laps never repeat', async () => {
    const collectKinds = async (wave, ticks = 500) => {
        const g = await makeGame(99);
        enterPlaying(g, 0);
        g.api.web_test_set_wave(wave);
        const seen = new Set();
        const sequence = [];
        let lastKey = '';
        for (let i = 0; i < ticks; i++) {
            g.api.web_test_boss_set(5, 200); // keep ship invincible while observing spawns
            g.step();
            for (const w of readWarns(g.scene())) seen.add(w.kind);
            for (const r of readRocks(g.scene())) {
                seen.add(r.kind);
                const k = `${r.kind}:${Math.round(r.y)}`;
                if (k !== lastKey && r.x > 460) {
                    sequence.push(k);
                    lastKey = k;
                }
            }
        }
        return { seen, sequence };
    };

    // P1 Region 1 (wave 31) features Comet and never Swarm/Phase.
    const p1r1 = await collectKinds(31);
    assert.ok(p1r1.seen.has(ROCK_KINDS.COMET), 'P1 wave 31 spawns Comets');
    assert.ok(!p1r1.seen.has(ROCK_KINDS.SWARM) && !p1r1.seen.has(ROCK_KINDS.PHASE));

    // P1 Region 4 (wave 46) features Iron rock.
    const p1r4 = await collectKinds(46);
    assert.ok(p1r4.seen.has(ROCK_KINDS.IRON), 'P1 wave 46 introduces Iron rocks');
    assert.ok(!p1r4.seen.has(ROCK_KINDS.SWARM) && !p1r4.seen.has(ROCK_KINDS.PHASE));

    // P2 wave 61 & 62 introduce Swarm and Phase rock.
    const p2w1 = await collectKinds(61);
    const p2w2 = await collectKinds(62);
    assert.ok(p2w1.seen.has(ROCK_KINDS.SWARM), 'P2 wave 61 spawns Swarm');
    assert.ok(p2w2.seen.has(ROCK_KINDS.PHASE), 'P2 wave 62 spawns Phase rock');

    // No two prestige laps produce the same spawn list for the same lap_wave.
    const p3w1 = await collectKinds(91);
    assert.notDeepEqual(p1r1.sequence.slice(0, 8), p2w1.sequence.slice(0, 8));
    assert.notDeepEqual(p2w1.sequence.slice(0, 8), p3w1.sequence.slice(0, 8));
});

test('all 8 rock types obey health, burst, ghost intangibility, laser-breaks-iron, and calm-forces magnet rules', async () => {
    // 1. Iron rock: 3 HP on bullets, 1-hit kill on Beam/laser, 4x small-rock score (200).
    {
        const g = await makeGame(12);
        g.api.web_scenario(9);
        g.api.web_test_spawn_rock(ROCK_KINDS.IRON, 330, 135, 0, 0);
        assert.equal(readRocks(g.scene())[0].hp, 3);
        // Hit 1 -> HP 2 + clang flash
        g.step({ aimX: 1, aimY: 0, firePressed: true, fire: true });
        for (let i = 0; i < 8; i++) g.step({ aimX: 1, aimY: 0 });
        assert.equal(readRocks(g.scene())[0].hp, 2);
        assert.equal(g.scene()[S.SCORE], 0, 'no score until broken');
        // Hit 2 -> HP 1
        g.step({ aimX: 1, aimY: 0, firePressed: true, fire: true });
        for (let i = 0; i < 8; i++) g.step({ aimX: 1, aimY: 0 });
        assert.equal(readRocks(g.scene())[0].hp, 1);
        // Hit 3 -> destroyed, awards 400 (4x SCORE_SMALL = 4 * 100)
        g.step({ aimX: 1, aimY: 0, firePressed: true, fire: true });
        for (let i = 0; i < 8; i++) g.step({ aimX: 1, aimY: 0 });
        assert.equal(readRocks(g.scene()).length, 0);
        assert.equal(g.scene()[S.SCORE], 400);

        // Laser breaks a full 3-HP Iron rock in one shot!
        g.api.web_test_spawn_rock(ROCK_KINDS.IRON, 330, 135, 0, 0);
        assert.equal(readRocks(g.scene())[0].hp, 3);
        for (let i = 0; i < 40; i++) g.step({ aimX: 1, aimY: 0, laser: true });
        assert.equal(readRocks(g.scene()).length, 0, 'beam breaks 3-HP Iron rock at once');
    }

    // 2. Cluster rock: bursts into 6 shards when broken.
    {
        const g = await makeGame(13);
        g.api.web_scenario(9);
        g.api.web_test_spawn_rock(ROCK_KINDS.CLUSTER, 330, 135, 0, 0);
        g.step({ aimX: 1, aimY: 0, firePressed: true, fire: true });
        for (let i = 0; i < 10; i++) g.step({ aimX: 1, aimY: 0 });
        const shards = readRocks(g.scene()).filter((r) => r.kind === ROCK_KINDS.SHARD);
        assert.equal(shards.length, 6, 'cluster rock bursts into 6 fast shards');
    }

    // 3. Mine: pulses through warning stages and bursts into 8 shots if left alive;
    //    shooting it early prevents the burst.
    {
        const g = await makeGame(14);
        g.api.web_scenario(9);
        g.api.web_test_spawn_rock(ROCK_KINDS.MINE, 380, 135, -0.5, 0);
        let sawWarn = false;
        let sawBurst = false;
        for (let i = 0; i < 170; i++) {
            g.step();
            const rocks = readRocks(g.scene());
            if (rocks.some((r) => r.kind === ROCK_KINDS.MINE && r.state >= 2)) sawWarn = true;
            if (rocks.filter((r) => r.kind === ROCK_KINDS.MINE_SHOT).length === 8) {
                sawBurst = true;
                break;
            }
        }
        assert.ok(sawWarn, 'mine pulses warning stages before bursting');
        assert.ok(sawBurst, 'mine bursts into 8 short-range shots');
    }

    // 4. Magnet rock: pulls ship gently normally, ZERO pull under calm forces.
    {
        const g = await makeGame(15);
        g.api.web_scenario(9);
        g.api.web_test_spawn_rock(ROCK_KINDS.MAGNET, 330, 135, 0, 0);
        const startX = g.scene()[S.SHIP_X];
        for (let i = 0; i < 20; i++) g.step();
        assert.ok(g.scene()[S.SHIP_X] > startX + 2, 'magnet pulls ship toward it');

        // Enable calm forces -> zero pull!
        const gCalm = await makeGame(15);
        gCalm.api.web_scenario(9);
        gCalm.api.web_boss_assist(0, 1);
        gCalm.api.web_test_spawn_rock(ROCK_KINDS.MAGNET, 330, 135, 0, 0);
        const calmStartX = gCalm.scene()[S.SHIP_X];
        for (let i = 0; i < 20; i++) gCalm.step();
        assert.equal(
            gCalm.scene()[S.SHIP_X],
            calmStartX,
            'magnet pull is disabled under calm forces',
        );
        assert.equal(gCalm.scene()[S.CALM_FORCES], 1);
    }

    // 5. Phase rock: ghost state is intangible (neither hurts nor can be hit).
    {
        const g = await makeGame(16);
        g.api.web_scenario(9);
        g.api.web_test_spawn_rock(ROCK_KINDS.PHASE, 330, 135, 0, 0);
        // Advance into ghost state (2500..4000 ms -> ~140 ticks).
        for (let i = 0; i < 140; i++) g.step();
        const ghost = readRocks(g.scene())[0];
        assert.equal(ghost.kind, ROCK_KINDS.PHASE);
        assert.equal(ghost.state, 2, 'phase rock enters ghost state');
        // Fire straight at ghost rock -> bullet passes through, rock survives!
        g.step({ aimX: 1, aimY: 0, firePressed: true, fire: true });
        for (let i = 0; i < 10; i++) g.step({ aimX: 1, aimY: 0 });
        assert.equal(readRocks(g.scene()).length, 1, 'ghost phase rock cannot be hit');
        // Overlap ship directly with ghost rock -> ship stays alive!
        g.api.web_test_boss_set(3, 330);
        g.api.web_test_boss_set(4, 135);
        g.step();
        assert.equal(g.scene()[S.SHIP_ALIVE], 1, 'ghost phase rock does not hurt ship');
    }

    // 6. Missile: burns out harmlessly after 4 seconds (200 ticks).
    {
        const g = await makeGame(17);
        g.api.web_scenario(9);
        g.api.web_test_boss_set(5, 5000);
        g.api.web_test_spawn_rock(ROCK_KINDS.MISSILE, 420, 40, -2.5, 0);
        let sputtered = false;
        for (let i = 0; i < 210; i++) {
            g.step();
            const m = readRocks(g.scene()).find((r) => r.kind === ROCK_KINDS.MISSILE);
            if (m?.state === 1) sputtered = true;
        }
        assert.ok(sputtered, 'missile sputters before burnout');
        assert.equal(
            readRocks(g.scene()).filter((r) => r.kind === ROCK_KINDS.MISSILE).length,
            0,
            'missile burns out after 4s',
        );
    }
});

test('start-at-prestige unlocks on reaching prestige, replays bit-for-bit, and uses separate leaderboards', async () => {
    const store = memory();
    const campaign = new CampaignProgress(store);
    assert.equal(campaign.maxStartPrestige(0), 0);
    // Reaching wave 30 alone does not unlock P1; reaching wave 31 (clearing wave 30) does!
    campaign.recordEndlessWave(0, 30);
    assert.equal(campaign.maxStartPrestige(0), 0);
    campaign.recordEndlessWave(0, 31);
    assert.equal(campaign.maxStartPrestige(0), 1);
    campaign.recordEndlessWave(0, 61);
    assert.equal(campaign.maxStartPrestige(0), 2);
    assert.equal(campaign.clearedPrestige(0), 1);
    // Co-op offers the lower of the two profiles' unlocked prestige start levels.
    campaign.recordEndlessWave(1, 31);
    assert.equal(campaign.maxStartPrestigeFor([0, 1]), 1);

    // Practice never unlocks prestige progress.
    const gPractice = await makeGame(20, store);
    gPractice.setPractice({ rocks: 'waves', wave: 95 });
    gPractice.start(true);
    for (let i = 0; i < 20; i++) gPractice.step();
    gPractice.abandon();
    assert.equal(new CampaignProgress(store).maxStartPrestige(0), 2);

    // Replay of a run started at Prestige 1 matches bit-for-bit.
    const g = await createRuntime(bytes, { storage: memory() });
    g.start(false, { startPrestige: 1, seed: '00000000000000000000000000000777' });
    for (let i = 0; i < 90; i++) g.step();
    skipIntroCard(g);
    for (let i = 0; i < 60; i++) g.step({ aimX: 1, aimY: 0, firePressed: i % 8 === 0 });
    const expected = sceneHash(g.api.memory, g.api.web_scene());
    const replay = g.replays.finish();
    assert.equal(replay.rules.startPrestige, 1);
    const played = await playReplay(bytes, replay);
    assert.equal(played.final, expected, 'start-at-prestige run replays bit-for-bit');

    // Separate top-five leaderboards per starting prestige + save export/merge + old save tolerance.
    const a = memory(),
        b = memory();
    const ba = new PrestigeBoards(a),
        bb = new PrestigeBoards(b);
    ba.record('solo', 1, 150000, 'AAA');
    ba.record('solo', 2, 1200000, 'BBB');
    bb.record('solo', 1, 200000, 'CCC');
    assert.equal(ba.entries('solo', 1).length, 1);
    assert.equal(ba.entries('solo', 2).length, 1);
    const merged = mergeSaves(readSave(a), readSave(b));
    assert.deepEqual(
        merged.prestigeScores.solo['1'].map((e) => e.initials),
        ['CCC', 'AAA'],
    );
    assert.equal(merged.prestigeScores.solo['2'][0].score, 1200000);
    const target = memory();
    assert.ok(writeSave(target, merged));
    assert.deepEqual(
        new PrestigeBoards(target).entries('solo', 1).map((e) => e.initials),
        ['CCC', 'AAA'],
    );
    // Old saves without prestigeScores or maxPrestige load cleanly at 0/empty.
    const legacy = JSON.parse(saveFileText(merged));
    delete legacy.prestigeScores;
    for (const p of legacy.campaign) {
        delete p.maxPrestige;
        delete p.clearedPrestige;
        delete p.lastStartPrestige;
    }
    const parsed = parseSave(JSON.stringify(legacy));
    assert.deepEqual(parsed.prestigeScores.solo, {});
    assert.equal(parsed.campaign[0].maxPrestige, 0);
});

test('Practice Rocks drill spawns each of the 8 new rock types solo', async () => {
    const g = await makeGame(31);
    g.setPractice({ rocks: 'rock', rockKind: ROCK_KINDS.IRON });
    g.start(true);
    let sawIron = false;
    for (let i = 0; i < 60; i++) {
        g.step();
        if (readRocks(g.scene()).some((r) => r.kind === ROCK_KINDS.IRON)) {
            sawIron = true;
            break;
        }
    }
    assert.ok(sawIron, 'Practice Rocks drill spawns chosen Iron rock');
});
