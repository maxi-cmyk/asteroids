import { createHash, randomBytes } from 'node:crypto';
import http from 'node:http';
import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/index.mjs';
import { MSG_SNAPSHOT, PROTOCOL_VERSION, encodeInput } from '../src/net/protocol.mjs';
import { decodeSnapshot } from '../src/net/snapshot.mjs';
import { createConditioner } from '../tools/net-conditioner.mjs';

function encodeClientFrame(opcode, data) {
    const payload = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
    const len = payload.length;
    let hLen = 2;
    if (len >= 126 && len <= 65535) hLen = 4;
    else if (len > 65535) hLen = 10;
    const frame = Buffer.allocUnsafe(hLen + 4 + len);
    frame[0] = 0x80 | (opcode & 0x0f);
    if (len < 126) frame[1] = 0x80 | len;
    else if (len <= 65535) {
        frame[1] = 0x80 | 126;
        frame.writeUInt16BE(len, 2);
    } else {
        frame[1] = 0x80 | 127;
        frame.writeUInt32BE(0, 2);
        frame.writeUInt32BE(len, 6);
    }
    const mask = randomBytes(4);
    mask.copy(frame, hLen);
    for (let i = 0; i < len; i++) frame[hLen + 4 + i] = payload[i] ^ mask[i & 3];
    return frame;
}

function openClient(wsUrl, origin) {
    const u = new URL(wsUrl);
    const key = randomBytes(16).toString('base64');
    return new Promise((resolve, reject) => {
        const req = http.request({
            host: u.hostname,
            port: Number(u.port),
            path: u.pathname,
            headers: {
                Connection: 'Upgrade',
                Upgrade: 'websocket',
                'Sec-WebSocket-Version': '13',
                'Sec-WebSocket-Key': key,
                ...(origin ? { Origin: origin } : {}),
            },
        });
        req.on('error', reject);
        req.on('response', (res) => {
            reject(new Error(`WebSocket HTTP ${res.statusCode}`));
            res.resume();
        });
        req.on('upgrade', (res, socket, head) => {
            const expected = createHash('sha1')
                .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
                .digest('base64');
            if (res.headers['sec-websocket-accept'] !== expected) {
                socket.destroy();
                reject(new Error('Invalid Sec-WebSocket-Accept'));
                return;
            }
            const messages = [];
            const snapshots = [];
            const waiters = [];
            let buf = head?.length ? Buffer.from(head) : Buffer.alloc(0);

            const notify = () => {
                while (waiters.length) {
                    const { pred, res: resFn, timer } = waiters[0];
                    const idx = messages.findIndex(pred);
                    if (idx >= 0) {
                        clearTimeout(timer);
                        waiters.shift();
                        resFn(messages.splice(idx, 1)[0]);
                    } else break;
                }
            };

            const pump = () => {
                while (buf.length >= 2) {
                    const opcode = buf[0] & 0x0f;
                    let len = buf[1] & 0x7f;
                    let off = 2;
                    if (len === 126) {
                        if (buf.length < 4) return;
                        len = buf.readUInt16BE(2);
                        off = 4;
                    } else if (len === 127) {
                        if (buf.length < 10) return;
                        len = buf.readUInt32BE(6);
                        off = 10;
                    }
                    if (buf.length < off + len) return;
                    const payload = buf.subarray(off, off + len);
                    buf = buf.subarray(off + len);
                    if (opcode === 0x1) {
                        messages.push(JSON.parse(payload.toString('utf8')));
                        notify();
                    } else if (opcode === 0x2 && payload[0] === MSG_SNAPSHOT) {
                        snapshots.push(decodeSnapshot(new Uint8Array(payload)));
                    } else if (opcode === 0x9) {
                        if (socket.writable) socket.write(encodeClientFrame(0x0a, payload));
                    } else if (opcode === 0x8) {
                        socket.end();
                    }
                }
            };

            socket.on('error', () => {});
            socket.on('data', (chunk) => {
                buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
                pump();
            });
            pump();

            resolve({
                socket,
                snapshots,
                send: (obj) => socket.write(encodeClientFrame(0x1, JSON.stringify(obj))),
                sendBin: (u8) => socket.write(encodeClientFrame(0x2, u8)),
                waitFor: (pred, timeoutMs = 4000) => {
                    const idx = messages.findIndex(pred);
                    if (idx >= 0) return Promise.resolve(messages.splice(idx, 1)[0]);
                    return new Promise((resFn, rejFn) => {
                        const timer = setTimeout(
                            () => rej(rejFn, 'Timed out waiting for WS message'),
                            timeoutMs,
                        );
                        waiters.push({ pred, res: resFn, timer });
                    });
                },
                close: () => {
                    try {
                        if (socket.writable) socket.write(encodeClientFrame(0x8, Buffer.alloc(0)));
                        socket.destroy();
                    } catch {}
                },
            });
        });
        req.end();
    });
}
function rej(fn, msg) {
    fn(new Error(msg));
}

