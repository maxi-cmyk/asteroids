export const PROTOCOL_VERSION = 1;
export const MSG_INPUT = 0x01;
export const MSG_SNAPSHOT = 0x02;
export const INPUT_BYTES = 20;
export const MAX_CONTROL_BYTES = 4096;

export const BTN_FIRE = 1 << 0;
export const BTN_LASER = 1 << 1;
export const BTN_PRECISION = 1 << 2;
export const BTN_SHIELD = 1 << 3;

const AXIS_SCALE = 32767;
const MAX_NORM = 1.02;

function quantiseAxis(value) {
    const n = Number(value) || 0;
    if (!Number.isFinite(n)) return 0;
    const clamped = Math.max(-1, Math.min(1, n));
    return Math.round(clamped * AXIS_SCALE);
}

export function clampUnitVector(x, y) {
    const vx = Number.isFinite(x) ? x : 0;
    const vy = Number.isFinite(y) ? y : 0;
    const norm = Math.hypot(vx, vy);
    if (norm <= 1) return [vx, vy];
    return [vx / norm, vy / norm];
}

export function encodeInput({
    seq = 1,
    tick = 0,
    stickX = 0,
    stickY = 0,
    aimX = 0,
    aimY = 0,
    firePressed = false,
    laser = false,
    precision = false,
    shield = false,
} = {}) {
    const [sx, sy] = clampUnitVector(stickX, stickY);
    const [ax, ay] = clampUnitVector(aimX, aimY);
    const out = new Uint8Array(INPUT_BYTES);
    const view = new DataView(out.buffer);
    let buttons = 0;
    if (firePressed) buttons |= BTN_FIRE;
    if (laser) buttons |= BTN_LASER;
    if (precision) buttons |= BTN_PRECISION;
    if (shield) buttons |= BTN_SHIELD;
    out[0] = MSG_INPUT;
    out[1] = PROTOCOL_VERSION;
    out[2] = buttons;
    out[3] = 0;
    view.setUint32(4, seq >>> 0, true);
    view.setUint32(8, tick >>> 0, true);
    view.setInt16(12, quantiseAxis(sx), true);
    view.setInt16(14, quantiseAxis(sy), true);
    view.setInt16(16, quantiseAxis(ax), true);
    view.setInt16(18, quantiseAxis(ay), true);
    return out;
}

