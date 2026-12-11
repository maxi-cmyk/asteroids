// Per-profile achievement persistence (nextSteps.md C4).
// Versioned JSON under `asteroids.web.achievements-v1`, integrated into save.mjs.
import { ACHIEVEMENTS, VALID_COUNTERS, VALID_UNLOCK_KEYS, tierKey } from './list.mjs';

export const ACHIEVEMENTS_KEY = 'asteroids.web.achievements-v1';
export const ACHIEVEMENTS_VERSION = 1;

export const emptyAchievementProfile = () => ({ earned: {}, counters: {} });

export function normalizeAchievementProfile(raw) {
    const out = emptyAchievementProfile();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    if (raw.earned && typeof raw.earned === 'object' && !Array.isArray(raw.earned)) {
        for (const [k, v] of Object.entries(raw.earned)) {
            if (VALID_UNLOCK_KEYS.has(k) && typeof v === 'string' && v.length >= 10)
                out.earned[k] = v;
        }
    }
    if (raw.counters && typeof raw.counters === 'object' && !Array.isArray(raw.counters)) {
        for (const [k, v] of Object.entries(raw.counters)) {
            if (VALID_COUNTERS.has(k) && Number.isFinite(v) && v >= 0)
                out.counters[k] = Math.floor(v);
        }
    }
    return out;
}

// Progress only grows: keep earliest unlock date and Math.max of counters (never sum).
export function mergeAchievementProfiles(a, b) {
    const x = normalizeAchievementProfile(a);
    const y = normalizeAchievementProfile(b);
    const earned = { ...x.earned };
    for (const [k, date] of Object.entries(y.earned)) {
        if (!earned[k] || date < earned[k]) earned[k] = date;
    }
    const counters = { ...x.counters };
    for (const [k, val] of Object.entries(y.counters)) {
        counters[k] = Math.max(counters[k] || 0, val);
    }
    return { earned, counters };
}

export class AchievementStore {
    constructor(storage) {
        this.storage = storage;
        this.profiles = [emptyAchievementProfile(), emptyAchievementProfile()];
        this.load();
    }
    load() {
        try {
            const raw = JSON.parse(this.storage?.getItem(ACHIEVEMENTS_KEY) || 'null');
            this.profiles = [0, 1].map((i) => normalizeAchievementProfile(raw?.profiles?.[i]));
        } catch {
            this.profiles = [emptyAchievementProfile(), emptyAchievementProfile()];
        }
    }
    save() {
        try {
            this.storage?.setItem(
                ACHIEVEMENTS_KEY,
                JSON.stringify({ version: ACHIEVEMENTS_VERSION, profiles: this.profiles }),
            );
            return true;
        } catch {
            return false;
        }
    }
    profile(index) {
        return this.profiles[index === 1 ? 1 : 0];
    }
    grant(profileIndex, key, when = new Date().toISOString()) {
        if (!VALID_UNLOCK_KEYS.has(key)) return false;
        const p = this.profile(profileIndex);
        if (p.earned[key]) return false;
        p.earned[key] = when;
        this.save();
        return true;
    }
    /** Sets counter to `Math.max(current, value)` and grants any crossed tiers. */
    raiseCounter(profileIndex, counter, value, when = new Date().toISOString()) {
        if (!VALID_COUNTERS.has(counter) || !Number.isFinite(value)) return [];
        const p = this.profile(profileIndex);
        const next = Math.max(p.counters[counter] || 0, Math.floor(value));
        const changed = next !== (p.counters[counter] || 0);
        p.counters[counter] = next;
        const unlocked = this.#checkTiers(p, counter, next, when);
        if (changed || unlocked.length) this.save();
        return unlocked;
    }
    /** Adds `delta` to a cumulative counter and grants any crossed tiers. */
    addCounter(profileIndex, counter, delta, when = new Date().toISOString()) {
        if (!VALID_COUNTERS.has(counter) || !Number.isFinite(delta) || delta <= 0) return [];
        const p = this.profile(profileIndex);
        const next = (p.counters[counter] || 0) + Math.floor(delta);
        p.counters[counter] = next;
        const unlocked = this.#checkTiers(p, counter, next, when);
        this.save();
        return unlocked;
    }
    #checkTiers(profile, counter, value, when) {
        const newly = [];
        for (const def of ACHIEVEMENTS) {
            if (def.counter !== counter || !def.tiers) continue;
            def.tiers.forEach((target, idx) => {
                const key = tierKey(def.id, idx);
                if (value >= target && !profile.earned[key]) {
                    profile.earned[key] = when;
                    newly.push(key);
                }
            });
        }
        return newly;
    }
    reset(profileIndex) {
        this.profiles[profileIndex === 1 ? 1 : 0] = emptyAchievementProfile();
        this.save();
    }
    clear() {
        this.profiles = [emptyAchievementProfile(), emptyAchievementProfile()];
        this.save();
    }
    earnedCount(profileIndex) {
        return Object.keys(this.profile(profileIndex).earned).length;
    }
}
