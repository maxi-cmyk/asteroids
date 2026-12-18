import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { INPUT_BYTES, decodeInput, encodeInput, parseControl } from '../src/net/protocol.mjs';
import { encodeQrMatrix, qrSvg } from '../src/net/qr.mjs';
import { decodeSnapshot, encodeSnapshot } from '../src/net/snapshot.mjs';
import { CoopLeaderboard, LAN_SCORE_KEYS } from '../src/state/coop-records.mjs';
import { PersonalBests } from '../src/state/records.mjs';
import { BOSS_AT, BOSS, S, SCENE_FLOATS } from '../src/runtime/scene-layout.mjs';
import { WasmHost } from '../src/runtime/wasm-host.mjs';
import { LOADOUT_VERSION } from '../src/ship/catalogue.mjs';

const gameBytes = await readFile(new URL('../dist/game.wasm', import.meta.url));
const testBytes = await readFile(new URL('../dist/test.wasm', import.meta.url));

function makeRng(seed = 2026) {
    let s = seed >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0);
}

function readScene(host, owner) {
    return new Float32Array(
        new Float32Array(host.memory.buffer, host.api.web_coop_player(owner), SCENE_FLOATS),
    );
}

function readUpg(host, owner) {
    return new Float32Array(
        new Float32Array(host.memory.buffer, host.api.web_upgrade_state(owner), 24),
    );
}

function assertScenesClose(actual, expected) {
    assert.equal(actual.length, SCENE_FLOATS);
    assert.equal(actual[S.COOP_VERSION], expected[S.COOP_VERSION]);
    assert.equal(actual[S.COOP_ID], expected[S.COOP_ID]);
    assert.equal(actual[S.SHIP_X], expected[S.SHIP_X]);
    assert.equal(actual[S.SHIP_Y], expected[S.SHIP_Y]);
    assert.equal(actual[S.SCORE], expected[S.SCORE]);
    assert.equal(actual[S.COOP_TEAM_SCORE], expected[S.COOP_TEAM_SCORE]);
    assert.equal(actual[S.BOSS_ACTIVE], expected[S.BOSS_ACTIVE]);
    assert.equal(actual[S.LEVEL_INDEX], expected[S.LEVEL_INDEX]);
    assert.equal(actual[BOSS_AT + BOSS.KIND], expected[BOSS_AT + BOSS.KIND]);
}

test('S3.3: binary snapshot codec round-trips co-op scenes, boss stress, toneHz, and S9 upgrades', async () => {
    let toneHz = 0;
    const host = await WasmHost.load(testBytes, {
        storage: null,
        random: makeRng(99),
        tone: (hz) => {
            toneHz = hz;
        },
    });
    host.api.web_init();
    host.api.web_coop_start(1);
    host.api.web_loadout(0, 2, 1, 3, LOADOUT_VERSION);
    host.api.web_loadout(1, 4, 2, 1, LOADOUT_VERSION);
    for (let t = 0; t < 120; t++) {
        host.api.web_coop_input(0, 0.6, -0.4, 1, 1, 0, t === 90 ? 1 : 0, 0, 0);
        host.api.web_coop_input(1, -0.5, 0.3, 1, 0, 1, 0, 0, 1);
        host.api.web_step(2048, 2048, 0, 0, 0);
    }
    host.api.web_test_boss(60, 2, 3000);
    host.api.web_test_boss_stress();
    host.api.web_step(2048, 2048, 0, 0, 0);
    host.api.web_test_upgrade(0, 3, 0, 0, 0);

    const s0 = readScene(host, 0);
    const s1 = readScene(host, 1);
    const u0 = readUpg(host, 0);
    const u1 = readUpg(host, 1);

    const packet = encodeSnapshot(s0, s1, {
        tick: 121,
        toneHz: toneHz || 440,
        upgradeStates: [u0, u1],
    });
    assert.ok(packet.byteLength < 6000, `expected compact packet, got ${packet.byteLength} bytes`);

    const decoded = decodeSnapshot(packet);
    assert.equal(decoded.tick, 121);
    assert.equal(decoded.toneHz, Math.round(toneHz || 440));
    assertScenesClose(decoded.scenes[0], s0);
    assertScenesClose(decoded.scenes[1], s1);
    assert.equal(decoded.upgradeStates[0].points, u0[0] | 0);
    assert.equal(decoded.upgradeStates[0].pending, u0[1] > 0.5);

    // Production game.wasm Level 12 check too
    const prod = await WasmHost.load(gameBytes, {
        storage: null,
        random: makeRng(7),
        tone: () => {},
    });
    prod.api.web_init();
    prod.api.web_start_level(12, 2, 0);
    for (let t = 0; t < 20; t++) prod.api.web_step(2048, 2048, 0, 0, 0);
    const pPacket = encodeSnapshot(readScene(prod, 0), readScene(prod, 1), { tick: 20, toneHz: 0 });
    const pDecoded = decodeSnapshot(pPacket);
    assert.equal(pDecoded.scenes[0][S.LEVEL_INDEX], 12);
    assert.equal(pDecoded.scenes[1][S.COOP_ID], 1);
});

