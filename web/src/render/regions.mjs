// Presentation-only travel through five-wave regions. The authoritative wave
// number picks the region; nothing here touches spawning, timing, or scoring.
export const WAVES_PER_REGION = 5;
export const CUE_MS = 2200;
export const REDUCED_MS = 200;
// Practice has no waves of its own, so it sits in the third world (Ember orbit).
export const PRACTICE_REGION = 2;

// `gesture` is the planned destination transition from nextSteps 4C.1; a
// gesture whose `ready` flag is false uses the shared crossfade at the same
// duration until it has been visually verified. `fallback` is the flat colour
// shown if a region's art cannot be built.
export const REGIONS = Object.freeze([
    {
        id: 'frontier',
        name: 'Celestial frontier',
        first: 1,
        last: 5,
        fallback: '#0a1226',
        enter: null,
    },
    {
        id: 'violet',
        name: 'Violet orbit',
        first: 6,
        last: 10,
        fallback: '#150f2c',
        enter: { gesture: 'orbital-pass', ms: 550, ready: true },
    },
    {
        id: 'ember',
        name: 'Ember orbit',
        first: 11,
        last: 15,
        fallback: '#2a1220',
        enter: { gesture: 'atmospheric-sweep', ms: 600, ready: true },
    },
    {
        id: 'ruins',
        name: 'Ruined moon',
        first: 16,
        last: 20,
        fallback: '#101426',
        enter: { gesture: 'skyline-emergence', ms: 650, ready: true },
    },
    {
        id: 'lunar',
        name: 'Lunar passage',
        first: 21,
        last: 25,
        fallback: '#0a1830',
        enter: { gesture: 'cloud-clearance', ms: 500, ready: true },
    },
    {
        id: 'rift',
        name: 'Outer rift',
        first: 26,
        last: Infinity,
        fallback: '#0b0716',
        enter: { gesture: 'ring-convergence', ms: 650, ready: true },
    },
]);

// Act 2 deep-space regions (levels 7-12 and Endless odd prestiges), inspired by Hubble
// photography (HP Tau, Veil Nebula, Mystic Mountain, Crab Nebula, Dark Lagoon, Einstein Ring).
export const ACT2_REGIONS = Object.freeze([
    {
        id: 'tauri',
        name: 'Tauri cradle',
        first: 31,
        last: 35,
        fallback: '#081028',
        enter: { gesture: 'fade', ms: 650, ready: true },
    },
    {
        id: 'veil',
        name: 'Veil filament',
        first: 36,
        last: 40,
        fallback: '#0c0620',
        enter: { gesture: 'orbital-pass', ms: 550, ready: true },
    },
    {
        id: 'mystic',
        name: 'Mystic pillar',
        first: 41,
        last: 45,
        fallback: '#0c2434',
        enter: { gesture: 'atmospheric-sweep', ms: 600, ready: true },
    },
    {
        id: 'crab',
        name: 'Crab remnant',
        first: 46,
        last: 50,
        fallback: '#0b1022',
        enter: { gesture: 'skyline-emergence', ms: 650, ready: true },
    },
    {
        id: 'lagoon',
        name: 'Dark lagoon',
        first: 51,
        last: 55,
        fallback: '#120822',
        enter: { gesture: 'cloud-clearance', ms: 500, ready: true },
    },
    {
        id: 'einstein',
        name: 'Einstein ring',
        first: 56,
        last: 60,
        fallback: '#070918',
        enter: { gesture: 'ring-convergence', ms: 650, ready: true },
    },
]);

export const ALL_REGIONS = Object.freeze([...REGIONS, ...ACT2_REGIONS]);

export function regionIndexForWave(wave) {
    const number = Number.isFinite(wave) ? Math.max(1, Math.floor(wave)) : 1;
    const lapWave = ((number - 1) % (REGIONS.length * WAVES_PER_REGION)) + 1;
    return Math.min(REGIONS.length - 1, Math.max(0, Math.floor((lapWave - 1) / WAVES_PER_REGION)));
}
export const regionForWave = (wave) => REGIONS[regionIndexForWave(wave)];
export const allRegionIndexFor = (wave, act = 1) =>
    (act === 2 ? REGIONS.length : 0) + regionIndexForWave(wave);
export const regionForAct = (wave, act = 1) => ALL_REGIONS[allRegionIndexFor(wave, act)];

// Quick settle: hold, overlapping reveal, then rest. Returns 0..1.
export function envelope(t) {
    if (t <= 0.15) return 0;
    if (t >= 0.8) return 1;
    const x = (t - 0.15) / 0.65;
    return x * x * (3 - 2 * x);
}

// Follows the authoritative wave and schedules at most one transition per
// region boundary. `time` is the game's visual clock, which stands still while
// paused, so a frozen transition resumes with its remaining time.
export class RegionTimeline {
    constructor({ reduced = false } = {}) {
        this.reduced = reduced;
        this.reset();
    }
    reset() {
        this.index = 0;
        this.lastWave = 0;
        this.transition = null;
        this.cueUntil = -1;
        this.seen = false;
    }
    // Menu and results show the calm opening scene; practice rests in its own world.
    observe({ wave, time, run, practice = false, act = 1 }) {
        if (!run || practice) {
            this.reset();
            if (run && practice) this.index = PRACTICE_REGION;
            return;
        }
        const target = allRegionIndexFor(wave, act);
        if (!this.seen) {
            this.index = target;
            this.lastWave = wave;
            this.seen = true;
            this.cueUntil = time + CUE_MS;
            return;
        }
        if (target === this.index) {
            this.lastWave = wave;
            return;
        }
        // A later region than the next one, or a lower wave (retry), snaps to the truth —
        // except wrapping forward across a 30-wave prestige boundary (5 -> 0, 5 -> 6, or 11 -> 0).
        const wrapping =
            wave > this.lastWave &&
            ((this.index === REGIONS.length - 1 && (target === 0 || target === REGIONS.length)) ||
                (this.index === ALL_REGIONS.length - 1 && target === 0));
        if ((target === this.index + 1 || wrapping) && !this.transition) {
            const enter = wrapping
                ? { gesture: 'fade', ms: 650, ready: true }
                : ALL_REGIONS[target].enter;
            const ms = this.reduced ? REDUCED_MS : enter.ms;
            const gesture = this.reduced || !enter.ready ? 'fade' : enter.gesture;
            this.transition = { from: this.index, to: target, start: time, ms, gesture };
        } else this.transition = null;
        this.index = target;
        this.lastWave = wave;
        this.cueUntil = time + CUE_MS;
    }
    progress(time) {
        const move = this.transition;
        if (!move) return null;
        const t = (time - move.start) / move.ms;
        if (t >= 1 || t < 0) {
            this.transition = null;
            return null;
        }
        return { ...move, t, e: envelope(t) };
    }
    cue(time) {
        const left = this.cueUntil - time;
        if (!this.seen || left <= 0) return null;
        return { name: ALL_REGIONS[this.index].name, alpha: Math.min(1, left / 400) };
    }
}
