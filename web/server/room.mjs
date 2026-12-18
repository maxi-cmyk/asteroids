import { randomBytes, randomInt } from 'node:crypto';
import { MSG_INPUT, PROTOCOL_VERSION, decodeInput, parseControl } from '../src/net/protocol.mjs';
import { decodeUpgradeArray, encodeSnapshot } from '../src/net/snapshot.mjs';
import { decodeCoopPlayer } from '../src/runtime/coop/coop-scene.mjs';
import { BOSS, BOSS_AT, S, SCENE_FLOATS } from '../src/runtime/scene-layout.mjs';
import { WasmHost } from '../src/runtime/wasm-host.mjs';
import { LOADOUT_VERSION } from '../src/ship/catalogue.mjs';
import { levelInfo } from '../src/state/campaign-data.mjs';

const TICK_MS = 20;
const WATCHDOG_MS = 15;
const WATCHDOG_STREAK = 8;

function makeSeededRng(seed) {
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

function readUpgradeRaw(host, owner) {
    const ptr = host.api.web_upgrade_state(owner);
    return new Float32Array(new Float32Array(host.memory.buffer, ptr, 24));
}

function emptyInput() {
    return {
        seq: 0,
        stickX: 0,
        stickY: 0,
        aimX: 0,
        aimY: 0,
        firePressed: false,
        laser: false,
        precision: false,
        shield: false,
    };
}

export class Room {
    constructor({ code, manager, wasmBytes, buildId, graceMs = 10_000 }) {
        this.code = code;
        this.manager = manager;
        this.wasmBytes = wasmBytes;
        this.buildId = buildId;
        this.graceMs = graceMs;

        this.phase = 'lobby'; // 'lobby' | 'playing' | 'paused' | 'results' | 'closed'
        this.level = 0; // 0 = Endless, 1..12 = Campaign
        this.startPrestige = 0;
        this.friendlyFire = false;
        this.pausedBy = null;
        this.waitingFor = null;
        this.graceTimer = null;
        this.emptyTimer = null;
        this.tickTimer = null;
        this.createdAt = Date.now();

        this.seats = [null, null];
        this.host = null;
        this.toneHz = 0;
        this.tickCount = 0;
        this.seed = 0;
        this.lastSnapshot = null;
        this.upgradeReady = [false, false];
        this.wasBayOpen = false;
        this.slowStreak = 0;
        this.destroyed = false;
    }

    publicState() {
        return {
            code: this.code,
            phase: this.phase,
            level: this.level,
            startPrestige: this.startPrestige,
            friendlyFire: this.friendlyFire,
            pausedBy: this.pausedBy,
            waitingFor: this.waitingFor,
            upgradeReady: [...this.upgradeReady],
            seats: this.seats.map((seat) =>
                seat
                    ? {
                          connected: seat.connected,
                          initials: seat.initials,
                          profile: seat.profile,
                          loadout: seat.loadout,
                          paint: seat.paint,
                          ready: seat.ready,
                      }
                    : null,
            ),
        };
    }

    send(seatIndex, msg) {
        const seat = this.seats[seatIndex];
        if (!seat?.connected || !seat.conn) return;
        seat.conn.sendText(JSON.stringify(msg));
    }

    broadcast(msg) {
        const text = JSON.stringify(msg);
        for (const seat of this.seats) {
            if (seat?.connected && seat.conn) seat.conn.sendText(text);
        }
    }

    broadcastBinary(bytes) {
        for (const seat of this.seats) {
            if (seat?.connected && seat.conn && !seat.conn.isBackpressured()) {
                seat.conn.sendBinary(bytes);
            }
        }
    }

    broadcastState() {
        this.broadcast({ type: 'room_state', room: this.publicState() });
    }

    assignSeat(seatIndex, conn, info) {
        clearTimeout(this.emptyTimer);
        this.emptyTimer = null;
        const token = randomBytes(16).toString('hex');
        const seat = {
            seat: seatIndex,
            conn,
            token,
            connected: true,
            initials: info.initials,
            profile: info.profile ?? 0,
            loadout: info.loadout,
            paint: info.paint,
            ready: false,
            lastSeq: 0,
            input: emptyInput(),
            inputRateStart: Date.now(),
            inputRateCount: 0,
        };
        this.seats[seatIndex] = seat;
        conn.room = this;
        conn.seatIndex = seatIndex;
        this.send(seatIndex, {
            type: 'room_joined',
            code: this.code,
            seat: seatIndex,
            token,
            room: this.publicState(),
        });
        this.broadcastState();
        return seat;
    }

    reconnectSeat(seatIndex, conn, token) {
        const seat = this.seats[seatIndex];
        if (!seat || seat.token !== token) return false;
        if (seat.conn && seat.conn !== conn) {
            seat.conn.room = null;
            seat.conn.close(4002, 'Replaced by reconnect');
        }
        seat.conn = conn;
        seat.connected = true;
        conn.room = this;
        conn.seatIndex = seatIndex;

        if (this.waitingFor === seatIndex) {
            clearTimeout(this.graceTimer);
            this.graceTimer = null;
            this.waitingFor = null;
            if (this.host && this.phase === 'paused' && this.pausedBy === null) {
                this.host.api.web_coop_pause(0);
                this.phase = 'playing';
                this.#scheduleTick();
            }
        }

        this.send(seatIndex, {
            type: 'room_joined',
            code: this.code,
            seat: seatIndex,
            token: seat.token,
            room: this.publicState(),
        });
        if (this.lastSnapshot && !conn.isBackpressured()) conn.sendBinary(this.lastSnapshot);
        this.broadcast({ type: 'player_reconnected', seat: seatIndex });
        this.broadcastState();
        return true;
    }

    handleControl(seatIndex, msg) {
        const seat = this.seats[seatIndex];
        if (!seat || this.destroyed) return;

        switch (msg.type) {
            case 'lobby_update':
                if (this.phase !== 'lobby') {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'INVALID_PHASE',
                        message: 'Lobby updates only allowed before launch.',
                    });
                    return;
                }
                if (msg.ready !== undefined) seat.ready = msg.ready;
                if (msg.initials !== undefined) seat.initials = msg.initials;
                if (msg.profile !== undefined) seat.profile = msg.profile;
                if (msg.loadout !== undefined && !seat.ready) seat.loadout = msg.loadout;
                if (msg.paint !== undefined && !seat.ready) seat.paint = msg.paint;
                if (seatIndex === 0 && !this.seats.every((s) => s?.ready)) {
                    if (msg.level !== undefined) {
                        this.level = msg.level;
                        if (this.level > 0) this.startPrestige = 0;
                    }
                    if (msg.startPrestige !== undefined && this.level === 0) {
                        this.startPrestige = msg.startPrestige;
                    }
                    if (msg.friendlyFire !== undefined) this.friendlyFire = msg.friendlyFire;
                }
                this.broadcastState();
                return;

            case 'start_run':
                if (seatIndex !== 0) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'FORBIDDEN',
                        message: 'Only the host can start the run.',
                    });
                    return;
                }
                if (
                    this.phase !== 'lobby' ||
                    !this.seats[0]?.connected ||
                    !this.seats[1]?.connected ||
                    !this.seats[0]?.ready ||
                    !this.seats[1]?.ready
                ) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'NOT_READY',
                        message: 'Both pilots must connect and ready up first.',
                    });
                    return;
                }
                this.#startRun().catch((err) => {
                    this.closeRoom(`Server failed to start match: ${err.message}`);
                });
                return;

            case 'pause':
                if (this.phase === 'playing') {
                    this.host?.api.web_coop_pause(1);
                    this.phase = 'paused';
                    this.pausedBy = seatIndex;
                    this.#stopTicks();
                    this.#emitSnapshot();
                    this.broadcastState();
                }
                return;

            case 'resume':
                if (this.phase !== 'paused') return;
                if (this.waitingFor !== null) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'WAITING_PLAYER',
                        message: 'Cannot resume while waiting for teammate to reconnect.',
                    });
                    return;
                }
                if (seatIndex !== 0 && seatIndex !== this.pausedBy) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'FORBIDDEN',
                        message: 'Only the pausing player or host can resume.',
                    });
                    return;
                }
                this.host?.api.web_coop_pause(0);
                this.pausedBy = null;
                this.phase = 'playing';
                this.broadcastState();
                this.#emitSnapshot();
                this.#scheduleTick();
                return;

            case 'upgrade_buy':
                if (!this.host || this.phase !== 'playing' || this.level > 0) return;
                if (this.upgradeReady[seatIndex]) return;
                if (this.host.api.web_upgrade_buy(seatIndex, msg.slot)) {
                    this.#emitSnapshot();
                    this.broadcastState();
                }
                return;

            case 'upgrade_reroll':
                if (!this.host || this.phase !== 'playing' || this.level > 0) return;
                if (this.upgradeReady[seatIndex]) return;
                if (this.host.api.web_upgrade_reroll(seatIndex)) {
                    this.#emitSnapshot();
                    this.broadcastState();
                }
                return;

            case 'upgrade_ready': {
                if (!this.host || this.phase !== 'playing' || this.level > 0) return;
                this.upgradeReady[seatIndex] = true;
                const u0 = decodeUpgradeArray(readUpgradeRaw(this.host, 0));
                const u1 = decodeUpgradeArray(readUpgradeRaw(this.host, 1));
                const need0 = !!(u0?.pending && u0.points > 0);
                const need1 = !!(u1?.pending && u1.points > 0);
                if ((!need0 || this.upgradeReady[0]) && (!need1 || this.upgradeReady[1])) {
                    this.host.api.web_upgrade_close();
                    this.upgradeReady = [false, false];
                }
                this.#emitSnapshot();
                this.broadcastState();
                return;
            }

            case 'return_lobby':
                if (seatIndex !== 0) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'FORBIDDEN',
                        message: 'Only the host can return the room to lobby.',
                    });
                    return;
                }
                this.#resetToLobby();
                return;

            case 'kick':
                if (seatIndex !== 0) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'FORBIDDEN',
                        message: 'Only the host can kick players.',
                    });
                    return;
                }
                if (this.seats[1]) {
                    const guest = this.seats[1];
                    this.seats[1] = null;
                    if (guest.conn) {
                        guest.conn.room = null;
                        guest.conn.sendText(
                            JSON.stringify({ type: 'room_closed', reason: 'Removed by host.' }),
                        );
                        guest.conn.close(4003, 'Kicked by host');
                    }
                    if (this.phase !== 'lobby') this.#resetToLobby();
                    else this.broadcastState();
                }
                return;

            case 'close_room':
                if (seatIndex !== 0) {
                    this.send(seatIndex, {
                        type: 'error',
                        code: 'FORBIDDEN',
                        message: 'Only the host can close the room.',
                    });
                    return;
                }
                this.closeRoom('Host closed the room.');
                return;
        }
    }

    handleInput(seatIndex, bytes) {
        const seat = this.seats[seatIndex];
        if (!seat || this.phase !== 'playing' || this.waitingFor !== null) return;
        const now = Date.now();
        if (now - seat.inputRateStart >= 1000) {
            seat.inputRateStart = now;
            seat.inputRateCount = 0;
        }
        if (++seat.inputRateCount > 65) return;

        let parsed;
        try {
            parsed = decodeInput(bytes);
        } catch {
            return;
        }
        if (parsed.seq <= seat.lastSeq) return;
        seat.lastSeq = parsed.seq;
        seat.input = parsed;
    }

    handleDisconnect(seatIndex) {
        const seat = this.seats[seatIndex];
        if (!seat || this.destroyed) return;
        seat.connected = false;
        seat.conn = null;

        if (this.phase === 'lobby' || this.phase === 'results') {
            if (seatIndex === 0) {
                this.closeRoom('Host disconnected.');
                return;
            }
            this.seats[seatIndex] = null;
            this.broadcastState();
            this.#armEmptyCheck();
            return;
        }

        // Mid-run disconnect: pause simulation and open 10 s reconnect grace timer.
        if (this.phase === 'playing') {
            this.host?.api.web_coop_pause(1);
            this.phase = 'paused';
            this.pausedBy = null;
            this.#stopTicks();
            this.#emitSnapshot();
        }
        if (this.waitingFor === null) {
            this.waitingFor = seatIndex;
            this.broadcast({
                type: 'player_disconnected',
                seat: seatIndex,
                graceMs: this.graceMs,
            });
            this.broadcastState();
            clearTimeout(this.graceTimer);
            this.graceTimer = setTimeout(() => {
                if (!this.destroyed && this.waitingFor !== null) {
                    this.closeRoom(`Player ${seatIndex + 1} did not reconnect in time.`);
                }
            }, this.graceMs);
        } else {
            // Both players gone simultaneously -> close cleanly once empty timeout fires
            this.closeRoom('Both players disconnected.');
        }
    }

    #armEmptyCheck() {
        if (this.seats.some((s) => s?.connected)) return;
        clearTimeout(this.emptyTimer);
        this.emptyTimer = setTimeout(() => {
            if (!this.destroyed && !this.seats.some((s) => s?.connected)) {
                this.closeRoom('Room empty.');
            }
        }, 60_000);
    }

    #resetToLobby() {
        this.#stopTicks();
        clearTimeout(this.graceTimer);
        this.graceTimer = null;
        this.waitingFor = null;
        this.pausedBy = null;
        this.host = null;
        this.lastSnapshot = null;
        this.upgradeReady = [false, false];
        this.phase = 'lobby';
        for (const seat of this.seats) {
            if (seat) {
                seat.ready = false;
                seat.lastSeq = 0;
                seat.input = emptyInput();
            }
        }
        this.broadcastState();
    }

    async #startRun() {
        this.seed = randomInt(1, 0x7fffffff);
        this.toneHz = 0;
        this.tickCount = 0;
        this.pausedBy = null;
        this.waitingFor = null;
        this.upgradeReady = [false, false];
        this.wasBayOpen = false;
        this.slowStreak = 0;

        const host = await WasmHost.load(this.wasmBytes, {
            storage: null,
            random: makeSeededRng(this.seed),
            tone: (hz) => {
                this.toneHz = hz;
            },
        });
        host.api.web_init();
        if (this.level > 0) host.api.web_start_level(this.level, 2, +!!this.friendlyFire);
        else if (this.startPrestige > 0)
            host.api.web_coop_start_prestige(+!!this.friendlyFire, this.startPrestige);
        else host.api.web_coop_start(+!!this.friendlyFire);

        for (let i = 0; i < 2; i++) {
            const kit = this.seats[i].loadout;
            host.api.web_loadout(i, kit.ship, kit.primary, kit.secondary, LOADOUT_VERSION);
            this.seats[i].lastSeq = 0;
            this.seats[i].input = emptyInput();
        }
        this.host = host;
        this.phase = 'playing';

        this.broadcast({
            type: 'run_started',
            level: this.level,
            startPrestige: this.startPrestige,
            friendlyFire: this.friendlyFire,
            loadouts: this.seats.map((s) => s.loadout),
            paints: this.seats.map((s) => s.paint),
            initials: this.seats.map((s) => s.initials),
        });
        this.broadcastState();
        this.#emitSnapshot();
        this.#scheduleTick();
    }

    #scheduleTick() {
        this.#stopTicks();
        let nextAt = performance.now() + TICK_MS;
        const loop = () => {
            if (this.destroyed || this.phase !== 'playing') return;
            this.#stepOnce();
            if (this.destroyed || this.phase !== 'playing') return;
            nextAt += TICK_MS;
            const now = performance.now();
            if (now - nextAt > TICK_MS * 4) nextAt = now + TICK_MS;
            this.tickTimer = setTimeout(loop, Math.max(0, nextAt - now));
        };
        this.tickTimer = setTimeout(loop, TICK_MS);
    }

    #stopTicks() {
        clearTimeout(this.tickTimer);
        this.tickTimer = null;
    }

    #stepOnce() {
        const { host } = this;
        if (!host) return;
        const start = performance.now();
        for (let i = 0; i < 2; i++) {
            const p = this.seats[i]?.input || emptyInput();
            host.api.web_coop_input(
                i,
                p.stickX,
                p.stickY,
                +!!p.firePressed,
                p.aimX,
                p.aimY,
                +!!p.laser,
                +!!p.precision,
                +!!p.shield,
            );
        }
        host.api.web_step(2048, 2048, 0, 0, 0);
        this.tickCount++;
        const dt = performance.now() - start;
        if (dt > WATCHDOG_MS) {
            if (++this.slowStreak >= WATCHDOG_STREAK) {
                this.closeRoom('Server tick budget exceeded.');
                return;
            }
        } else {
            this.slowStreak = 0;
        }

        const { s0, s1 } = this.#emitSnapshot();
        const wasmState = host.api.web_state();
        if (wasmState === 6 || wasmState === 8) {
            this.#finishRun(s0, s1);
        }
    }

    #emitSnapshot() {
        const { host } = this;
        if (!host) return {};
        const s0 = readSceneCopy(host, 0);
        const s1 = readSceneCopy(host, 1);
        let upgradeStates = null;
        if (this.level === 0) {
            const u0 = readUpgradeRaw(host, 0);
            const u1 = readUpgradeRaw(host, 1);
            const bayOpen = u0[1] > 0.5 || u1[1] > 0.5;
            if (bayOpen || this.wasBayOpen) {
                upgradeStates = [u0, u1];
            }
            this.wasBayOpen = bayOpen;
        }
        const packet = encodeSnapshot(s0, s1, {
            tick: this.tickCount,
            toneHz: this.toneHz,
            upgradeStates,
        });
        this.lastSnapshot = packet;
        this.broadcastBinary(packet);
        return { s0, s1 };
    }

    #finishRun(s0, s1) {
        this.#stopTicks();
        this.phase = 'results';
        const players = [decodeCoopPlayer(s0), decodeCoopPlayer(s1)];
        const bays = [
            decodeUpgradeArray(readUpgradeRaw(this.host, 0)),
            decodeUpgradeArray(readUpgradeRaw(this.host, 1)),
        ];
        const mask = s0[BOSS_AT + BOSS.DEFEATED_MASK];
        const info = this.level ? levelInfo(this.level) : null;
        const result = {
            rules: {
                mode: 'lan',
                friendlyFire: !!this.friendlyFire,
                modifiers: [],
                practice: false,
                startPrestige: this.level ? 0 : this.startPrestige,
            },
            profile: 0,
            seed: this.seed,
            buildId: this.buildId,
            loadouts: this.seats.map((s) => s.loadout),
            loadoutVersion: LOADOUT_VERSION,
            players: players.map((p, i) => ({
                seat: i,
                profile: this.seats[i]?.profile ?? i,
                initials: this.seats[i]?.initials ?? `P${i + 1}`,
                score: p.score,
                wave: p.stats.highestWave,
                peakCps: p.stats.peakCps,
                longestChain: p.stats.longestChain,
                shots: p.stats.spawned,
                hits: p.stats.hits,
                laserShots: p.stats.laserShots,
                laserKills: p.stats.laserKills,
                destroyed: p.scene[S.RUN_DESTROYED],
                bestMultiplier: p.scene[S.RUN_BEST_MULTIPLIER],
                bossParticipation: p.participation,
                upgrades: {
                    wingmenEarned: p.scene[S.UPG_WINGMEN_EARNED] | 0,
                    wingmenLost: p.scene[S.UPG_WINGMEN_LOST] | 0,
                    overclockEarned: p.scene[S.UPG_OVERCLOCK_EARNED] | 0,
                    overclockLost: p.scene[S.UPG_OVERCLOCK_LOST] | 0,
                    anchorEarned: p.scene[S.UPG_ANCHOR_EARNED] | 0,
                    ...(bays[i] ? { bay: bays[i] } : {}),
                },
            })),
            score: players[0].teamScore,
            wave: s0[S.WAVE],
            elapsedMs: s0[S.GAME_MS],
            bossKills: s0[S.BOSS_KILLS],
            bossMask: mask,
            ...(this.level
                ? {
                      levelRun: {
                          level: this.level,
                          cleared: s0[S.LEVEL_CLEARED] === 1,
                          timeMs: s0[S.LEVEL_TIME_MS],
                          livesLost: [s0[S.LEVEL_LIVES_LOST], s0[S.LEVEL_LIVES_LOST_2]],
                          hitsTaken: s0[S.LEVEL_HITS_TAKEN],
                          livesRemaining: [players[0].lives, players[1].lives],
                          parMs: info?.parMs ?? 0,
                          act1Done: s0[S.LEVEL_CLEARED] === 1 && this.level === 6,
                      },
                  }
                : {}),
        };
        this.broadcast({ type: 'run_result', result });
        this.broadcastState();
    }

    closeRoom(reason = 'Room closed.') {
        if (this.destroyed) return;
        this.destroyed = true;
        this.phase = 'closed';
        this.#stopTicks();
        clearTimeout(this.graceTimer);
        clearTimeout(this.emptyTimer);
        this.broadcast({ type: 'room_closed', reason });
        for (const seat of this.seats) {
            if (seat?.conn) {
                seat.conn.room = null;
                seat.conn.close(1000, reason);
            }
        }
        this.manager.rooms.delete(this.code);
    }
}

