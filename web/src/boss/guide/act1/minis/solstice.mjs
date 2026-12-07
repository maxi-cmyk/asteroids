// The field guide: Solstice (Wave 28 The Rift mini-boss, S10.3).
import { ATTACK, HAZARD, SHOT } from '../../../scene.mjs';

export default {
    kind: 11,
    death: 'Its six Dyson collector petals blow apart and the Quasi-Star singularity implodes in a violet-gold nova.',
    mechanic:
        'A Dyson Sphere around a Quasi-Star. Two orbiting Key-Star siphon nodes shield its shell; breaking either cracks the Dyson petals open for 3.0 s of direct core fire.',
    attacks: [
        {
            id: ATTACK.solsticeSweep,
            name: 'Ecliptic sweep',
            phase: 1,
            at: 1100,
            tell: 'A starlight beam locks from the Dyson aperture, 900 ms',
            text: 'Fires a relativistic beam that sweeps smoothly 25° across the arena.',
            counter: 'Rotate around the sweep and break a Key-Star node.',
            release: ['live', HAZARD.beam],
        },
        {
            id: ATTACK.solsticeBurst,
            name: 'Accretion burst',
            phase: 1,
            at: 1000,
            tell: 'A bright nova star glides to midfield before bursting, 1.15 s',
            text: 'Pops into an eight-pellet starlight ring with one clear safe gap.',
            counter: 'Line up with the gap or shoot the nova down before it bursts.',
            release: ['shot', SHOT.pellet],
        },
    ],
};