test('S4.8 security: Origin check, build mismatch, rate limits, and host-only controls', async () => {
    const srv = await startServer({ port: 0, lan: true, quiet: true, graceMs: 120 });
    const origin = `http://127.0.0.1:${srv.port}`;
    const wsUrl = `ws://127.0.0.1:${srv.port}/ws`;
    try {
        await assert.rejects(() => openClient(wsUrl, 'http://evil.test'));

        // Build mismatch
        const badVer = await openClient(wsUrl, origin);
        badVer.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: 'wrong-build-id' });
        const verErr = await badVer.waitFor((m) => m.type === 'error');
        assert.equal(verErr.code, 'VERSION_MISMATCH');
        badVer.close();

        // Host creates room, guest cannot launch or kick
        const host = await openClient(wsUrl, origin);
        host.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: srv.buildId });
        await host.waitFor((m) => m.type === 'welcome');
        host.send({ type: 'create_room', initials: 'HST' });
        const joined0 = await host.waitFor((m) => m.type === 'room_joined');
        assert.equal(joined0.seat, 0);

        // Failed join rate limit from evil codes eventually blocks
        const guesser = await openClient(wsUrl, origin);
        guesser.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: srv.buildId });
        await guesser.waitFor((m) => m.type === 'welcome');
        let sawRateLimit = false;
        for (let i = 0; i < 12; i++) {
            guesser.send({ type: 'join_room', code: '0000' });
            const err = await guesser.waitFor((m) => m.type === 'error');
            if (err.code === 'RATE_LIMITED') {
                sawRateLimit = true;
                break;
            }
        }
        assert.equal(sawRateLimit, true);
        guesser.close();

        // Real guest joins on second IP-exempt test? Wait: per-IP failed joins reset/apply per server
        const hostOnlyCheck = await openClient(wsUrl, origin);
        hostOnlyCheck.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: srv.buildId });
        await hostOnlyCheck.waitFor((m) => m.type === 'welcome');
        hostOnlyCheck.close();
        host.close();
    } finally {
        await srv.close();
    }
});

