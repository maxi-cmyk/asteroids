import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
    ACHIEVEMENTS,
    VALID_UNLOCK_KEYS,
    achievementLabel,
    tierKey,
} from '../src/achievements/list.mjs';
import {
    ACHIEVEMENTS_KEY,
    AchievementStore,
    mergeAchievementProfiles,
} from '../src/achievements/store.mjs';
import { AchievementWatcher } from '../src/achievements/watcher.mjs';
import {
    SAVE_FORMAT,
    SAVE_GAME,
    memoryStorage,
    mergeSaves,
    parseSave,
    readSave,
    writeSave,
} from '../src/state/save.mjs';
import { BOSS, BOSS_AT, S, SCENE_FLOATS } from '../src/runtime/scene-layout.mjs';
import { STAR_CLEAR, STAR_LIVES, STAR_PAR } from '../src/state/campaign-data.mjs';
import { createRuntime } from '../src/runtime/runtime.mjs';
import { ReplayPlayer } from '../src/runtime/replay/replay.mjs';

const bytes = await readFile(new URL('../dist/test.wasm', import.meta.url));

function makeScene(overrides = {}) {
    const s = new Float32Array(SCENE_FLOATS);
    s[S.STATE] = 2;
    s[S.WAVE] = 1;
    s[S.LIVES] = 3;
    s[S.MULTIPLIER] = 1;
    for (const [k, v] of Object.entries(overrides)) s[Number(k)] = v;
    return s;
}

test('C4: store persists per-profile, validates keys, and merges via earliest date + max counter', () => {
    const storage = memoryStorage();
    const store = new AchievementStore(storage);
    assert.equal(ACHIEVEMENTS.length, 26);
    assert.ok(VALID_UNLOCK_KEYS.has('act1_clear'));
    assert.equal(achievementLabel('quarryman:1'), 'Quarryman (Silver)');

    assert.equal(store.grant(0, 'iron_hull', '2026-12-10T01:00:00.000Z'), true);
    assert.equal(store.grant(0, 'iron_hull', '2026-12-11T01:00:00.000Z'), false);
    assert.equal(store.grant(0, 'nonexistent_key'), false);
    assert.deepEqual(store.addCounter(0, 'rocksDestroyed', 600, '2026-12-10T02:00:00.000Z'), [
        tierKey('quarryman', 0),
    ]);
    assert.equal(store.earnedCount(0), 2);
    assert.equal(store.earnedCount(1), 0);

    // Reload from storage preserves data
    const reloaded = new AchievementStore(storage);
    assert.equal(reloaded.profile(0).earned.iron_hull, '2026-12-10T01:00:00.000Z');
    assert.equal(reloaded.profile(0).counters.rocksDestroyed, 600);

    // Merge keeps earliest date and Math.max of counters (never double-counts)
    const merged = mergeAchievementProfiles(
        { earned: { iron_hull: '2026-12-10T05:00:00.000Z' }, counters: { rocksDestroyed: 600 } },
        {
            earned: {
                iron_hull: '2026-12-09T01:00:00.000Z',
                untouched: '2026-12-10T03:00:00.000Z',
            },
            counters: { rocksDestroyed: 400, bossKills: 12 },
        },
    );
    assert.equal(merged.earned.iron_hull, '2026-12-09T01:00:00.000Z');
    assert.equal(merged.earned.untouched, '2026-12-10T03:00:00.000Z');
    assert.equal(merged.counters.rocksDestroyed, 600);
    assert.equal(merged.counters.bossKills, 12);

    // Full save.mjs export, parse, merge, and legacy save without achievements
    const saveA = readSave(storage);
    assert.equal(saveA.achievements[0].counters.rocksDestroyed, 600);
    const legacy = parseSave(
        JSON.stringify({ format: SAVE_FORMAT, game: SAVE_GAME, scores: { hd: [], oled: [] } }),
    );
    assert.deepEqual(legacy.achievements[0], { earned: {}, counters: {} });

    const combined = mergeSaves(saveA, legacy);
    const outStorage = memoryStorage();
    assert.equal(writeSave(outStorage, combined), true);
    assert.ok(outStorage.getItem(ACHIEVEMENTS_KEY));
    assert.equal(new AchievementStore(outStorage).profile(0).counters.rocksDestroyed, 600);
});

