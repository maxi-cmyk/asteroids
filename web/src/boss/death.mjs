// A death sequence of its own for every boss and mini-boss. Each one plays from a
// frozen copy of the last frame the boss was alive (`snap`), so it can reuse the
// live sprites, layers and sub-targets. All of it is presentation: a pure function
// of the snapshot and the age in visual milliseconds, so pausing freezes it.
//
//   Sentinel      plates blast off, the bare eye overloads
//   Ringwarden    blades shear away one by one, the core implodes, then shatters
//   Cinderforge   doors blow off, arms fall away, the kiln splits on a column of fire, embers rain
//   Bastion       chain explosions walk nose to stern, the engines blow off, the hull breaks in two
//   Tidecaller    the bell deflates and dissolves into bubbles
//   Zodiarch      bursts into stars segment by segment from the tail, then the pearl goes nova
//   Picket        splits top and bottom      Shardling   blades spin off, core pops
//   Cinderling    cracks and vents fire      Gunnery     bursts along the hull, snaps in two
//   Moonjelly     dissolves in bubbles       Ninefold    sheds its tails, then dissolves
import { KINDS, bossState } from './scene.mjs';
import { SCRIPTS as frontier } from './death/act1/frontier.mjs';
import { SCRIPTS as violet } from './death/act1/violet.mjs';
import { SCRIPTS as ember } from './death/act1/ember.mjs';
import { SCRIPTS as ruins } from './death/act1/ruins.mjs';
import { SCRIPTS as lunar } from './death/act1/lunar.mjs';
import { SCRIPTS as rift } from './death/act1/rift.mjs';
import { ACT2_DEATH_MS, ACT2_DEATH_SCRIPTS } from './act2/death.mjs';

export const DEATH_MS = [
    2400,
    2400,
    2800,
    3000,
    2600,
    3000,
    1500,
    1500,
    1700,
    1700,
    1500,
    2200,
    ...ACT2_DEATH_MS,
];
export const deathMs = (kind) => DEATH_MS[kind] ?? 2000;

// One script per kind, indexed by BossKind (Act 1 0-11, Act 2 12-23).
const SCRIPTS = {
    ...frontier,
    ...violet,
    ...ember,
    ...ruins,
    ...lunar,
    ...rift,
    ...ACT2_DEATH_SCRIPTS,
};

// Draws one boss's death. `finale` is {x, y, time, kind, snap}; returns false when the
// art for it has not loaded, so the caller can fall back to the plain blast.
export function drawDeath(ctx, art, finale, time, { reduced = false } = {}) {
    const kind = finale.kind,
        info = KINDS[kind],
        script = SCRIPTS[kind];
    const sheet = info?.sheet || info?.region;
    if (!script || !finale.snap || !art.ready(sheet)) return false;
    const d = {
        ctx,
        art,
        kind,
        snap: finale.snap,
        state: bossState(finale.snap),
        x: finale.x,
        y: finale.y,
        age: time - finale.time,
        sheet,
        reduced,
    };
    if (d.age < 0 || d.age > deathMs(kind)) return true;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    script(d);
    ctx.restore();
    return true;
}
