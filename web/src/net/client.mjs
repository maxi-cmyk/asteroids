import { MSG_SNAPSHOT, PROTOCOL_VERSION, encodeInput } from './protocol.mjs';
import { decodeSnapshot } from './snapshot.mjs';

export class NetClient {
    constructor({
        url,
        buildId,
        onState = () => {},
        onRoomState = () => {},
        onRunStarted = () => {},
        onSnapshot = () => {},
        onResult = () => {},
        onClosed = () => {},
        onError = () => {},
    }) {
        this.url = url;
        this.buildId = buildId;
        this.onState = onState;
        this.onRoomState = onRoomState;
        this.onRunStarted = onRunStarted;
        this.onSnapshot = onSnapshot;
        this.onResult = onResult;
        this.onClosed = onClosed;
        this.onError = onError;

        this.ws = null;
        this.state = 'idle'; // idle | connecting | lobby | playing | paused | results | reconnecting | closed
        this.seat = -1;
        this.code = '';
        this.token = '';
        this.room = null;
        this.seq = 0;
        this.lastTick = 0;
        this.lastSnapshotAt = 0;
        this.lastSnapshotTick = 0;
        this.expectedSnapshotGapMs = 20;
        this.pingTimer = null;
        this.reconnectTimer = null;
        this.intentionalClose = false;
        this.connectPromise = null;

        this.diagnostics = {
            rttMs: 0,
            jitterMs: 0,
            stalenessMs: 0,
            lossPct: 0,
            degraded: false,
            samples: 0,
            droppedSnapshots: 0,
            receivedSnapshots: 0,
        };
    }