export class RoomManager {
    constructor({
        wasmBytes,
        buildId,
        maxRooms = 16,
        maxRoomsPerIp = 4,
        maxConnections = 64,
        maxConnectionsPerIp = 16,
        graceMs = 10_000,
    }) {
        this.wasmBytes = wasmBytes;
        this.buildId = buildId;
        this.maxRooms = maxRooms;
        this.maxRoomsPerIp = maxRoomsPerIp;
        this.maxConnections = maxConnections;
        this.maxConnectionsPerIp = maxConnectionsPerIp;
        this.graceMs = graceMs;
        this.rooms = new Map();
        this.connections = new Set();
        this.failedJoins = new Map();
        this.lobbyJanitor = setInterval(() => {
            const now = Date.now();
            const cutoff = now - 10 * 60_000;
            for (const room of this.rooms.values()) {
                if (room.phase === 'lobby' && room.createdAt < cutoff) {
                    room.closeRoom('Idle lobby expired.');
                }
            }
            for (const [ip, times] of this.failedJoins.entries()) {
                const kept = times.filter((t) => now - t < 60_000);
                if (kept.length) this.failedJoins.set(ip, kept);
                else this.failedJoins.delete(ip);
            }
        }, 60_000);
        this.lobbyJanitor.unref?.();
    }

