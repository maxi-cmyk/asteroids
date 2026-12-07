// The field guide to every boss attack: what it looks like, what warns of it, how
// to beat it, and when the attack gallery should photograph it. One source for the
// gallery page and the checks that every engine attack is documented.
// Each boss has its own file in guide/ (nextSteps.md R7 M6); this list keeps the
// engine's kind order.

import sentinel from './guide/act1/bosses/sentinel.mjs';
import ringwarden from './guide/act1/bosses/ringwarden.mjs';
import bastion from './guide/act1/bosses/bastion.mjs';
import tidecaller from './guide/act1/bosses/tidecaller.mjs';
import zodiarch from './guide/act1/bosses/zodiarch.mjs';
import picket from './guide/act1/minis/picket.mjs';
import shardling from './guide/act1/minis/shardling.mjs';
import kindle from './guide/act1/minis/kindle.mjs';
import gunnery from './guide/act1/minis/gunnery.mjs';
import moonjelly from './guide/act1/minis/moonjelly.mjs';
import solstice from './guide/act1/minis/solstice.mjs';
import ninefold from './guide/act1/bosses/ninefold.mjs';
import { ACT2_GUIDE } from './act2/guide.mjs';

// `phase` is the first phase an attack appears in (the gallery starts there);
// `at` is the moment into the attack to capture, in ms; `release` is the sound
// played when it lands: ['live', hazard kind] or ['shot', shot family].
export const GUIDE = [
    sentinel,
    ringwarden,
    ninefold,
    bastion,
    tidecaller,
    zodiarch,
    picket,
    shardling,
    kindle,
    gunnery,
    moonjelly,
    solstice,
    ...ACT2_GUIDE,
];