test('S3.3 / S3.4: binary fuzzing and strict input/control validation', () => {
    const valid = encodeInput({
        seq: 42,
        tick: 100,
        stickX: 0.7,
        stickY: -0.7,
        aimX: 1,
        aimY: 0,
        firePressed: true,
        shield: true,
    });
    assert.equal(valid.byteLength, INPUT_BYTES);
    const decoded = decodeInput(valid);
    assert.equal(decoded.seq, 42);
    assert.equal(decoded.tick, 100);
    assert.equal(decoded.firePressed, true);
    assert.equal(decoded.shield, true);

    // Craft an illegal (1, 1) norm > 1.02 directly in wire bytes
    const illegalNorm = new Uint8Array(valid);
    const dv = new DataView(illegalNorm.buffer);
    dv.setInt16(12, 32767, true);
    dv.setInt16(14, 32767, true);
    assert.throws(() => decodeInput(illegalNorm), /unit disc/i);

    assert.throws(() => decodeInput(new Uint8Array(5)), RangeError);
    assert.throws(() => decodeSnapshot(new Uint8Array(5)), RangeError);
    for (let i = 0; i < 40; i++) {
        const trash = new Uint8Array(24);
        for (let j = 0; j < trash.length; j++) trash[j] = (i * 73 + j * 19) & 0xff;
        assert.throws(() => decodeSnapshot(trash));
    }

    assert.throws(() => parseControl('not json'));
    assert.throws(() => parseControl(JSON.stringify({ type: 'hack' })));
    assert.throws(() => parseControl(JSON.stringify({ type: 'upgrade_buy', slot: 9 })));
    assert.throws(() => parseControl(JSON.stringify({ type: 'lobby_update', level: 99 })));
    const goodJoin = parseControl(
        JSON.stringify({ type: 'join_room', code: '4821', initials: 'max'.toUpperCase() }),
    );
    assert.equal(goodJoin.code, '4821');
    assert.equal(goodJoin.initials, 'MAX');
});

test('S4.3 & S4.7: QR SVG generation and LAN records isolation', () => {
    const matrix = encodeQrMatrix('http://192.168.1.42:4173/?join=4821');
    assert.ok(matrix.size >= 21 && matrix.modules.length === matrix.size * matrix.size);
    const svg = qrSvg('http://192.168.1.42:4173/?join=4821');
    assert.match(svg, /^<svg /);
    assert.match(svg, /<path d="M/);

    const store = new Map();
    const storage = {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
    };
    const bests = new PersonalBests(storage);
    bests.record(
        0,
        { mode: 'lan', friendlyFire: false, startPrestige: 0 },
        {
            score: 9000,
            wave: 8,
            peakCps: 12,
            longestChain: 25,
            shots: 100,
            hits: 80,
        },
    );
    assert.equal(bests.get(0, { mode: 'lan', friendlyFire: false })?.score, 9000);
    assert.equal(bests.get(0, { mode: 'co-op', friendlyFire: false }), null);
    assert.equal(bests.get(0, { mode: 'solo', friendlyFire: false }), null);

    const lanBoard = new CoopLeaderboard(storage, false, LAN_SCORE_KEYS);
    assert.equal(lanBoard.save('lan:1:2', 'ACE', 12000), true);
    const localBoard = new CoopLeaderboard(storage, false);
    assert.equal(localBoard.entries.length, 0);
});
