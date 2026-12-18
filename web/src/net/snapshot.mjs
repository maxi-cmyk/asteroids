import { BLOCKS, BOSS, BOSS_AT, S, SCENE_FLOATS, recordAt } from '../runtime/scene-layout.mjs';

export const SNAPSHOT_MSG_TYPE = 0x02;
export const SNAPSHOT_VERSION = 1;
export const MAX_SNAPSHOT_BYTES = 32768;

const FLAG_BOSS = 1 << 0;
const FLAG_UPGRADES = 1 << 1;

// Per-player scalar indices within SCENE_FLOATS. Everything else in `S` is treated as shared world state.
export const PLAYER_SCALAR_INDICES = Object.freeze([
    S.SHIP_X,
    S.SHIP_Y,
    S.SHIP_ALIVE,
    S.LIVES,
    S.INVINCIBLE_MS,
    S.LAST_SHOT_MS,
    S.MULTISHOT_MS,
    S.SHIELD,
    S.SCORE,
    S.MULTIPLIER,
    S.CHAIN_MS,
    S.COLLECT_CUE_MS,
    S.COLLECT_X,
    S.COLLECT_Y,
    S.FINAL_SCORE,
    S.AIM_X,
    S.AIM_Y,
    S.CHARGING,
    S.CHARGE_MS,
    S.LASER_COOLDOWN_MS,
    S.BEAM_MS,
    S.BEAM_X,
    S.BEAM_Y,
    S.BEAM_DX,
    S.BEAM_DY,
    S.SHIELD_STORED,
    S.PRECISION,
    S.RUN_DESTROYED,
    S.RUN_BEST_MULTIPLIER,
    S.RUN_PRIOR_BEST,
    S.COLLECT_KIND,
    S.BONUS_MS,
    S.BONUS_POINTS,
    S.BONUS_KIND,
    S.BONUS_X,
    S.BONUS_Y,
    S.BONUS_SEQ,
    S.COOP_ID,
    S.COOP_RESPAWN_AT,
    S.COOP_PARTICIPATION,
    S.LOADOUT_VX,
    S.LOADOUT_VY,
    S.SHIP_TYPE,
    S.PRIMARY_TYPE,
    S.SECONDARY_TYPE,
    S.PRIMARY_COOLDOWN,
    S.SECONDARY_COOLDOWN,
    S.SECONDARY_WINDUP,
    S.UPG_WINGMEN,
    S.UPG_OVERCLOCK,
    S.UPG_ANCHOR,
    S.UPG_WINGMEN_EARNED,
    S.UPG_WINGMEN_LOST,
    S.UPG_OVERCLOCK_EARNED,
    S.UPG_OVERCLOCK_LOST,
    S.UPG_ANCHOR_EARNED,
    S.UPG_EVENT_SEQ,
    S.UPG_EVENT_KIND,
    S.UPG_EVENT_X,
    S.UPG_EVENT_Y,
    S.UPG_CARD_MS,
    S.UPG_CARD_KIND,
]);

const PLAYER_SCALAR_SET = new Set(PLAYER_SCALAR_INDICES);

export const SHARED_SCALAR_INDICES = Object.freeze(
    [...new Set(Object.values(S))]
        .filter((idx) => !PLAYER_SCALAR_SET.has(idx))
        .sort((a, b) => a - b),
);

const COOP_STATS_LIVE_COUNT = 11;
const UPGRADE_ARRAY_LEN = 24;

export function decodeUpgradeArray(raw) {
    if (!raw || raw.length < UPGRADE_ARRAY_LEN) return null;
    const ranks = [];
    for (let i = 0; i < 8; i++) ranks.push(raw[11 + i] | 0);
    return {
        points: raw[0] | 0,
        pending: raw[1] > 0.5,
        lastEarned: raw[2] | 0,
        lastFlawless: raw[3] > 0.5,
        lastWave: raw[4] | 0,
        draft: [raw[5] | 0, raw[6] | 0, raw[7] | 0],
        bought: [raw[8] > 0.5, raw[9] > 0.5, raw[10] > 0.5],
        ranks,
        extraLivesBought: raw[19] | 0,
        wingmen: raw[20] | 0,
        anchor: raw[21] | 0,
        shieldReserve: raw[22] | 0,
        piercing: raw[23] | 0,
    };
}

