import { ATTACK, HAZARD, SHOT } from '../../scene.mjs';
import { boom } from '../shapes.mjs';
import { warden } from './warden.mjs';

// The Arbiter's voice (nextSteps.md C3.2.5): a courtroom made of brass. A gavel's crack over a
// sub thump, a bell's toll, paper, chain, wax and the verdict's falling drone. Anything it does
// not name falls back to the rift's voice (the Zodiarch's), its region.
const gavel = (v, at = 0, size = 1) => {
    v.noise({ at, dur: 0.06, vol: 0.2 * size, f: 2600, type: 'bandpass' });
    v.tone({ f: 180, to: 50, type: 'sine', at, dur: 0.35, vol: 0.26 * size });
};
const toll = (v, f = 196, at = 0, dur = 2.2) => {
    for (const [m, vol] of [
        [1, 0.1],
        [2.76, 0.04],
        [5.4, 0.025],
    ])
        v.tone({ f: f * m, type: 'sine', at, dur, vol });
};
const page = (v, at = 0) =>
    v.noise({ at, dur: 0.12, vol: 0.06, f: 3000, to: 6000, type: 'highpass' });
const chain = (v, d) => {
    for (let i = 0; i < 6; i++)
        v.tone({
            f: 1700 + ((i * 523) % 900),
            type: 'triangle',
            at: (i * d) / 6,
            dur: 0.05,
            vol: 0.045,
        });
};

