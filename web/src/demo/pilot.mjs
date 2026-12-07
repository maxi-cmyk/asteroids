import { PRIMARIES, SECONDARIES } from '../ship/catalogue.mjs';
// The autopilot for the Home demo. It flies a real run: it reads the scene the renderer reads,
// dodges rocks, shoots them, fights every boss with the same steering the boss tests use
// (boss-pilot.mjs), picks up power-ups and spends the shield and laser, and feeds the engine the
// inputs a person would. Nothing here touches the engine's state; it only returns inputs.
import { S, BLOCKS } from '../runtime/scene-layout.mjs';
import { bossHazards, bossParts, bossShots, bossState } from '../boss/scene.mjs';
import { BossPilot } from './boss-pilot.mjs';

const SHIP = 7,
    WIDTH = 480,
    BULLET_SPEED = 18.75,
    FIRE_EVERY = 6, // ticks between shots: eight a second
    ROCK_MARGIN = 9,
    MUZZLE = 13, // SHIP_BULLET_OFFSET: shots leave the nose, not the centre
    CLAIM_TICKS = 30, // how far ahead a bullet in flight counts as already hitting a rock
    HOME_X = 110,
    LASER_HOLD_TICKS = 40, // the charge takes 0.7 s (35 ticks)
    LASER_MIN_ROCKS = 4,
    LASER_ABORT_DANGER = 120;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export class Pilot {
    constructor(game) {
        this.game = game;
        this.rocks = [];
        this.tick = 0;
        this.laserTicks = 0;
        this.boss = new BossPilot(game, {
            margin: 12,
            extraDanger: (px, py, ahead) => this.rockDanger(px, py, ahead),
            steadyOnlyInDanger: true,
        });
    }
    // Every live solid rock as { x, y, r, vx, vy, kind, hp }, read straight from the scene.
    // Intangible ghost phase rocks (kind 8, state 2 or 3) are skipped cleanly.
    #readRocks(scene) {
        const { at, stride, count } = BLOCKS.ROCKS;
        const exBlock = BLOCKS.ROCK_EXTRA;
        const rocks = [];
        for (let i = 0; i < count; i++) {
            const rock = at + i * stride;
            if (!scene[rock]) continue;
            const ex = exBlock.at + i * exBlock.stride;
            const kind = scene[ex] | 0,
                hp = scene[ex + 1] || 1,
                state = scene[ex + 2] | 0;
            if (kind === 8 && (state === 2 || state === 3)) continue;
            rocks.push({
                x: scene[rock + 1],
                y: scene[rock + 2],
                r: scene[rock + 3],
                vx: scene[rock + 6],
                vy: scene[rock + 7],
                kind,
                hp,
            });
        }
        return rocks;
    }
    // Rocks that a bullet already in flight will hit. Rocks break on one hit, so another shot at
    // one of these is wasted.
    #claimed(scene) {
        const claimed = new Set();
        const custom = !!scene[S.LOADOUT_ENABLED];
        const { at, stride, count } = custom ? BLOCKS.LOADOUT_SHOTS : BLOCKS.BULLETS;
        for (let i = 0; i < count; i++) {
            const b = at + i * stride;
            if (!scene[b]) continue;
            const [bx, by, bvx, bvy] = [
                scene[b + 1],
                scene[b + 2],
                scene[b + (custom ? 8 : 3)],
                scene[b + (custom ? 9 : 4)],
            ];
            for (const rock of this.rocks) {
                if (claimed.has(rock)) continue;
                for (let k = 1; k <= CLAIM_TICKS; k++) {
                    const dx = bx + bvx * k - rock.x - rock.vx * k,
                        dy = by + bvy * k - rock.y - rock.vy * k;
                    if (dx * dx + dy * dy < (rock.r + 1) ** 2) {
                        claimed.add(rock);
                        break;
                    }
                }
            }
        }
        return claimed;
    }
    // The cost of standing at (px, py) `ahead` ticks from now, given where the rocks are heading.
    rockDanger(px, py, ahead) {
        let cost = 0;
        for (const rock of this.rocks) {
            const d = Math.hypot(rock.x + rock.vx * ahead - px, rock.y + rock.vy * ahead - py);
            const reach = rock.r + SHIP + ROCK_MARGIN;
            if (d < reach) cost += (500 * (reach - d)) / reach + 150;
        }
        return cost;
    }
    // The rock worth shooting next: the closest ahead of the ship, nearer lanes first, skipping
    // rocks a bullet is already on its way to.
    #rockTarget(sx, sy, claimed) {
        let best = null,
            bestScore = Infinity;
        for (const rock of this.rocks) {
            if (rock.kind === 10) continue; // mine burst pellets are not shootable
            if (rock.x < sx + 14 || rock.x > WIDTH || (rock.hp <= 1 && claimed.has(rock))) continue;
            // Prioritize homing missiles (2) and pulsing mines (5) slightly ahead of normal rocks.
            const urgency = rock.kind === 2 ? -90 : rock.kind === 5 ? -50 : 0;
            const score = rock.x - sx + Math.abs(rock.y - sy) * 0.6 + urgency;
            if (score < bestScore) {
                best = rock;
                bestScore = score;
            }
        }
        if (!best) return null;
        // Bullets are quick, but a rock still drifts a little while one is in flight (which
        // starts at the muzzle, not the ship's centre).
        const flight =
            Math.max(0, Math.hypot(best.x - sx, best.y - sy) - MUZZLE) /
            (this.bulletSpeed || BULLET_SPEED);
        return { x: best.x + best.vx * flight, y: best.y + best.vy * flight };
    }
    // The inputs for this tick, as Runtime.step takes them.
    decide(scene) {
        this.tick++;
        const primary = scene[S.LOADOUT_ENABLED] ? PRIMARIES[scene[S.PRIMARY_TYPE]] : null;
        this.bulletSpeed = primary?.speed || BULLET_SPEED;
        const fireEvery = primary ? Math.ceil(primary.interval / 20) : FIRE_EVERY;
        const sx = scene[S.SHIP_X],
            sy = scene[S.SHIP_Y];
        this.rocks = this.#readRocks(scene);
        const state = bossState(scene);
        let shots = [],
            hazards = [],
            body = [],
            target = null;
        if (state.active) {
            shots = bossShots(scene);
            hazards = bossHazards(scene);
            body = this.boss.body();
            target = this.boss.target(scene, state, bossParts(scene));
        }
        const rockTarget = this.#rockTarget(sx, sy, this.#claimed(scene));
        target ??= rockTarget;
        // Stand back from the action at the target's height, or go and fetch a power-up.
        // With nothing to aim at (between waves, or every rock already claimed) it idles in a slow
        // loop over the left of the field, so the demo never looks frozen.
        const idle = this.tick * 0.012;
        // A boss target off the top or bottom of the field (the Bastion's last engine when it
        // sits low) is not chased: bosses follow your row, so holding mid-field brings it back.
        const offField = target && (target.y < 12 || target.y > 258);
        let home = target
            ? { x: HOME_X, y: offField ? 135 : clamp(target.homeY ?? target.y, 40, 230) }
            : { x: HOME_X + Math.sin(idle) * 50, y: 135 + Math.sin(idle * 1.7) * 60 };
        if (scene[S.PICKUP_ACTIVE] && scene[S.PICKUP_X] < WIDTH - 40)
            home = { x: scene[S.PICKUP_X], y: scene[S.PICKUP_Y] };
        const move = this.boss.steer(scene, { shots, hazards, body }, home);

        let aimX = 1,
            aimY = 0,
            fire = false;
        if (target) {
            const ax = target.x - sx,
                ay = target.y - sy,
                length = Math.hypot(ax, ay) || 1;
            aimX = ax / length;
            aimY = ay / length;
            // A boss target is shot on rhythm; a rock target only while it is unclaimed, which
            // #rockTarget already guarantees.
            fire = this.tick % fireEvery === 0 && length < WIDTH + 40;
        }
        // The laser: when it is ready and rocks are bunched up, hold the trigger through the
        // charge; let go if the way gets dangerous (charging blocks the gun).
        const charging = scene[S.CHARGING] > 0;
        if (!this.laserTicks && !charging) {
            const ability = scene[S.LOADOUT_ENABLED] ? SECONDARIES[scene[S.SECONDARY_TYPE]] : null;
            const distance = target ? Math.hypot(target.x - sx, target.y - sy) : Infinity;
            const shortRange = ability && ability.id === 'nova-pulse';
            const bossOpportunity = !!ability && !!target && (!shortRange || distance < 85);
            const ready = scene[S.LASER_COOLDOWN_MS] === 0 && (!state.active || bossOpportunity);
            const ahead = this.rocks.filter((rock) => rock.x > sx + 40 && rock.x < WIDTH).length;
            if (
                ready &&
                (state.active ? bossOpportunity : ahead >= LASER_MIN_ROCKS) &&
                move.cost < LASER_ABORT_DANGER
            )
                this.laserTicks = ability ? Math.ceil(ability.windup / 20) + 5 : LASER_HOLD_TICKS;
        }
        if (this.laserTicks && move.cost >= LASER_ABORT_DANGER) this.laserTicks = 0;
        const laser = this.laserTicks > 0;
        if (laser) {
            this.laserTicks--;
            fire = false;
        }
        // A stored shield is for when a hit is about to land.
        const shield = !!scene[S.SHIELD_STORED] && move.cost > 300;

        return {
            x: 2048 + Math.round(move.dx * 2047),
            y: 2048 + Math.round(move.dy * 2047),
            aimX,
            aimY,
            firePressed: fire,
            fire,
            laser,
            shield,
        };
    }
}