function collectSlots(scene, base, count, stride, pred = (at) => scene[at] !== 0) {
    const out = [];
    for (let i = 0; i < count; i++) {
        const at = base + i * stride;
        if (pred(at)) out.push(i);
    }
    return out;
}

class BinWriter {
    constructor(capacity = 4096) {
        this.buf = new ArrayBuffer(capacity);
        this.u8 = new Uint8Array(this.buf);
        this.view = new DataView(this.buf);
        this.pos = 0;
    }
    #grow(need) {
        if (this.pos + need <= this.u8.length) return;
        let nextLen = this.u8.length;
        while (nextLen < this.pos + need) nextLen *= 2;
        const nextBuf = new ArrayBuffer(nextLen);
        new Uint8Array(nextBuf).set(this.u8);
        this.buf = nextBuf;
        this.u8 = new Uint8Array(this.buf);
        this.view = new DataView(this.buf);
    }
    u8Write(v) {
        this.#grow(1);
        this.u8[this.pos++] = v & 0xff;
    }
    u16(v) {
        this.#grow(2);
        this.view.setUint16(this.pos, v >>> 0, true);
        this.pos += 2;
    }
    i16(v) {
        this.#grow(2);
        const clamped = Math.max(-32768, Math.min(32767, Math.round(v)));
        this.view.setInt16(this.pos, clamped, true);
        this.pos += 2;
    }
    u32(v) {
        this.#grow(4);
        this.view.setUint32(this.pos, v >>> 0, true);
        this.pos += 4;
    }
    f32(v) {
        this.#grow(4);
        this.view.setFloat32(this.pos, v, true);
        this.pos += 4;
    }
    f32Range(src, start, count) {
        this.#grow(count * 4);
        for (let i = 0; i < count; i++) {
            this.view.setFloat32(this.pos, src[start + i], true);
            this.pos += 4;
        }
    }
    finish() {
        return new Uint8Array(this.buf, 0, this.pos);
    }
}

class BinReader {
    constructor(input) {
        const bytes =
            input instanceof Uint8Array
                ? input
                : input instanceof ArrayBuffer
                  ? new Uint8Array(input)
                  : null;
        if (!bytes) throw new TypeError('Snapshot must be Uint8Array or ArrayBuffer');
        if (bytes.byteLength < 12 || bytes.byteLength > MAX_SNAPSHOT_BYTES) {
            throw new RangeError(`Invalid snapshot size: ${bytes.byteLength}`);
        }
        this.u8 = bytes;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        this.pos = 0;
    }
    #need(n) {
        if (this.pos + n > this.u8.byteLength) {
            throw new RangeError('Truncated snapshot');
        }
    }
    readU8() {
        this.#need(1);
        return this.u8[this.pos++];
    }
    readU16() {
        this.#need(2);
        const v = this.view.getUint16(this.pos, true);
        this.pos += 2;
        return v;
    }
    readI16() {
        this.#need(2);
        const v = this.view.getInt16(this.pos, true);
        this.pos += 2;
        return v;
    }
    readU32() {
        this.#need(4);
        const v = this.view.getUint32(this.pos, true);
        this.pos += 4;
        return v;
    }
    readF32() {
        this.#need(4);
        const v = this.view.getFloat32(this.pos, true);
        this.pos += 4;
        return v;
    }
    readF32Into(dst, start, count) {
        this.#need(count * 4);
        for (let i = 0; i < count; i++) {
            dst[start + i] = this.view.getFloat32(this.pos, true);
            this.pos += 4;
        }
    }
}

function writeActiveBlock(w, scene, base, count, stride, pred) {
    const slots = collectSlots(scene, base, count, stride, pred);
    w.u8Write(slots.length);
    for (const slot of slots) {
        w.u8Write(slot);
        w.f32Range(scene, base + slot * stride, stride);
    }
}

function readActiveBlock(r, scene, base, count, stride) {
    const n = r.readU8();
    if (n > count) throw new RangeError(`Pool count ${n} exceeds max ${count}`);
    for (let i = 0; i < n; i++) {
        const slot = r.readU8();
        if (slot >= count) throw new RangeError(`Pool slot ${slot} out of bounds ${count}`);
        r.readF32Into(scene, base + slot * stride, stride);
    }
}

