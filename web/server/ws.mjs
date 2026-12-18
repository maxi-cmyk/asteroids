import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const DEFAULT_MAX_PAYLOAD = 4096;
const DEFAULT_HIGH_WATER = 65536;

export function normalizeOrigin(origin) {
    if (!origin || typeof origin !== 'string') return '';
    try {
        return new URL(origin).origin;
    } catch {
        return '';
    }
}

function encodeFrame(opcode, data) {
    const payload = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
    const len = payload.length;
    let headerLen = 2;
    if (len >= 126 && len <= 65535) headerLen = 4;
    else if (len > 65535) headerLen = 10;

    const frame = Buffer.allocUnsafe(headerLen + len);
    frame[0] = 0x80 | (opcode & 0x0f);
    if (len < 126) {
        frame[1] = len;
    } else if (len <= 65535) {
        frame[1] = 126;
        frame.writeUInt16BE(len, 2);
    } else {
        frame[1] = 127;
        frame.writeUInt32BE(0, 2);
        frame.writeUInt32BE(len, 6);
    }
    payload.copy(frame, headerLen);
    return frame;
}

export class WsConnection extends EventEmitter {
    constructor(socket, { maxPayloadBytes = DEFAULT_MAX_PAYLOAD, remoteAddress = '' } = {}) {
        super();
        this.socket = socket;
        this.maxPayloadBytes = maxPayloadBytes;
        this.remoteAddress = remoteAddress;
        this.closed = false;
        this.buffer = Buffer.alloc(0);
        this.fragOpcode = null;
        this.fragChunks = [];
        this.fragBytes = 0;

        socket.setNoDelay?.(true);
        socket.on('data', (chunk) => this.#onData(chunk));
        socket.on('error', () => this.#cleanup());
        socket.on('close', () => this.#cleanup());
        socket.on('end', () => this.#cleanup());
    }

    get bufferedAmount() {
        return this.closed ? Infinity : this.socket.writableLength;
    }

    isBackpressured(limit = DEFAULT_HIGH_WATER) {
        return this.bufferedAmount > limit;
    }

    sendText(text) {
        if (this.closed || !this.socket.writable) return false;
        try {
            this.socket.write(encodeFrame(0x1, String(text)));
            return true;
        } catch {
            this.#cleanup();
            return false;
        }
    }

    sendBinary(bytes) {
        if (this.closed || !this.socket.writable) return false;
        try {
            this.socket.write(encodeFrame(0x2, bytes));
            return true;
        } catch {
            this.#cleanup();
            return false;
        }
    }

    ping(data = '') {
        if (this.closed || !this.socket.writable) return false;
        try {
            this.socket.write(encodeFrame(0x9, data));
            return true;
        } catch {
            this.#cleanup();
            return false;
        }
    }

    close(code = 1000, reason = '') {
        if (this.closed) return;
        const msg = Buffer.from(String(reason).slice(0, 120), 'utf8');
        const body = Buffer.allocUnsafe(2 + msg.length);
        body.writeUInt16BE(code, 0);
        msg.copy(body, 2);
        try {
            if (this.socket.writable) this.socket.write(encodeFrame(0x8, body));
            this.socket.end();
        } catch {}
        this.#cleanup(code, reason);
    }

    #cleanup(code = 1006, reason = '') {
        if (this.closed) return;
        this.closed = true;
        this.buffer = Buffer.alloc(0);
        this.fragChunks = [];
        try {
            this.socket.destroy();
        } catch {}
        this.emit('close', code, reason);
    }

    #onData(chunk) {
        if (this.closed) return;
        this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;

        while (!this.closed && this.buffer.length >= 2) {
            const b0 = this.buffer[0];
            const b1 = this.buffer[1];
            const fin = (b0 & 0x80) !== 0;
            const rsv = b0 & 0x70;
            const opcode = b0 & 0x0f;
            const masked = (b1 & 0x80) !== 0;
            let len = b1 & 0x7f;
            let offset = 2;

            if (rsv !== 0) {
                this.close(1002, 'RSV bits not supported');
                return;
            }
            if (!masked) {
                this.close(1002, 'Client frames must be masked');
                return;
            }

            if (len === 126) {
                if (this.buffer.length < 4) return;
                len = this.buffer.readUInt16BE(2);
                offset = 4;
            } else if (len === 127) {
                if (this.buffer.length < 10) return;
                const hi = this.buffer.readUInt32BE(2);
                const lo = this.buffer.readUInt32BE(6);
                if (hi > 0 || lo > this.maxPayloadBytes) {
                    this.close(1009, 'Frame too large');
                    return;
                }
                len = lo;
                offset = 10;
            }

            if (len > this.maxPayloadBytes) {
                this.close(1009, 'Payload exceeds limit');
                return;
            }

            if (this.buffer.length < offset + 4 + len) return;
            const mask = this.buffer.subarray(offset, offset + 4);
            const raw = this.buffer.subarray(offset + 4, offset + 4 + len);
            this.buffer = this.buffer.subarray(offset + 4 + len);

            const payload = Buffer.allocUnsafe(len);
            for (let i = 0; i < len; i++) payload[i] = raw[i] ^ mask[i & 3];

            this.#handleFrame(fin, opcode, payload);
        }
    }

    #handleFrame(fin, opcode, payload) {
        if (opcode >= 0x8) {
            if (!fin || payload.length > 125) {
                this.close(1002, 'Invalid control frame');
                return;
            }
            if (opcode === 0x8) {
                const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1000;
                const reason = payload.length > 2 ? payload.subarray(2).toString('utf8') : '';
                this.close(code, reason);
            } else if (opcode === 0x9) {
                if (this.socket.writable) this.socket.write(encodeFrame(0x0a, payload));
            } else if (opcode === 0x0a) {
                this.emit('pong', payload);
            } else {
                this.close(1002, 'Unknown control opcode');
            }
            return;
        }

        if (opcode === 0x0) {
            if (this.fragOpcode === null) {
                this.close(1002, 'Unexpected continuation frame');
                return;
            }
            this.fragBytes += payload.length;
            if (this.fragBytes > this.maxPayloadBytes) {
                this.close(1009, 'Fragmented message too large');
                return;
            }
            this.fragChunks.push(payload);
            if (!fin) return;
            const full = Buffer.concat(this.fragChunks, this.fragBytes);
            const type = this.fragOpcode;
            this.fragOpcode = null;
            this.fragChunks = [];
            this.fragBytes = 0;
            this.#deliver(type, full);
            return;
        }

        if (opcode !== 0x1 && opcode !== 0x2) {
            this.close(1002, 'Unknown data opcode');
            return;
        }
        if (this.fragOpcode !== null) {
            this.close(1002, 'Unfinished fragmented frame');
            return;
        }
        if (!fin) {
            this.fragOpcode = opcode;
            this.fragChunks = [payload];
            this.fragBytes = payload.length;
            return;
        }
        this.#deliver(opcode, payload);
    }

    #deliver(opcode, payload) {
        if (opcode === 0x1) this.emit('message', payload.toString('utf8'), false);
        else this.emit('message', new Uint8Array(payload), true);
    }
}

