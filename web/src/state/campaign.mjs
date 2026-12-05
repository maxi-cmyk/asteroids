// Campaign progress per local profile (nextSteps.md C1): which levels are open, the stars and
// the best time and score of each cleared level. Stored under its own key and carried in the
// save file (state/save.mjs) like the other records.
import {
    ACT1_LEVELS,
    CAMPAIGN_KEY,
    LEVEL_COUNT,
    STAR_CLEAR,
    emptyProfile,
    endlessForWave,
    floorForWave,
    isLevel,
    normalizeProfile,
    starCount,
    starsEarned,
} from './campaign-data.mjs';
import { furthestWave } from './records.mjs';

export class CampaignProgress {
    // `records` (the personal bests) lets a returning player's earlier runs open levels: see
    // `floorForWave`. What it opens is kept, so resetting the bests later does not lock it again.
    constructor(storage, records = null, { unlockAll = false } = {}) {
        this.storage = storage;
        this.unlockAll = unlockAll;
        this.profiles = [emptyProfile(), emptyProfile()];
        this.saved = true;
        try {
            const data = JSON.parse(storage?.getItem(CAMPAIGN_KEY) || 'null');
            if (data?.version === 1 && Array.isArray(data.profiles) && data.profiles.length === 2)
                this.profiles = data.profiles.map(normalizeProfile);
        } catch {
            /* start empty */
        }
        if (records) this.#fromRecords(records);
    }
    #fromRecords(records) {
        let changed = false;
        this.profiles.forEach((profile, i) => {
            const wave = furthestWave(records, i);
            if (!wave) return;
            const floor = floorForWave(wave);
            if (floor > profile.floor) {
                profile.floor = floor;
                changed = true;
            }
            if (endlessForWave(wave) && !profile.endless) {
                profile.endless = true;
                changed = true;
            }
            const reached = Math.min(99, Math.floor((wave - 1) / 30));
            if (reached > profile.maxPrestige) {
                profile.maxPrestige = reached;
                changed = true;
            }
            const cleared = Math.max(0, reached - 1);
            if (cleared > profile.clearedPrestige) {
                profile.clearedPrestige = cleared;
                changed = true;
            }
        });
        if (changed) this.#write();
    }
    #write() {
        try {
            this.storage?.setItem(
                CAMPAIGN_KEY,
                JSON.stringify({ version: 1, profiles: this.profiles }),
            );
            this.saved = !!this.storage;
        } catch {
            this.saved = false; // kept for this visit
        }
        return this.saved;
    }
    #of(profile) {
        return this.profiles[profile === 1 ? 1 : 0];
    }
    best(profile, level) {
        return this.#of(profile).levels[level] ?? null;
    }
    stars(profile, level) {
        return this.best(profile, level)?.stars ?? 0;
    }
    cleared(profile, level) {
        return !!(this.stars(profile, level) & STAR_CLEAR);
    }
    // Level 1 is always open; each clear opens the next; a returning player's floor opens more.
    isOpen(profile, level) {
        if (!isLevel(level)) return false;
        if (this.unlockAll) return true;
        return level === 1 || level <= this.#of(profile).floor || this.cleared(profile, level - 1);
    }
    openLevels(profile) {
        let n = 0;
        while (n < LEVEL_COUNT && this.isOpen(profile, n + 1)) n++;
        return n;
    }
    // Endless opens when level 6 is cleared (Act 1 finished), or from an earlier wave-30 run.
    endlessOpen(profile) {
        if (this.unlockAll) return true;
        return this.#of(profile).endless || this.cleared(profile, ACT1_LEVELS);
    }
    // Highest prestige start unlocked (0..N); dev mode unlocks P0–P9 immediately.
    maxStartPrestige(profile) {
        const stored = this.#of(profile).maxPrestige ?? 0;
        return this.unlockAll ? Math.max(9, stored) : stored;
    }
    // Co-op offers the lower of the two profiles' unlocked prestige start levels.
    maxStartPrestigeFor(profiles) {
        return Math.min(...profiles.map((p) => this.maxStartPrestige(p)));
    }
    highestPrestige(profile) {
        return this.#of(profile).maxPrestige ?? 0;
    }
    clearedPrestige(profile) {
        return this.#of(profile).clearedPrestige ?? 0;
    }
    lastStartPrestige(profile) {
        const max = this.maxStartPrestige(profile);
        return Math.max(0, Math.min(max, this.#of(profile).lastStartPrestige ?? 0));
    }
    setLastStartPrestige(profile, level) {
        const clamped = Math.max(
            0,
            Math.min(this.maxStartPrestige(profile), Math.floor(Number(level) || 0)),
        );
        this.#of(profile).lastStartPrestige = clamped;
        return this.#write();
    }
    // Called after a real Endless run (never practice or demo): clearing wave 30*N
    // (reaching wave 30*N + 1) unlocks starting at Prestige N.
    recordEndlessWave(profile, highestWave) {
        if (!Number.isFinite(highestWave) || highestWave < 31) return false;
        const p = this.#of(profile);
        const reached = Math.min(99, Math.floor((Math.floor(highestWave) - 1) / 30));
        const cleared = Math.max(0, reached - 1);
        let changed = false;
        if (reached > p.maxPrestige) {
            p.maxPrestige = reached;
            changed = true;
        }
        if (cleared > p.clearedPrestige) {
            p.clearedPrestige = cleared;
            changed = true;
        }
        if (changed) this.#write();
        return changed;
    }
    act1Done(profile) {
        return this.cleared(profile, ACT1_LEVELS);
    }
    act2Done(profile) {
        return this.cleared(profile, LEVEL_COUNT);
    }
    totalStars(profile) {
        let n = 0;
        for (let level = 1; level <= LEVEL_COUNT; level++)
            n += starCount(this.stars(profile, level));
        return n;
    }
    // Records one pilot's run of a level: `outcome` is { cleared, timeMs, score, livesRemaining }.
    // A level that was not cleared changes nothing. Returns what the run earned and improved.
    record(profile, level, outcome) {
        const earned = isLevel(level) ? starsEarned(outcome, level) : 0;
        const result = { level, cleared: !!(earned & STAR_CLEAR), stars: earned, newStars: 0 };
        if (!result.cleared) return result;
        const entry = this.#of(profile).levels[level];
        const before = entry?.stars ?? 0;
        result.newStars = earned & ~before;
        result.firstClear = !(before & STAR_CLEAR);
        result.betterTime = outcome.timeMs > 0 && (!entry?.bestMs || outcome.timeMs < entry.bestMs);
        result.betterScore = outcome.score > (entry?.bestScore ?? 0);
        this.#of(profile).levels[level] = {
            stars: before | earned,
            bestMs: result.betterTime ? outcome.timeMs : (entry?.bestMs ?? 0),
            bestScore: result.betterScore ? outcome.score : (entry?.bestScore ?? 0),
        };
        result.saved = this.#write();
        return result;
    }
    // Reset measured bests without revoking earned stars, level access or Endless.
    resetBests(profile) {
        for (const entry of Object.values(this.#of(profile).levels)) {
            entry.bestMs = 0;
            entry.bestScore = 0;
        }
        return this.save();
    }
    save() {
        return this.#write();
    }
    reset() {
        this.profiles = [emptyProfile(), emptyProfile()];
    }
}