const own = {
    sting: (v) => {
        // Three strikes of the gavel, the court rises (a brass swell), then one toll.
        for (let i = 0; i < 3; i++) gavel(v, i * 0.45);
        for (const det of [-7, 0, 7])
            v.tone({
                f: 98,
                to: 147,
                type: 'sawtooth',
                at: 1.3,
                dur: 1.4,
                vol: 0.05,
                detune: det * 6,
                env: 'swell',
            });
        toll(v, 147, 2.6, 2.4);
    },
    charge: {
        // The gavel rising: a creak of brass under a rising whine, the strike at the end.
        [ATTACK.arStrike]: (v, d) => {
            v.noise({ dur: d, vol: 0.05, f: 150, to: 500, type: 'bandpass', env: 'swell' });
            v.tone({ f: 300, to: 700, type: 'square', dur: d, vol: 0.03, env: 'swell' });
            gavel(v, d);
        },
        // Each mask draws breath in turn: low (Wrath), cold (Law), sweet (Mercy).
        [ATTACK.arVolley]: (v, d) => {
            for (const [i, f] of [110, 440, 660].entries())
                v.tone({
                    f,
                    to: f * 1.5,
                    type: 'triangle',
                    at: (i * d) / 3,
                    dur: d / 3,
                    vol: 0.06,
                    env: 'swell',
                });
        },
        // The scales: a long brass groan as the pans tip.
        [ATTACK.arWeigh]: (v, d) => {
            v.tone({ f: 90, to: 60, type: 'sawtooth', dur: d * 2, vol: 0.07, env: 'pulse' });
            v.tone({ f: 40, to: 32, type: 'sine', dur: d * 2, vol: 0.2, env: 'pulse' });
        },
        // The halo turning: a ring of small bells.
        [ATTACK.arSpokes]: (v, d) => {
            for (let i = 0; i < 10; i++)
                v.tone({
                    f: 1320 * 2 ** ((i % 5) / 12),
                    type: 'sine',
                    at: (i * d) / 10,
                    dur: 0.3,
                    vol: 0.03,
                });
        },
        // Words written in light: pages turning.
        [ATTACK.arLines]: (v, d) => {
            for (let i = 0; i < 4; i++) page(v, (i * d) / 4);
        },
        // Phase 3's heads.
        [ATTACK.arCharge]: (v, d) => {
            v.noise({ dur: d, vol: 0.08, f: 400, to: 3000, type: 'bandpass', env: 'swell' });
            v.tone({ f: 80, to: 160, type: 'sawtooth', dur: d, vol: 0.07, env: 'swell' });
        },
        [ATTACK.arFlames]: (v, d) =>
            v.noise({ dur: d, vol: 0.08, f: 300, to: 1500, type: 'bandpass', env: 'swell' }),
        [ATTACK.arLawcell]: (v, d) => {
            v.tone({ f: 880, to: 1320, type: 'square', dur: d, vol: 0.03, env: 'swell' });
            chain(v, d);
        },
        [ATTACK.arLawbeam]: (v, d) =>
            v.tone({ f: 500, to: 1500, type: 'sawtooth', dur: d, vol: 0.05, env: 'swell' }),
        [ATTACK.arCurtain]: (v, d) => {
            for (const f of [523, 659, 784])
                v.tone({
                    f,
                    type: 'sine',
                    dur: d,
                    vol: 0.04,
                    env: 'swell',
                    vib: { rate: 5, depth: 6 },
                });
        },
        // Seals stamped down: wax pressed, then the stamp.
        [ATTACK.arStamp]: (v, d) => {
            v.tone({ f: 200, to: 120, type: 'sine', dur: d, vol: 0.06, env: 'swell' });
            gavel(v, d, 0.8);
        },
        // A juror woken (one id per seat): the Law mask's beam, a rising chime, one pitch
        // per seat.
        ...Object.fromEntries(
            Array.from({ length: 10 }, (_, seat) => [
                ATTACK.arJuror + seat,
                (v, d) => {
                    const f = 660 * 2 ** (seat / 12);
                    v.tone({ f, to: f * 1.5, type: 'sine', dur: d, vol: 0.05, env: 'swell' });
                    v.noise({ dur: d, vol: 0.02, f: 7000, type: 'highpass', env: 'swell' });
                },
            ]),
        ),
    },
    live: {
        // Walls and lanes (chains, bars, sentence lanes, crescents): a chain pulled taut.
        [HAZARD.lane]: (v) => {
            chain(v, 0.3);
            v.tone({ f: 160, to: 90, type: 'sawtooth', dur: 0.3, vol: 0.05 });
        },
        [HAZARD.beam]: (v) => v.tone({ f: 900, to: 450, type: 'sawtooth', dur: 0.6, vol: 0.06 }),
        // The bell's rings and the gavel's shock ring: a toll.
        [HAZARD.ring]: (v) => toll(v, 220, 0, 1.4),
        [HAZARD.pool]: (v) => gavel(v, 0, 0.7),
        // The verdict's void (and the scales' pull): a drone falling away.
        [HAZARD.pull]: (v) => {
            v.tone({ f: 55, to: 27, type: 'sine', dur: 1.8, vol: 0.3, env: 'pulse' });
            v.tone({ f: 220, to: 110, type: 'sawtooth', dur: 1.8, vol: 0.04, env: 'pulse' });
        },
    },
    shot: {
        ...warden.shot,
        [SHOT.coin]: (v) => {
            v.tone({ f: 2400, type: 'square', dur: 0.04, vol: 0.04 });
            v.tone({ f: 3200, type: 'square', at: 0.05, dur: 0.06, vol: 0.03 });
        },
        [SHOT.letter]: (v) => page(v),
        [SHOT.ink]: (v) => v.tone({ f: 500, to: 250, type: 'sine', dur: 0.08, vol: 0.05 }),
    },
    // A juror's seal key or a wax seal breaking: cracking wax and a small toll.
    part: (v) => {
        v.noise({ dur: 0.15, vol: 0.1, f: 1200, to: 400, type: 'bandpass' });
        toll(v, 392, 0.05, 0.8);
    },
    open: (v) => toll(v, 294, 0, 1.2),
    phase: (v) => {
        gavel(v, 0, 1.2);
        v.tone({ f: 70, to: 35, type: 'sine', dur: 1.2, vol: 0.25 });
        toll(v, 110, 0.2, 2);
    },
    hit: (v) => v.tone({ f: 420, to: 260, type: 'triangle', dur: 0.07, vol: 0.06 }),
    defeat: (v) => {
        // The masks crack (three high cracks), the halo rings as it falls, the void folds in,
        // then a last, low toll.
        for (let i = 0; i < 3; i++) {
            v.noise({
                at: 0.35 + i * 0.45,
                dur: 0.1,
                vol: 0.12,
                f: 3000,
                to: 900,
                type: 'bandpass',
            });
            v.tone({
                f: 1400 - i * 300,
                to: 300,
                type: 'sine',
                at: 0.35 + i * 0.45,
                dur: 0.3,
                vol: 0.06,
            });
        }
        toll(v, 330, 1.4, 1.2);
        toll(v, 294, 1.8, 1.2);
        v.tone({ f: 600, to: 40, type: 'sawtooth', at: 1.8, dur: 0.6, vol: 0.08 });
        boom(v, 2.4, 2.3);
        toll(v, 98, 2.4, 2.4);
    },
};

export const arbiter = own;
