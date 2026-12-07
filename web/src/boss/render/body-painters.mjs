import { warden } from '../act1/bosses/zodiarch/painter.mjs';
import { lensimp } from '../act1/bosses/ninefold/painter.mjs';
import { sentinel } from '../act1/bosses/sentinel/painter.mjs';
import { ringwarden } from '../act1/bosses/ringwarden/painter.mjs';
import { bastion } from '../act1/bosses/bastion/painter.mjs';
import { tidecaller, moonjelly } from '../act1/bosses/tidecaller/painter.mjs';
import { picket, shardling, kindle, gunnery, solstice } from '../act1/minis/shared/painter.mjs';
import { ACT2_PAINTERS } from '../act2/painters.mjs';

// One painter per boss kind (the index is the engine's BossKind). Each receives `b`:
//   ctx, art, scene, time     what to draw onto, from, and when
//   state, aux, parts         the decoded boss state, its 16 floats and its sub-targets
//   A                         this kind's named aux slots (KINDS[kind].aux)
//   x, y, alpha, flash        position, entrance fade and damage flash
//   frame(key, extra)         draws the body sprite `key` from the boss's own sheet
//   overlay(key)              draws the damage-state overlay for the current damage level

// Indexed by BossKind: six bosses, then their six minis.
export const BODY_PAINTERS = [
    sentinel,
    ringwarden,
    lensimp,
    bastion,
    tidecaller,
    warden,
    picket,
    shardling,
    kindle,
    gunnery,
    moonjelly,
    solstice,
    ...ACT2_PAINTERS,
];