    async connect() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
        if (this.connectPromise) return this.connectPromise;
        this.intentionalClose = false;
        this.#setState('connecting');
        this.connectPromise = new Promise((resolve, reject) => {
            const ws = new WebSocket(this.url);
            ws.binaryType = 'arraybuffer';
            this.ws = ws;
            let settled = false;

            ws.addEventListener('open', () => {
                this.sendControl({
                    type: 'hello',
                    version: PROTOCOL_VERSION,
                    buildId: this.buildId,
                });
            });

            ws.addEventListener('message', (event) => {
                if (typeof event.data === 'string') {
                    let msg;
                    try {
                        msg = JSON.parse(event.data);
                    } catch {
                        return;
                    }
                    if (!settled && msg.type === 'welcome') {
                        settled = true;
                        this.connectPromise = null;
                        this.#startPings();
                        this.#setState(this.room ? this.room.phase : 'lobby');
                        resolve(msg);
                        return;
                    }
                    if (!settled && msg.type === 'error') {
                        settled = true;
                        this.connectPromise = null;
                        this.onError(msg);
                        reject(new Error(msg.message || msg.code));
                        return;
                    }
                    this.#handleMessage(msg);
                    return;
                }
                const bytes = new Uint8Array(event.data);
                if (bytes[0] !== MSG_SNAPSHOT) return;
                try {
                    const snap = decodeSnapshot(bytes);
                    this.#noteSnapshot(snap.tick);
                    this.onSnapshot(snap);
                } catch {}
            });

            ws.addEventListener('close', (ev) => {
                clearInterval(this.pingTimer);
                this.pingTimer = null;
                this.ws = null;
                if (!settled) {
                    settled = true;
                    this.connectPromise = null;
                    reject(new Error(ev.reason || 'Connection closed'));
                }
                if (this.intentionalClose || this.state === 'closed') return;
                if (
                    this.token &&
                    this.code &&
                    this.room &&
                    ['playing', 'paused'].includes(this.room.phase)
                ) {
                    this.#scheduleReconnect();
                } else {
                    this.#setState('closed');
                    this.onClosed(ev.reason || 'Disconnected from server.');
                }
            });

            ws.addEventListener('error', () => {
                if (!settled) {
                    settled = true;
                    this.connectPromise = null;
                    reject(new Error('Could not reach LAN host server.'));
                }
            });
        });
        return this.connectPromise;
    }

    async createRoom(playerInfo) {
        await this.connect();
        this.sendControl({ type: 'create_room', ...playerInfo });
    }

    async joinRoom(code, playerInfo) {
        await this.connect();
        this.sendControl({ type: 'join_room', code, ...playerInfo });
    }

    async reconnect() {
        if (!this.code || !this.token) throw new Error('No room session to resume');
        await this.connect();
        this.sendControl({ type: 'reconnect', code: this.code, token: this.token });
    }

    sendControl(msg) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
        this.ws.send(JSON.stringify(msg));
        return true;
    }

    sendInput(input) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
        const seq = ++this.seq;
        const bytes = encodeInput({ ...input, seq, tick: this.lastTick });
        this.ws.send(bytes);
        return true;
    }

    updateDiagnosticsNow() {
        if (!this.lastSnapshotAt) return this.diagnostics;
        const stale = Math.max(0, Math.round(performance.now() - this.lastSnapshotAt));
        this.diagnostics.stalenessMs = stale;
        this.diagnostics.degraded =
            this.diagnostics.rttMs > 80 ||
            this.diagnostics.jitterMs > 25 ||
            this.diagnostics.lossPct > 3 ||
            (this.state === 'playing' && stale > 150);
        return this.diagnostics;
    }

    close(reason = 'Client closed') {
        this.intentionalClose = true;
        clearInterval(this.pingTimer);
        clearTimeout(this.reconnectTimer);
        this.pingTimer = null;
        this.reconnectTimer = null;
        try {
            this.ws?.close(1000, reason);
        } catch {}
        this.ws = null;
        this.token = '';
        this.code = '';
        this.room = null;
        this.seat = -1;
        this.#setState('closed');
    }

    #setState(next) {
        if (this.state === next) return;
        this.state = next;
        this.onState(next);
    }

    #startPings() {
        clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => {
            this.sendControl({ type: 'ping', t: performance.now() });
        }, 1000);
    }

    #scheduleReconnect() {
        this.#setState('reconnecting');
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(async () => {
            try {
                await this.reconnect();
            } catch {
                if (!this.intentionalClose && this.state === 'reconnecting') {
                    this.#scheduleReconnect();
                }
            }
        }, 600);
    }

    #noteSnapshot(tick) {
        const now = performance.now();
        if (this.lastSnapshotTick > 0 && tick > this.lastSnapshotTick + 1) {
            this.diagnostics.droppedSnapshots += tick - this.lastSnapshotTick - 1;
        }
        this.diagnostics.receivedSnapshots++;
        const totalExpected =
            this.diagnostics.receivedSnapshots + this.diagnostics.droppedSnapshots;
        this.diagnostics.lossPct =
            totalExpected > 0
                ? Number(((this.diagnostics.droppedSnapshots * 100) / totalExpected).toFixed(1))
                : 0;
        this.lastTick = tick;
        this.lastSnapshotTick = tick;
        this.lastSnapshotAt = now;
        this.diagnostics.stalenessMs = 0;
    }

    #handleMessage(msg) {
        switch (msg.type) {
            case 'pong': {
                const rtt = Math.max(0, performance.now() - msg.t);
                const prev = this.diagnostics.rttMs;
                const diff = Math.abs(rtt - prev);
                this.diagnostics.rttMs =
                    this.diagnostics.samples === 0 ? rtt : prev * 0.75 + rtt * 0.25;
                this.diagnostics.jitterMs =
                    this.diagnostics.samples === 0
                        ? 0
                        : this.diagnostics.jitterMs * 0.75 + diff * 0.25;
                this.diagnostics.samples++;
                this.updateDiagnosticsNow();
                return;
            }
            case 'room_joined':
                this.seat = msg.seat;
                this.code = msg.code;
                this.token = msg.token;
                this.room = msg.room;
                this.#setState(msg.room.phase);
                this.onRoomState(msg.room, true);
                return;
            case 'room_state':
                this.room = msg.room;
                this.#setState(msg.room.phase);
                this.onRoomState(msg.room, false);
                return;
            case 'run_started':
                this.lastSnapshotTick = 0;
                this.lastSnapshotAt = 0;
                this.diagnostics.droppedSnapshots = 0;
                this.diagnostics.receivedSnapshots = 0;
                this.#setState('playing');
                this.onRunStarted(msg);
                return;
            case 'run_result':
                this.#setState('results');
                this.onResult(msg.result);
                return;
            case 'player_disconnected':
                if (this.room) this.room.waitingFor = msg.seat;
                this.onRoomState(this.room, false);
                return;
            case 'player_reconnected':
                if (this.room) this.room.waitingFor = null;
                this.onRoomState(this.room, false);
                return;
            case 'room_closed':
                this.intentionalClose = true;
                this.token = '';
                this.#setState('closed');
                this.onClosed(msg.reason || 'Room closed.');
                return;
            case 'error':
                this.onError(msg);
                return;
        }
    }
}
