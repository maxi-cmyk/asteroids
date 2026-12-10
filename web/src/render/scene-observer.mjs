import { S, BOSS, BOSS_AT, BLOCKS, recordAt } from '../runtime/scene-layout.mjs';
import { SMALL_BLAST_MS } from './fx.mjs';
import { deathMs } from '../boss/death.mjs';
import { copyScene } from '../runtime/scene-copy.mjs';

// Compares each scene with the one before and turns what happened into short-lived visual
// events: rock and ship explosions, a boss death, the "laser ready" flash. The renderer's
// layers only read the result.
export class SceneObserver {
    constructor() {
        this.previous = null;
        this.effects = []; // small explosions { x, y, time, size }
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
    observe(scene) {
        const old = this.previous;
        if (
            old &&
            old[S.LASER_COOLDOWN_MS] > 0 &&
            scene[S.LASER_COOLDOWN_MS] === 0 &&
            scene[S.STATE] === 2
        )
            this.readyUntil = scene[S.VISUAL_MS] + 1100;
        if (old && scene[S.GAME_MS] < old[S.GAME_MS]) this.readyUntil = 0;
        if (old && old[S.GAME_MS] <= scene[S.GAME_MS] && [2, 4].includes(scene[S.STATE])) {
            let popDelta = !scene[S.BOSS_ACTIVE] ? Math.round(scene[S.SCORE] - old[S.SCORE]) : 0;
            for (let i = 0; i < BLOCKS.ROCKS.count; i++) {
                const at = recordAt(BLOCKS.ROCKS, i);
                if (old[at] && (!scene[at] || scene[at + 5] !== old[at + 5]) && old[at + 1] > -16) {
                    const size = old[at + 5];
                    this.effects.push({
                        x: old[at + 1],
                        y: old[at + 2],
                        time: scene[S.VISUAL_MS],
                        size,
                    });
                    if (popDelta > 0) {
                        this.pops.push({
                            x: old[at + 1],
                            y: old[at + 2],
                            text: `+${popDelta}`,
                            time: scene[S.VISUAL_MS],
                            colour: scene[S.MULTIPLIER] >= 3 ? '#ffd36b' : '#eef8ff',
                        });
                        popDelta = 0;
                    }
                    this.trauma = Math.min(
                        1,
                        this.trauma + (size === 0 ? 0.18 : size === 1 ? 0.1 : 0.05),
                    );
                }
            }
            if (old[S.SHIP_ALIVE] && !scene[S.SHIP_ALIVE]) {
                this.effects.push({
                    x: scene[S.SHIP_X],
                    y: scene[S.SHIP_Y],
                    time: scene[S.VISUAL_MS],
                    size: 3,
                });
                this.trauma = Math.min(1, this.trauma + 0.65);
                this.hitStopMs = Math.max(this.hitStopMs, 70);
            }
            if (scene[S.UPG_EVENT_SEQ] !== old[S.UPG_EVENT_SEQ]) {
                const evKind = scene[S.UPG_EVENT_KIND] | 0;
                if (evKind === 4) {
                    this.effects.push({
                        x: scene[S.UPG_EVENT_X],
                        y: scene[S.UPG_EVENT_Y],
                        time: scene[S.VISUAL_MS],
                        size: 2,
                    });
                    this.trauma = Math.min(1, this.trauma + 0.25);
                }
            }
            if (old[S.BOSS_ACTIVE] && !scene[S.BOSS_ACTIVE]) {
                const kind = old[BOSS_AT + BOSS.KIND];
                this.finale = {
                    x: old[S.BOSS_X],
                    y: old[S.BOSS_Y],
                    time: scene[S.VISUAL_MS],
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
        const now = scene[S.VISUAL_MS];
        if (this.trauma > 0 && this.lastTraumaMs > 0 && now >= this.lastTraumaMs) {
            this.trauma = Math.max(0, this.trauma - ((now - this.lastTraumaMs) / 1000) * 1.8);
        }
        this.lastTraumaMs = now;
        if (this.effects.some((effect) => now - effect.time >= SMALL_BLAST_MS))
            this.effects = this.effects.filter((effect) => now - effect.time < SMALL_BLAST_MS);
        if (this.effects.length > 20) this.effects = this.effects.slice(-20);
        if (this.pops.some((pop) => now - pop.time >= 550))
            this.pops = this.pops.filter((pop) => now - pop.time < 550);
        if (this.pops.length > 12) this.pops = this.pops.slice(-12);
        if (this.finale && scene[S.VISUAL_MS] - this.finale.time >= deathMs(this.finale.kind))
            this.finale = null;
        this.previous = copyScene(this.copies, scene, old);
    }
}
