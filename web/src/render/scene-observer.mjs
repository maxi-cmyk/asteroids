import { S, BOSS, BOSS_AT, BLOCKS, recordAt } from '../runtime/scene-layout.mjs';
import { SMALL_BLAST_MS } from './fx.mjs';
import { ROCK_KINDS } from './rocks-data.mjs';
import { deathMs } from '../boss/death.mjs';
import { VFX_SPECS } from './layers/effects.mjs';
import { copyScene } from '../runtime/scene-copy.mjs';

const BLAST_KIND = ['blast-lg', 'blast-md', 'blast-sm'];
const PLASMA_ROCKS = new Set([ROCK_KINDS.MINE, ROCK_KINDS.CLUSTER]);
const SHATTER_ROCKS = new Set([ROCK_KINDS.IRON, ROCK_KINDS.PHASE]);
const ELECTRIC_ROCKS = new Set([ROCK_KINDS.SWARM, ROCK_KINDS.MAGNET]);

// Compares each scene with the one before and turns what happened into short-lived visual
// events: rock and ship explosions, impacts, shields, warps, boss deaths, and laser ready.
export class SceneObserver {
    constructor() {
        this.previous = null;
        this.effects = []; // timed VFX { x, y, time, size?, kind, duration }
        this.pops = []; // floating rock-kill score pops { x, y, text, time, colour }
        this.finale = null; // the boss death in progress { x, y, time, kind, mini, snap }
        this.readyUntil = 0; // show "LASER READY" until this visual time
        this.copies = []; // the two reusable buffers `previous` alternates between
        this.trauma = 0; // decaying 0..1 screen-shake energy
        this.lastTraumaMs = 0;
        this.hitStopMs = 0; // pending visual hit-stop duration for heavy impacts
    }
    consumeHitStop() {
        const ms = this.hitStopMs;
        this.hitStopMs = 0;
        return ms;
    }
    #pushEffect(x, y, time, kind, size = 0) {
        this.effects.push({
            x,
            y,
            time,
            size,
            kind,
            duration: VFX_SPECS[kind]?.duration ?? SMALL_BLAST_MS,
        });
    }
    observe(scene) {
        const old = this.previous;
        const now = scene[S.VISUAL_MS];
        if (
            old &&
            old[S.LASER_COOLDOWN_MS] > 0 &&
            scene[S.LASER_COOLDOWN_MS] === 0 &&
            scene[S.STATE] === 2
        )
            this.readyUntil = now + 1100;
        if (old && scene[S.GAME_MS] < old[S.GAME_MS]) this.readyUntil = 0;
        if (old && old[S.GAME_MS] <= scene[S.GAME_MS] && [2, 4].includes(scene[S.STATE])) {
            let popDelta = !scene[S.BOSS_ACTIVE] ? Math.round(scene[S.SCORE] - old[S.SCORE]) : 0;
            for (let i = 0; i < BLOCKS.ROCKS.count; i++) {
                const at = recordAt(BLOCKS.ROCKS, i);
                const ex = recordAt(BLOCKS.ROCK_EXTRA, i);
                if (old[at] && (!scene[at] || scene[at + 5] !== old[at + 5]) && old[at + 1] > -16) {
                    const size = old[at + 5];
                    const rockKind = old[ex] | 0;
                    const vfxKind = PLASMA_ROCKS.has(rockKind)
                        ? 'plasma-blast'
                        : SHATTER_ROCKS.has(rockKind)
                          ? 'shield-block'
                          : ELECTRIC_ROCKS.has(rockKind)
                            ? 'emp'
                            : BLAST_KIND[size] || 'blast-sm';
                    this.#pushEffect(old[at + 1], old[at + 2], now, vfxKind, size);
                    if (popDelta > 0) {
                        this.pops.push({
                            x: old[at + 1],
                            y: old[at + 2],
                            text: `+${popDelta}`,
                            time: now,
                            colour: scene[S.MULTIPLIER] >= 3 ? '#ffd36b' : '#eef8ff',
                        });
                        popDelta = 0;
                    }
                    this.trauma = Math.min(
                        1,
                        this.trauma + (size === 0 ? 0.18 : size === 1 ? 0.1 : 0.05),
                    );
                } else if (old[at] && scene[at]) {
                    const rockKind = scene[ex] | 0;
                    if (
                        rockKind === ROCK_KINDS.IRON &&
                        (scene[ex + 2] | 0) === 1 &&
                        (old[ex + 2] | 0) !== 1
                    ) {
                        this.#pushEffect(scene[at + 1], scene[at + 2], now, 'ricochet');
                    } else if (scene[ex + 1] < old[ex + 1]) {
                        this.#pushEffect(scene[at + 1], scene[at + 2], now, 'hit-spark');
                    }
                }
            }
            // Rocket Salvo (kind === 2) detonation -> VfxSmith homing-missile burst
            for (let i = 0; i < BLOCKS.LOADOUT_SHOTS.count; i++) {
                const n = recordAt(BLOCKS.LOADOUT_SHOTS, i);
                if (
                    old[n] &&
                    !scene[n] &&
                    (old[n + 3] | 0) === 2 &&
                    old[n + 1] > 0 &&
                    old[n + 1] < 480
                ) {
                    this.#pushEffect(old[n + 1], old[n + 2], now, 'homing-missile', 1);
                }
            }
            if (old[S.SHIP_ALIVE] && !scene[S.SHIP_ALIVE]) {
                this.#pushEffect(scene[S.SHIP_X], scene[S.SHIP_Y], now, 'ship-death', 3);
                this.trauma = Math.min(1, this.trauma + 0.65);
                this.hitStopMs = Math.max(this.hitStopMs, 70);
            } else if (
                (!old[S.SHIP_ALIVE] && scene[S.SHIP_ALIVE]) ||
                (old[S.STATE] === 1 && scene[S.STATE] === 2 && scene[S.SHIP_ALIVE])
            ) {
                this.#pushEffect(scene[S.SHIP_X], scene[S.SHIP_Y], now, 'warp-in');
            }
            if (old[S.SHIELD] && !scene[S.SHIELD] && scene[S.SHIP_ALIVE]) {
                this.#pushEffect(scene[S.SHIP_X], scene[S.SHIP_Y], now, 'shield-block');
                this.trauma = Math.min(1, this.trauma + 0.22);
            }
            if (scene[S.COLLECT_CUE_MS] > old[S.COLLECT_CUE_MS]) {
                this.#pushEffect(scene[S.COLLECT_X], scene[S.COLLECT_Y], now, 'collect');
            }
            if (
                old[S.BOSS_ACTIVE] &&
                scene[S.BOSS_ACTIVE] &&
                scene[S.BOSS_HEALTH] < old[S.BOSS_HEALTH]
            ) {
                const hpSeed = scene[S.BOSS_HEALTH] * 1.7 + now * 0.01;
                const jx = Math.cos(hpSeed) * 14;
                const jy = Math.sin(hpSeed * 1.3) * 12;
                this.#pushEffect(scene[S.BOSS_X] + jx, scene[S.BOSS_Y] + jy, now, 'hit-spark');
            }
            if (scene[S.UPG_EVENT_SEQ] !== old[S.UPG_EVENT_SEQ]) {
                const evKind = scene[S.UPG_EVENT_KIND] | 0;
                if (evKind === 4) {
                    this.#pushEffect(scene[S.UPG_EVENT_X], scene[S.UPG_EVENT_Y], now, 'emp', 2);
                    this.trauma = Math.min(1, this.trauma + 0.25);
                } else if (evKind >= 1 && evKind <= 3) {
                    this.#pushEffect(scene[S.UPG_EVENT_X], scene[S.UPG_EVENT_Y], now, 'collect');
                }
            }
            if (old[S.BOSS_ACTIVE] && !scene[S.BOSS_ACTIVE]) {
                const kind = old[BOSS_AT + BOSS.KIND];
                this.finale = {
                    x: old[S.BOSS_X],
                    y: old[S.BOSS_Y],
                    time: now,
                    kind,
                    mini: !!old[BOSS_AT + BOSS.MINI],
                    snap: new Float32Array(old),
                };
                this.trauma = 1;
                this.hitStopMs = Math.max(this.hitStopMs, 100);
            }
        }
        if (old && scene[S.GAME_MS] < old[S.GAME_MS]) {
            this.effects = [];
            this.pops = [];
            this.finale = null;
            this.trauma = 0;
            this.hitStopMs = 0;
        }
        if (this.trauma > 0 && this.lastTraumaMs > 0 && now >= this.lastTraumaMs) {
            this.trauma = Math.max(0, this.trauma - ((now - this.lastTraumaMs) / 1000) * 1.8);
        }
        this.lastTraumaMs = now;
        if (this.effects.some((effect) => now - effect.time >= (effect.duration ?? SMALL_BLAST_MS)))
            this.effects = this.effects.filter(
                (effect) => now - effect.time < (effect.duration ?? SMALL_BLAST_MS),
            );
        if (this.effects.length > 28) this.effects = this.effects.slice(-28);
        if (this.pops.some((pop) => now - pop.time >= 550))
            this.pops = this.pops.filter((pop) => now - pop.time < 550);
        if (this.pops.length > 12) this.pops = this.pops.slice(-12);
        if (this.finale && now - this.finale.time >= deathMs(this.finale.kind)) this.finale = null;
        this.previous = copyScene(this.copies, scene, old);
    }
}