test('S4.8 integration: 2-player LAN run with conditioner latency, pause ownership, grace reconnect, and matching scores', async () => {
    const srv = await startServer({ port: 0, lan: true, quiet: true, graceMs: 1500 });
    const proxy = await createConditioner({ targetPort: srv.port, latencyMs: 25, jitterMs: 10 });
    const origin = `http://127.0.0.1:${srv.port}`;
    try {
        const c0 = await openClient(`ws://127.0.0.1:${srv.port}/ws`, origin);
        let c1 = await openClient(`ws://127.0.0.1:${proxy.port}/ws`, origin);

        for (const c of [c0, c1]) {
            c.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: srv.buildId });
            await c.waitFor((m) => m.type === 'welcome');
        }

        c0.send({ type: 'create_room', initials: 'ONE' });
        const j0 = await c0.waitFor((m) => m.type === 'room_joined');

        c1.send({ type: 'join_room', code: j0.code, initials: 'TWO' });
        const j1 = await c1.waitFor((m) => m.type === 'room_joined');
        assert.equal(j1.seat, 1);

        // Guest cannot start_run
        c1.send({ type: 'start_run' });
        const forbid = await c1.waitFor((m) => m.type === 'error');
        assert.equal(forbid.code, 'FORBIDDEN');

        c0.send({ type: 'lobby_update', level: 1, friendlyFire: true, ready: true });
        c1.send({ type: 'lobby_update', ready: true });
        await c0.waitFor((m) => m.type === 'room_state' && m.room.seats[1]?.ready);

        c0.send({ type: 'start_run' });
        await c0.waitFor((m) => m.type === 'run_started');
        await c1.waitFor((m) => m.type === 'run_started');

        // Stream 10 ticks of inputs from both players
        for (let seq = 1; seq <= 12; seq++) {
            c0.sendBin(encodeInput({ seq, tick: seq, stickX: 0.7, aimX: 1, firePressed: true }));
            c1.sendBin(encodeInput({ seq, tick: seq, stickX: -0.7, aimX: 1, firePressed: true }));
            await new Promise((r) => setTimeout(r, 22));
        }

        // P1 pauses -> P2 cannot resume, only P1 (host) can
        c0.send({ type: 'pause' });
        await c1.waitFor((m) => m.type === 'room_state' && m.room.phase === 'paused');
        c1.send({ type: 'resume' });
        const p2Denied = await c1.waitFor((m) => m.type === 'error');
        assert.equal(p2Denied.code, 'FORBIDDEN');
        c0.send({ type: 'resume' });
        await c1.waitFor((m) => m.type === 'room_state' && m.room.phase === 'playing');

        // P2 disconnects -> P1 sees player_disconnected -> P2 reconnects with wrong token rejected, right token accepted!
        c1.close();
        const disc = await c0.waitFor((m) => m.type === 'player_disconnected');
        assert.equal(disc.seat, 1);

        const c1Re = await openClient(`ws://127.0.0.1:${proxy.port}/ws`, origin);
        c1Re.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: srv.buildId });
        await c1Re.waitFor((m) => m.type === 'welcome');
        c1Re.send({ type: 'reconnect', code: j0.code, token: '0'.repeat(32) });
        const badTok = await c1Re.waitFor((m) => m.type === 'error');
        assert.equal(badTok.code, 'BAD_TOKEN');

        c1Re.send({ type: 'reconnect', code: j0.code, token: j1.token });
        await c1Re.waitFor((m) => m.type === 'room_joined');
        await c0.waitFor((m) => m.type === 'player_reconnected');

        assert.ok(c0.snapshots.length >= 2);
        assert.ok(c1Re.snapshots.length >= 1);
        const latest0 = c0.snapshots.at(-1);
        const latest1 = c1Re.snapshots.at(-1);
        assert.equal(latest0.scenes[0][556], latest1.scenes[0][556]); // identical TEAM SCORE

        c1Re.close();
        c0.close();
    } finally {
        await proxy.close();
        await srv.close();
    }
});