    attachConnection(conn) {
        const ip = conn.remoteAddress || 'unknown';
        const ipConns = [...this.connections].filter((c) => c.remoteAddress === ip).length;
        if (this.connections.size >= this.maxConnections || ipConns >= this.maxConnectionsPerIp) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'CAPACITY',
                    message: 'Server connection limit reached.',
                }),
            );
            conn.close(1013, 'Connection cap');
            return;
        }
        this.connections.add(conn);

        const state = {
            welcomed: false,
            lastActivity: Date.now(),
            ctrlStart: Date.now(),
            ctrlCount: 0,
        };

        const handshakeTimer = setTimeout(() => {
            if (!state.welcomed && !conn.closed) {
                conn.close(4000, 'Handshake timeout');
            }
        }, 5000);
        handshakeTimer.unref?.();

        const idleTimer = setInterval(() => {
            if (conn.closed) return;
            if (Date.now() - state.lastActivity > 30_000) {
                conn.close(4000, 'Idle timeout');
            }
        }, 5000);
        idleTimer.unref?.();

        conn.on('pong', () => {
            state.lastActivity = Date.now();
        });

        conn.on('message', (data, isBinary) => {
            state.lastActivity = Date.now();
            if (isBinary) {
                if (
                    !state.welcomed ||
                    !conn.room ||
                    conn.seatIndex === undefined ||
                    !(data instanceof Uint8Array) ||
                    data[0] !== MSG_INPUT
                ) {
                    return;
                }
                conn.room.handleInput(conn.seatIndex, data);
                return;
            }

            const now = Date.now();
            if (now - state.ctrlStart >= 1000) {
                state.ctrlStart = now;
                state.ctrlCount = 0;
            }
            if (++state.ctrlCount > 15) {
                conn.sendText(
                    JSON.stringify({
                        type: 'error',
                        code: 'RATE_LIMIT',
                        message: 'Too many control messages.',
                    }),
                );
                return;
            }

            let msg;
            try {
                msg = parseControl(data);
            } catch (err) {
                conn.sendText(
                    JSON.stringify({
                        type: 'error',
                        code: 'BAD_MESSAGE',
                        message: err.message,
                    }),
                );
                return;
            }

            if (msg.type === 'ping') {
                conn.sendText(
                    JSON.stringify({
                        type: 'pong',
                        t: msg.t,
                        serverTick: conn.room?.tickCount ?? 0,
                    }),
                );
                return;
            }
            if (msg.type === 'pong') return;

            if (!state.welcomed) {
                if (msg.type !== 'hello') {
                    conn.sendText(
                        JSON.stringify({
                            type: 'error',
                            code: 'NEED_HELLO',
                            message: 'Send hello first.',
                        }),
                    );
                    conn.close(4000, 'Expected hello');
                    return;
                }
                if (msg.version !== PROTOCOL_VERSION || msg.buildId !== this.buildId) {
                    conn.sendText(
                        JSON.stringify({
                            type: 'error',
                            code: 'VERSION_MISMATCH',
                            message: `Build mismatch (${msg.buildId} vs ${this.buildId}) — refresh the page.`,
                        }),
                    );
                    conn.close(4001, 'Build version mismatch');
                    return;
                }
                state.welcomed = true;
                clearTimeout(handshakeTimer);
                conn.sendText(
                    JSON.stringify({
                        type: 'welcome',
                        version: PROTOCOL_VERSION,
                        buildId: this.buildId,
                        lan: true,
                    }),
                );
                return;
            }

            if (msg.type === 'create_room') {
                this.#createRoom(conn, ip, msg);
                return;
            }
            if (msg.type === 'join_room') {
                this.#joinRoom(conn, ip, msg);
                return;
            }
            if (msg.type === 'reconnect') {
                this.#reconnect(conn, ip, msg);
                return;
            }

            if (!conn.room || conn.seatIndex === undefined) {
                conn.sendText(
                    JSON.stringify({
                        type: 'error',
                        code: 'NO_ROOM',
                        message: 'Join or create a room first.',
                    }),
                );
                return;
            }
            conn.room.handleControl(conn.seatIndex, msg);
        });

        conn.on('close', () => {
            clearTimeout(handshakeTimer);
            clearInterval(idleTimer);
            this.connections.delete(conn);
            if (conn.room && conn.seatIndex !== undefined) {
                conn.room.handleDisconnect(conn.seatIndex);
            }
        });
    }

    #recordFailedJoin(ip) {
        const now = Date.now();
        const list = (this.failedJoins.get(ip) || []).filter((t) => now - t < 60_000);
        list.push(now);
        this.failedJoins.set(ip, list);
        return list.length;
    }

    #isJoinBlocked(ip) {
        const now = Date.now();
        const list = (this.failedJoins.get(ip) || []).filter((t) => now - t < 60_000);
        this.failedJoins.set(ip, list);
        return list.length >= 10;
    }

    #createRoom(conn, ip, msg) {
        if (conn.room) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ALREADY_IN_ROOM',
                    message: 'Leave current room before creating another.',
                }),
            );
            return;
        }
        const ipRooms = [...this.rooms.values()].filter(
            (r) => r.seats[0]?.conn?.remoteAddress === ip,
        ).length;
        if (this.rooms.size >= this.maxRooms || ipRooms >= this.maxRoomsPerIp) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ROOM_LIMIT',
                    message: 'Maximum active rooms reached.',
                }),
            );
            return;
        }
        let code = '';
        for (let i = 0; i < 32; i++) {
            const candidate = String(randomInt(1000, 10000));
            if (!this.rooms.has(candidate)) {
                code = candidate;
                break;
            }
        }
        if (!code) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ROOM_LIMIT',
                    message: 'No free room codes.',
                }),
            );
            return;
        }
        const room = new Room({
            code,
            manager: this,
            wasmBytes: this.wasmBytes,
            buildId: this.buildId,
            graceMs: this.graceMs,
        });
        this.rooms.set(code, room);
        room.assignSeat(0, conn, msg);
    }

    #joinRoom(conn, ip, msg) {
        if (conn.room) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ALREADY_IN_ROOM',
                    message: 'Already inside a room.',
                }),
            );
            return;
        }
        if (this.#isJoinBlocked(ip)) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'RATE_LIMITED',
                    message: 'Too many failed join attempts. Wait a minute.',
                }),
            );
            return;
        }
        const room = this.rooms.get(msg.code);
        if (!room || room.phase !== 'lobby') {
            this.#recordFailedJoin(ip);
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ROOM_NOT_FOUND',
                    message: room
                        ? 'That match is already in progress.'
                        : 'Room not found. Check the code.',
                }),
            );
            return;
        }
        if (room.seats[1]) {
            this.#recordFailedJoin(ip);
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ROOM_FULL',
                    message: 'Room already has two pilots.',
                }),
            );
            return;
        }
        room.assignSeat(1, conn, msg);
    }

    #reconnect(conn, ip, msg) {
        if (this.#isJoinBlocked(ip)) {
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'RATE_LIMITED',
                    message: 'Too many failed attempts. Wait a minute.',
                }),
            );
            return;
        }
        const room = this.rooms.get(msg.code);
        if (!room || room.destroyed) {
            this.#recordFailedJoin(ip);
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'ROOM_NOT_FOUND',
                    message: 'Room is no longer open.',
                }),
            );
            return;
        }
        const idx = room.seats.findIndex((s) => s?.token === msg.token);
        if (idx < 0 || !room.reconnectSeat(idx, conn, msg.token)) {
            this.#recordFailedJoin(ip);
            conn.sendText(
                JSON.stringify({
                    type: 'error',
                    code: 'BAD_TOKEN',
                    message: 'Reconnect token rejected.',
                }),
            );
        }
    }

    shutdown() {
        clearInterval(this.lobbyJanitor);
        for (const room of [...this.rooms.values()]) room.closeRoom('Server shutting down.');
        for (const conn of [...this.connections]) conn.close(1001, 'Server shutting down');
    }
}
