// The field guide: Kindle (Wave 13 Ember Wastes mini-boss, S10.2).
import { ATTACK, HAZARD } from '../../../scene.mjs';

export default {
    kind: 8,
    death: 'Its three basalt plates fly outward, then the molten heart swells and bursts into embers.',
    mechanic:
        'Three orbiting basalt plates shield its molten heart. After every attack the plates flare outward for 2.2 s, leaving the core bare.',
    attacks: [
        {
            id: ATTACK.kindleLob,
            name: 'Magma lob',
            phase: 1,
            at: 900,
            tell: 'Glowing ring on the floor as a molten glob arcs overhead, 1.2 s',
            text: 'Lobs a molten glob that leaves a burning lava pool (which cools into scorch). Shooting the glob splits it into embers and cancels the pool.',
            counter: 'Move off the ring or shoot the glob down, then punish the open heart.',
            release: ['live', HAZARD.pool],
        },
        {
            id: ATTACK.kindleDash,
            name: 'Ember dash',
            phase: 1,
            at: 1000,
            tell: 'Horizontal blazing lane locks across your row, 900 ms',
            text: 'Surges through the lane, scattering four glowing embers.',
            counter: 'Step off the lane and shoot the exposed heart right after.',
            release: ['live', HAZARD.lane],
        },
    ],
};
