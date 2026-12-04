// Separate top-five leaderboards per starting prestige level (P1, P2, ...).
// Starting at Prestige 0 keeps using the legacy top-five score tables unchanged,
// so existing saves and boards need zero migration and higher starting multipliers
// never crowd out P0 scores.
export const PRESTIGE_SCORES_KEY = 'asteroids.web.prestige-scores-v1';
export const PRESTIGE_SCORE_MAX = 0xffffffff;
const SLOTS = 5;
const BOARDS = ['solo', 'coopOff', 'coopOn'];

const emptyData = () => ({ version: 1, solo: {}, coopOff: {}, coopOn: {} });

function sanitizeEntries(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw
        .filter(
            (e) =>
                e &&
                typeof e === 'object' &&
                /^[A-Z]{3}$/.test(e.initials) &&
                Number.isSafeInteger(e.score) &&
                e.score >= 1 &&
                e.score <= PRESTIGE_SCORE_MAX,
        )
        .map((e) => ({ initials: e.initials, score: e.score }))
        .filter((e) => {
            const key = `${e.initials}:${e.score}`;
            return !seen.has(key) && seen.add(key);
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, SLOTS);
}

export function sanitizePrestigeBoards(raw) {
    const out = emptyData();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const board of BOARDS) {
        const src = raw[board];
        if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
        for (const [key, list] of Object.entries(src)) {
            const level = Number(key);
            if (!Number.isInteger(level) || level < 1 || level > 99) continue;
            const entries = sanitizeEntries(list);
            if (entries.length) out[board][String(level)] = entries;
        }
    }
    return out;
}

export function mergePrestigeBoards(a, b) {
    const x = sanitizePrestigeBoards(a),
        y = sanitizePrestigeBoards(b);
    const out = emptyData();
    for (const board of BOARDS) {
        const keys = new Set([...Object.keys(x[board]), ...Object.keys(y[board])]);
        for (const key of keys) {
            const merged = sanitizeEntries([...(x[board][key] ?? []), ...(y[board][key] ?? [])]);
            if (merged.length) out[board][key] = merged;
        }
    }
    return out;
}

export class PrestigeBoards {
    constructor(storage) {
        this.storage = storage;
        this.data = emptyData();
        this.status = storage
            ? 'Prestige boards saved in this browser.'
            : 'Storage unavailable; scores last for this visit.';
        try {
            const raw = JSON.parse(storage?.getItem(PRESTIGE_SCORES_KEY) || 'null');
            if (raw?.version === 1) this.data = sanitizePrestigeBoards(raw);
        } catch {
            this.data = emptyData();
        }
    }
    entries(board, startPrestige) {
        if (!BOARDS.includes(board) || !Number.isInteger(startPrestige) || startPrestige < 1)
            return [];
        return this.data[board][String(startPrestige)] ?? [];
    }
    levels(board) {
        if (!BOARDS.includes(board)) return [];
        return Object.keys(this.data[board])
            .map(Number)
            .sort((a, b) => a - b);
    }
    qualifies(board, startPrestige, score) {
        if (
            !BOARDS.includes(board) ||
            !Number.isInteger(startPrestige) ||
            startPrestige < 1 ||
            !Number.isSafeInteger(score) ||
            score < 1
        )
            return false;
        const list = this.entries(board, startPrestige);
        return list.length < SLOTS || score > list[list.length - 1].score;
    }
    record(board, startPrestige, score, initials = 'PIL') {
        if (!this.qualifies(board, startPrestige, score)) return -1;
        const clean = /^[A-Z]{3}$/.test(initials) ? initials : 'PIL';
        const clamped = Math.min(PRESTIGE_SCORE_MAX, Math.floor(score));
        const next = [...this.entries(board, startPrestige), { initials: clean, score: clamped }]
            .sort((a, b) => b.score - a.score)
            .slice(0, SLOTS);
        this.data[board][String(startPrestige)] = next;
        this.save();
        return next.findIndex((e) => e.initials === clean && e.score === clamped);
    }
    save() {
        try {
            if (!this.storage) throw new Error('No storage');
            this.storage.setItem(PRESTIGE_SCORES_KEY, JSON.stringify(this.data));
            this.status = 'Prestige boards saved in this browser.';
            return true;
        } catch {
            this.status = 'Could not save prestige board; scores last for this visit.';
            return false;
        }
    }
    reset() {
        this.data = emptyData();
        return this.save();
    }
}