export function decodeInput(input) {
    const bytes =
        input instanceof Uint8Array
            ? input
            : input instanceof ArrayBuffer
              ? new Uint8Array(input)
              : null;
    if (!bytes || bytes.byteLength !== INPUT_BYTES) {
        throw new RangeError(`Expected ${INPUT_BYTES}-byte input frame`);
    }
    if (bytes[0] !== MSG_INPUT || bytes[1] !== PROTOCOL_VERSION) {
        throw new RangeError(`Invalid input header: ${bytes[0]}/${bytes[1]}`);
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const buttons = bytes[2];
    if (buttons & ~0x0f) throw new RangeError('Unknown button bits');
    const seq = view.getUint32(4, true);
    const tick = view.getUint32(8, true);
    const stickX = view.getInt16(12, true) / AXIS_SCALE;
    const stickY = view.getInt16(14, true) / AXIS_SCALE;
    const aimX = view.getInt16(16, true) / AXIS_SCALE;
    const aimY = view.getInt16(18, true) / AXIS_SCALE;
    if (
        !Number.isFinite(stickX) ||
        !Number.isFinite(stickY) ||
        !Number.isFinite(aimX) ||
        !Number.isFinite(aimY)
    ) {
        throw new RangeError('Non-finite input axis');
    }
    if (Math.hypot(stickX, stickY) > MAX_NORM || Math.hypot(aimX, aimY) > MAX_NORM) {
        throw new RangeError('Input vector exceeds unit disc');
    }
    return {
        seq,
        tick,
        stickX,
        stickY,
        aimX,
        aimY,
        firePressed: !!(buttons & BTN_FIRE),
        laser: !!(buttons & BTN_LASER),
        precision: !!(buttons & BTN_PRECISION),
        shield: !!(buttons & BTN_SHIELD),
    };
}

const VALID_PAINTS = new Set(['cobalt', 'crimson', 'amber', 'emerald', 'violet', 'ivory']);
const CONTROL_TYPES = new Set([
    'hello',
    'create_room',
    'join_room',
    'reconnect',
    'lobby_update',
    'start_run',
    'pause',
    'resume',
    'upgrade_buy',
    'upgrade_reroll',
    'upgrade_ready',
    'ping',
    'pong',
    'close_room',
    'kick',
    'return_lobby',
]);

function intInRange(value, min, max, name) {
    if (!Number.isInteger(value) || value < min || value > max) {
        throw new RangeError(`Invalid ${name}`);
    }
    return value;
}

function validateInitials(value) {
    if (typeof value !== 'string' || !/^[A-Z0-9]{1,3}$/.test(value)) {
        throw new RangeError('Initials must be 1-3 uppercase letters/digits');
    }
    return value.padEnd(3, ' ').slice(0, 3);
}

function validateLoadout(raw) {
    if (!raw || typeof raw !== 'object') throw new TypeError('Invalid loadout');
    return {
        ship: intInRange(raw.ship, 0, 5, 'ship'),
        primary: intInRange(raw.primary, 0, 5, 'primary'),
        secondary: intInRange(raw.secondary, 0, 5, 'secondary'),
    };
}

export function parseControl(raw) {
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
    if (text.length > MAX_CONTROL_BYTES) throw new RangeError('Control frame too large');
    const msg = JSON.parse(text);
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        throw new TypeError('Malformed control message');
    }
    if (!CONTROL_TYPES.has(msg.type)) throw new RangeError(`Unknown control type: ${msg.type}`);

    switch (msg.type) {
        case 'hello': {
            if (typeof msg.buildId !== 'string' || !msg.buildId || msg.buildId.length > 64) {
                throw new TypeError('Missing buildId');
            }
            return {
                type: 'hello',
                version:
                    msg.version === undefined
                        ? PROTOCOL_VERSION
                        : intInRange(msg.version, 1, 99, 'version'),
                buildId: msg.buildId,
            };
        }
        case 'create_room':
            return {
                type: 'create_room',
                initials: msg.initials ? validateInitials(msg.initials) : 'P1 ',
                profile: msg.profile === undefined ? 0 : intInRange(msg.profile, 0, 1, 'profile'),
                loadout: msg.loadout
                    ? validateLoadout(msg.loadout)
                    : { ship: 0, primary: 0, secondary: 0 },
                paint: VALID_PAINTS.has(msg.paint) ? msg.paint : 'cobalt',
            };
        case 'join_room': {
            if (
                typeof msg.code !== 'string' ||
                !/^[A-Z0-9]{4,8}$/.test(msg.code.trim().toUpperCase())
            ) {
                throw new RangeError('Invalid room code');
            }
            return {
                type: 'join_room',
                code: msg.code.trim().toUpperCase(),
                initials: msg.initials ? validateInitials(msg.initials) : 'P2 ',
                profile: msg.profile === undefined ? 0 : intInRange(msg.profile, 0, 1, 'profile'),
                loadout: msg.loadout
                    ? validateLoadout(msg.loadout)
                    : { ship: 0, primary: 0, secondary: 0 },
                paint: VALID_PAINTS.has(msg.paint) ? msg.paint : 'cobalt',
            };
        }
        case 'reconnect': {
            if (
                typeof msg.code !== 'string' ||
                !/^[A-Z0-9]{4,8}$/.test(msg.code.trim().toUpperCase())
            ) {
                throw new RangeError('Invalid room code');
            }
            if (typeof msg.token !== 'string' || !/^[0-9a-f]{32}$/.test(msg.token)) {
                throw new RangeError('Invalid reconnect token');
            }
            return {
                type: 'reconnect',
                code: msg.code.trim().toUpperCase(),
                token: msg.token,
            };
        }
        case 'lobby_update': {
            const out = { type: 'lobby_update' };
            if (msg.ready !== undefined) out.ready = Boolean(msg.ready);
            if (msg.initials !== undefined) out.initials = validateInitials(msg.initials);
            if (msg.profile !== undefined) out.profile = intInRange(msg.profile, 0, 1, 'profile');
            if (msg.loadout !== undefined) out.loadout = validateLoadout(msg.loadout);
            if (msg.paint !== undefined) {
                if (!VALID_PAINTS.has(msg.paint)) throw new RangeError('Invalid paint');
                out.paint = msg.paint;
            }
            if (msg.level !== undefined) out.level = intInRange(msg.level, 0, 12, 'level');
            if (msg.startPrestige !== undefined) {
                out.startPrestige = intInRange(msg.startPrestige, 0, 99, 'startPrestige');
            }
            if (msg.friendlyFire !== undefined) out.friendlyFire = Boolean(msg.friendlyFire);
            return out;
        }
        case 'upgrade_buy':
            return { type: 'upgrade_buy', slot: intInRange(msg.slot, 0, 2, 'slot') };
        case 'ping':
        case 'pong':
            if (typeof msg.t !== 'number' || !Number.isFinite(msg.t)) {
                throw new RangeError('Invalid ping timestamp');
            }
            return { type: msg.type, t: msg.t };
        default:
            return { type: msg.type };
    }
}