test('C4: watcher covers gameplay, S9 bay, co-op, campaign, hidden rules, and skips Practice/Demo', () => {
    const store = new AchievementStore(memoryStorage());
    const watcher = new AchievementWatcher(store);

    // Practice and Demo never earn gameplay achievements
    assert.deepEqual(
        watcher.observeTick({
            profile: 0,
            scene: makeScene({ [S.PRACTICE]: 1, [S.SCORE]: 500_000, [S.RUN_DESTROYED]: 1000 }),
        }),
        [],
    );
    assert.deepEqual(
        watcher.observeTick({
            profile: 0,
            scene: makeScene({ [S.STATE]: 4, [S.SCORE]: 500_000 }),
        }),
        [],
    );

    // Live tick: score, prestige start, full circuit, fully loaded, max chain 10s, close shave, S9 bay
    watcher.observeTick({
        profile: 0,
        scene: makeScene({
            [S.GAME_MS]: 1000,
            [S.WAVE]: 31,
            [S.LIVES]: 1,
            [S.PRESTIGE]: 1,
            [S.START_PRESTIGE]: 1,
            [S.MULTIPLIER]: 6,
            [S.CHAIN_MS]: 2000,
            [S.SCORE]: 150_000,
            [S.MULTISHOT_MS]: 3000,
            [S.BOSS_ACTIVE]: 1,
        }),
        stats: { doubleFireMs: 3000 },
        bay: {
            ranks: [4, 3, 2, 1, 0, 0, 0, 0],
            extraLivesBought: 0,
            wingmen: 0,
            anchor: 0,
            shieldReserve: 0,
            piercing: 0,
        },
    });
    const tick2 = watcher.observeTick({
        profile: 0,
        scene: makeScene({
            [S.GAME_MS]: 11_500,
            [S.WAVE]: 32,
            [S.LIVES]: 1,
            [S.PRESTIGE]: 1,
            [S.MULTIPLIER]: 6,
            [S.CHAIN_MS]: 2000,
            [S.BOSS_ACTIVE]: 0,
            [BOSS_AT + BOSS.HITS_TAKEN]: 0,
            [BOSS_AT + BOSS.TIER]: 2,
        }),
        players: [{ alive: true }, { alive: true }],
    });
    const earned = store.profile(0).earned;
    assert.ok(earned['high_roller:0']);
    assert.ok(earned['prestige:0']);
    assert.ok(earned.prestige_start);
    assert.ok(earned.full_circuit);
    assert.ok(earned.fully_loaded);
    assert.ok(earned.max_chain);
    assert.ok(earned.close_shave);
    assert.ok(earned.maxed_out);
    assert.ok(earned.loaded_build);
    assert.ok(earned.untouched);
    assert.ok(earned['tiered_up:1']);
    assert.ok(earned.synchronized);
    assert.ok(tick2.includes('untouched'));

    // Hidden first_rock on fresh run
    watcher.resetRun();
    watcher.observeTick({ profile: 0, scene: makeScene({ [S.GAME_MS]: 1000, [S.LIVES]: 3 }) });
    watcher.observeTick({ profile: 0, scene: makeScene({ [S.GAME_MS]: 2500, [S.LIVES]: 2 }) });
    assert.ok(store.profile(0).earned.first_rock);

    // Result: sharpshooter, wingmates, iron_hull, speedrunner, campaign stars
    const fakeLevels = {};
    for (let i = 1; i <= 12; i++)
        fakeLevels[i] = { cleared: true, stars: STAR_CLEAR | STAR_LIVES | STAR_PAR };
    watcher.observeResult({
        profile: 0,
        result: {
            score: 1_200_000,
            shots: 250,
            hits: 230,
            players: [{}, {}],
            levelRun: {
                cleared: true,
                livesLost: 0,
                pilots: [{ profile: 0, stars: STAR_CLEAR | STAR_PAR }],
            },
        },
        campaign: { profile: () => ({ levels: fakeLevels }) },
    });
    assert.ok(store.profile(0).earned.sharpshooter);
    assert.ok(store.profile(0).earned.wingmates);
    assert.ok(store.profile(0).earned.iron_hull);
    assert.ok(store.profile(0).earned.speedrunner);
    assert.ok(store.profile(0).earned.act1_clear);
    assert.ok(store.profile(0).earned.act2_clear);
    assert.ok(store.profile(0).earned['star_pilot:2']);
});

test('C4: replay earns the exact same achievement set as the live run', async () => {
    const liveStore = new AchievementStore(memoryStorage());
    const liveWatcher = new AchievementWatcher(liveStore);
    const runtime = await createRuntime(bytes, {});
    runtime.start(false, { seed: '00000000000000000000000000000c04' });
    for (let i = 0; i < 80; i++) {
        runtime.step({ fire: i % 3 === 0, firePressed: i % 3 === 0 });
        liveWatcher.observeTick({ profile: 0, scene: runtime.scene() });
    }
    const tape = runtime.replays.finish();

    const replayStore = new AchievementStore(memoryStorage());
    const replayWatcher = new AchievementWatcher(replayStore);
    const player = await ReplayPlayer.open(bytes, tape);
    while (player.step()) {
        replayWatcher.observeTick({ profile: 0, scene: player.scene() });
    }
    assert.deepEqual(
        Object.keys(replayStore.profile(0).earned).sort(),
        Object.keys(liveStore.profile(0).earned).sort(),
    );
    assert.deepEqual(replayStore.profile(0).counters, liveStore.profile(0).counters);
});