export function encodeSnapshot(
    scene0,
    scene1,
    { tick = 0, toneHz = 0, upgradeStates = null } = {},
) {
    if (!scene0 || scene0.length !== SCENE_FLOATS || !scene1 || scene1.length !== SCENE_FLOATS) {
        throw new RangeError('encodeSnapshot expects two SCENE_FLOATS buffers');
    }
    const bossOn = scene0[S.BOSS_ACTIVE] > 0.5;
    const hasUpg =
        Array.isArray(upgradeStates) &&
        upgradeStates.length === 2 &&
        upgradeStates.every((u) => u && u.length >= UPGRADE_ARRAY_LEN);
    const flags = (bossOn ? FLAG_BOSS : 0) | (hasUpg ? FLAG_UPGRADES : 0);

    const w = new BinWriter(4096);
    w.u8Write(SNAPSHOT_MSG_TYPE);
    w.u8Write(SNAPSHOT_VERSION);
    w.u8Write(flags);
    w.u8Write(0);
    w.u32(tick);
    w.u16(Math.max(0, Math.min(65535, Math.round(toneHz || 0))));
    w.u16(0);

    for (const idx of SHARED_SCALAR_INDICES) w.f32(scene0[idx]);

    // Active rocks paired with their ROCK_EXTRA metadata.
    const rockSlots = collectSlots(
        scene0,
        BLOCKS.ROCKS.at,
        BLOCKS.ROCKS.count,
        BLOCKS.ROCKS.stride,
    );
    w.u8Write(rockSlots.length);
    for (const slot of rockSlots) {
        w.u8Write(slot);
        w.f32Range(scene0, recordAt(BLOCKS.ROCKS, slot), BLOCKS.ROCKS.stride);
        w.f32Range(scene0, recordAt(BLOCKS.ROCK_EXTRA, slot), BLOCKS.ROCK_EXTRA.stride);
    }

    for (const b of [BLOCKS.ROCK_WARNS, BLOCKS.UPGRADE_DROPS, BLOCKS.PARTICLES, BLOCKS.BULLETS]) {
        writeActiveBlock(w, scene0, b.at, b.count, b.stride);
    }

    if (bossOn) {
        w.f32Range(scene0, BOSS_AT, 32);
        writeActiveBlock(w, scene0, BOSS_AT + BOSS.PARTS.at, BOSS.PARTS.count, BOSS.PARTS.stride);
        writeActiveBlock(w, scene0, BOSS_AT + BOSS.SHOTS.at, BOSS.SHOTS.count, BOSS.SHOTS.stride);
        writeActiveBlock(
            w,
            scene0,
            BOSS_AT + BOSS.HAZARDS.at,
            BOSS.HAZARDS.count,
            BOSS.HAZARDS.stride,
        );
        writeActiveBlock(
            w,
            scene0,
            BOSS_AT + BOSS.BODY.at,
            BOSS.BODY.count,
            BOSS.BODY.stride,
            (at) => scene0[at + 2] > 0,
        );
        writeActiveBlock(
            w,
            scene0,
            BOSS_AT + BOSS.BLOCKS.at,
            BOSS.BLOCKS.count,
            BOSS.BLOCKS.stride,
            (at) => scene0[at + 3] >= 0,
        );
    }

    for (const s of [scene0, scene1]) {
        for (const idx of PLAYER_SCALAR_INDICES) w.f32(s[idx]);
        w.f32Range(s, BLOCKS.COOP_STATS.at, COOP_STATS_LIVE_COUNT);
        writeActiveBlock(w, s, BLOCKS.WINGMEN.at, BLOCKS.WINGMEN.count, BLOCKS.WINGMEN.stride);
        writeActiveBlock(
            w,
            s,
            BLOCKS.LOADOUT_SHOTS.at,
            BLOCKS.LOADOUT_SHOTS.count,
            BLOCKS.LOADOUT_SHOTS.stride,
        );
    }

    if (hasUpg) {
        for (const arr of upgradeStates) {
            for (let i = 0; i < UPGRADE_ARRAY_LEN; i++) w.i16(arr[i]);
        }
    }

    return w.finish();
}