export function attachWebSocketServer(
    httpServer,
    {
        path = '/ws',
        isOriginAllowed = () => true,
        maxPayloadBytes = DEFAULT_MAX_PAYLOAD,
        onConnection,
    } = {},
) {
    httpServer.on('upgrade', (req, socket) => {
        try {
            const url = new URL(req.url || '/', 'http://localhost');
            if (url.pathname !== path) {
                socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
                socket.destroy();
                return;
            }
            const origin = req.headers.origin;
            if (!isOriginAllowed(origin, req)) {
                socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
                socket.destroy();
                return;
            }
            const key = req.headers['sec-websocket-key'];
            const upgrade = String(req.headers.upgrade || '').toLowerCase();
            if (!key || upgrade !== 'websocket') {
                socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
                socket.destroy();
                return;
            }
            const accept = createHash('sha1')
                .update(key + WS_GUID)
                .digest('base64');
            socket.write(
                [
                    'HTTP/1.1 101 Switching Protocols',
                    'Upgrade: websocket',
                    'Connection: Upgrade',
                    `Sec-WebSocket-Accept: ${accept}`,
                    '',
                    '',
                ].join('\r\n'),
            );
            const conn = new WsConnection(socket, {
                maxPayloadBytes,
                remoteAddress: req.socket?.remoteAddress || '',
            });
            onConnection?.(conn, req);
        } catch {
            try {
                socket.destroy();
            } catch {}
        }
    });
}