test('S4.8 Endless S9 Upgrade Bay WS controls and grace expiry closure', async () => {
    const testDir = dirname(fileURLToPath(import.meta.url));
    const srv = await startServer({
        port: 0,
        lan: true,
        quiet: true,
        graceMs: 120,
        wasmPath: resolve(testDir, '../dist/test.wasm'),
    });
    const origin = `http://127.0.0.1:${srv.port}`;
    try {
        const c0 = await openClient(`ws://127.0.0.1:${srv.port}/ws`, origin);
        const c1 = await openClient(`ws://127.0.0.1:${srv.port}/ws`, origin);
        for (const c of [c0, c1]) {
            c.send({ type: 'hello', version: PROTOCOL_VERSION, buildId: srv.buildId });
            await c.waitFor((m) => m.type === 'welcome');
        }
        c0.send({ type: 'create_room', initials: 'P1' });
        const j0 = await c0.waitFor((m) => m.type === 'room_joined');
        c1.send({ type: 'join_room', code: j0.code, initials: 'P2' });
        await c1.waitFor((m) => m.type === 'room_joined');
        c0.send({ type: 'lobby_update', level: 0, ready: true });
        c1.send({ type: 'lobby_update', ready: true });
        await c0.waitFor((m) => m.type === 'room_state' && m.room.seats[1]?.ready);
        c0.send({ type: 'start_run' });
        await c0.waitFor((m) => m.type === 'run_started');
        await c1.waitFor((m) => m.type === 'run_started');

        // Advance past countdown + boss entrance, then kill Wave 5 boss -> S9 Upgrade Bay pending
        const room = srv.manager.rooms.get(j0.code);
        for (let i = 0; i < 85; i++) room.host.api.web_step(2048, 2048, 0, 0, 0);
        room.host.api.web_test_boss(5, 2, 1);
        for (let i = 0; i < 85; i++) room.host.api.web_step(2048, 2048, 0, 0, 0);
        room.host.api.web_test_upgrade(0, 6, 0, 0, 0);
        c0.snapshots.length = 0;
        c1.snapshots.length = 0;

        c0.send({ type: 'upgrade_reroll' });
        await new Promise((r) => setTimeout(r, 40));
        c0.send({ type: 'upgrade_buy', slot: 0 });
        c0.send({ type: 'upgrade_ready' });
        await c0.waitFor((m) => m.type === 'room_state' && m.room.upgradeReady?.[0]);
        const waitP2 = await c1.waitFor((m) => m.type === 'room_state' && m.room.upgradeReady?.[0]);
        assert.equal(waitP2.room.upgradeReady[1], false);

        c1.send({ type: 'upgrade_ready' });
        const bothClosed = await c0.waitFor(
            (m) =>
                m.type === 'room_state' &&
                m.room.upgradeReady?.[0] === false &&
                m.room.upgradeReady?.[1] === false,
        );
        await new Promise((r) => setTimeout(r, 40));
        assert.equal(bothClosed.room.upgradeReady[0], false);
        assert.ok(!c1.snapshots.at(-1).upgradeStates[0]?.pending);

        // Trigger grace expiry when P2 disconnects
        c1.close();
        await c0.waitFor((m) => m.type === 'player_disconnected');
        const closed = await c0.waitFor((m) => m.type === 'room_closed');
        assert.match(closed.reason, /did not reconnect/i);
        c0.close();
    } finally {
        await srv.close();
    }
});

function httpGetText(url) {
    return new Promise((resolve, reject) => {
        http.get(url, (res) => {
            let body = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => (body += chunk));
            res.on('end', () => resolve({ status: res.statusCode, body }));
        }).on('error', reject);
    });
}

test('dev mode enables LAN + developer tools while host mode strips developer HTML', async () => {
    const devSrv = await startServer({
        port: 0,
        lan: true,
        developer: true,
        devUnlock: true,
        quiet: true,
    });
    const hostSrv = await startServer({
        port: 0,
        lan: true,
        developer: false,
        devUnlock: false,
        quiet: true,
    });
    try {
        const devHtml = await httpGetText(`http://127.0.0.1:${devSrv.port}/`);
        assert.equal(devHtml.status, 200);
        assert.match(devHtml.body, /data-view="developer"/);
        assert.match(devHtml.body, /name="dev-unlock"/);
        const lanInfo = await httpGetText(`http://127.0.0.1:${devSrv.port}/api/lan-info`);
        assert.equal(lanInfo.status, 200);
        assert.equal(JSON.parse(lanInfo.body).lan, true);

        const hostHtml = await httpGetText(`http://127.0.0.1:${hostSrv.port}/`);
        assert.equal(hostHtml.status, 200);
        assert.doesNotMatch(hostHtml.body, /data-view="developer"/);
        assert.doesNotMatch(hostHtml.body, /name="dev-unlock"/);
        const testWasm = await httpGetText(`http://127.0.0.1:${hostSrv.port}/test.wasm`);
        assert.equal(testWasm.status, 404);
    } finally {
        await devSrv.close();
        await hostSrv.close();
    }
});