export function decodeSnapshot(input) {
    const r = new BinReader(input);
    const msgType = r.readU8();
    const version = r.readU8();
    const flags = r.readU8();
    r.readU8();
    if (msgType !== SNAPSHOT_MSG_TYPE || version !== SNAPSHOT_VERSION) {
        throw new RangeError(`Unsupported snapshot type/version: ${msgType}/${version}`);
    }
    const tick = r.readU32();
    const toneHz = r.readU16();
    r.readU16();

    const baseShared = new Float32Array(SCENE_FLOATS);
    // Boss block unused-slot default for age_ms (-1 = empty) so renderers never treat zeroes as blocks.
    for (let i = 0; i < BOSS.BLOCKS.count; i++) {
        baseShared[BOSS_AT + BOSS.BLOCKS.at + i * BOSS.BLOCKS.stride + 3] = -1;
    }

    for (const idx of SHARED_SCALAR_INDICES) baseShared[idx] = r.readF32();

    const rockCount = r.readU8();
    if (rockCount > BLOCKS.ROCKS.count) throw new RangeError(`Too many rocks: ${rockCount}`);
    for (let i = 0; i < rockCount; i++) {
        const slot = r.readU8();
        if (slot >= BLOCKS.ROCKS.count) throw new RangeError(`Invalid rock slot: ${slot}`);
        r.readF32Into(baseShared, recordAt(BLOCKS.ROCKS, slot), BLOCKS.ROCKS.stride);
        r.readF32Into(baseShared, recordAt(BLOCKS.ROCK_EXTRA, slot), BLOCKS.ROCK_EXTRA.stride);
    }

    for (const b of [BLOCKS.ROCK_WARNS, BLOCKS.UPGRADE_DROPS, BLOCKS.PARTICLES, BLOCKS.BULLETS]) {
        readActiveBlock(r, baseShared, b.at, b.count, b.stride);
    }

    if (flags & FLAG_BOSS) {
        r.readF32Into(baseShared, BOSS_AT, 32);
        readActiveBlock(
            r,
            baseShared,
            BOSS_AT + BOSS.PARTS.at,
            BOSS.PARTS.count,
            BOSS.PARTS.stride,
        );
        readActiveBlock(
            r,
            baseShared,
            BOSS_AT + BOSS.SHOTS.at,
            BOSS.SHOTS.count,
            BOSS.SHOTS.stride,
        );
        readActiveBlock(
            r,
            baseShared,
            BOSS_AT + BOSS.HAZARDS.at,
            BOSS.HAZARDS.count,
            BOSS.HAZARDS.stride,
        );
        readActiveBlock(r, baseShared, BOSS_AT + BOSS.BODY.at, BOSS.BODY.count, BOSS.BODY.stride);
        readActiveBlock(
            r,
            baseShared,
            BOSS_AT + BOSS.BLOCKS.at,
            BOSS.BLOCKS.count,
            BOSS.BLOCKS.stride,
        );
    }

    const scenes = [new Float32Array(baseShared), new Float32Array(baseShared)];
    for (let seat = 0; seat < 2; seat++) {
        const s = scenes[seat];
        for (const idx of PLAYER_SCALAR_INDICES) s[idx] = r.readF32();
        r.readF32Into(s, BLOCKS.COOP_STATS.at, COOP_STATS_LIVE_COUNT);
        readActiveBlock(r, s, BLOCKS.WINGMEN.at, BLOCKS.WINGMEN.count, BLOCKS.WINGMEN.stride);
        readActiveBlock(
            r,
            s,
            BLOCKS.LOADOUT_SHOTS.at,
            BLOCKS.LOADOUT_SHOTS.count,
            BLOCKS.LOADOUT_SHOTS.stride,
        );
        s[S.COOP_VERSION] = 1;
        s[S.COOP_ID] = seat;
    }

    let upgradeStates = [null, null];
    if (flags & FLAG_UPGRADES) {
        const raw0 = new Float32Array(UPGRADE_ARRAY_LEN);
        const raw1 = new Float32Array(UPGRADE_ARRAY_LEN);
        for (let i = 0; i < UPGRADE_ARRAY_LEN; i++) raw0[i] = r.readI16();
        for (let i = 0; i < UPGRADE_ARRAY_LEN; i++) raw1[i] = r.readI16();
        upgradeStates = [decodeUpgradeArray(raw0), decodeUpgradeArray(raw1)];
    }

    return { tick, toneHz, scenes, upgradeStates };
}
