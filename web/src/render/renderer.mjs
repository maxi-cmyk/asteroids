import { LoadoutShotsLayer } from './layers/loadout-shots.mjs';
import { WIDTH, HEIGHT } from './constants.mjs';
import { S, BOSS, BOSS_AT } from '../runtime/scene-layout.mjs';
import { Backgrounds } from './backgrounds.mjs';
import { DEFAULT_HULL } from '../state/hangar.mjs';
import { bossShake } from './fx.mjs';
import { BossArt } from '../boss/render/art.mjs';
import { BossLayer } from '../boss/render/render.mjs';
import { PixelCanvas } from './pixel-canvas.mjs';
import { FrameGate } from './frame-gate.mjs';
import { SceneObserver } from './scene-observer.mjs';
import {
    RockLayer,
    SpawnWarningLayer,
    PickupLayer,
    BulletLayer,
    ParticleLayer,
} from './layers/world.mjs';
import { PlayersLayer } from './layers/players.mjs';
import { EffectsLayer, FinaleLayer, CueLayer } from './layers/effects.mjs';
import { TitleScreen, SummaryScreen, Countdown, PrestigeCardLayer } from './layers/screens.mjs';

export { WIDTH, HEIGHT };
export { loadArt } from './art.mjs';

// Draws one scene per call: the region backdrop, then the flight as an ordered stack of
// layers (boss, rocks, pickups, bullets, ships, effects, cues), or a full-canvas screen.
export class PixelRenderer {
    // The wave picks the region, in a run and in the Home demo alike.
    constructor(canvas, art) {
        this.canvas = canvas;
        this.cue = null;
        const query =
            typeof matchMedia === 'function'
                ? matchMedia('(prefers-reduced-motion: reduce)')
                : null;
        this.reduced = !!query?.matches;
        this.backgrounds = new Backgrounds({ reduced: this.reduced });
        this.backgrounds.setWorlds(art.worlds);
        query?.addEventListener?.('change', (event) => {
            this.reduced = event.matches;
            this.backgrounds.setReduced(event.matches);
            if (this.bosses) this.bosses.reduced = event.matches;
        });
        this.bossArt = art.bossArt || new BossArt();
        this.bosses = new BossLayer(this.bossArt, {
            reduced: this.reduced,
            vfxStrips: art.vfxStrips || null,
        });
        this.hulls = [DEFAULT_HULL, DEFAULT_HULL];
        this.paints = ['cobalt', 'cobalt'];
        this.context = canvas.getContext('2d', { alpha: false });
        this.context.imageSmoothingEnabled = false;
        this.art = art;
        this.px = new PixelCanvas(this.context, art);
        this.observer = new SceneObserver();
        this.gate = new FrameGate();
        this._soloScenes = [null];
        this._settingsCache = { key: '', vals: null };
        this.shake = 0.5; // screen-shake strength, 0-1, from settings
        this.aimMarker = true; // the chevron ahead of the nose, from settings
        this.noFlash = false; // skip full-screen white flashes and strobing, from settings
        this.title = new TitleScreen();
        this.summary = new SummaryScreen();
        this.countdown = new Countdown();
        const boss = { draw: (f) => this.bosses.draw(f.ctx, f.scene, f.time) };
        this.layers = [
            boss,
            new RockLayer(),
            new SpawnWarningLayer(),
            new PickupLayer(),
            new BulletLayer(),
            new LoadoutShotsLayer(),
            new ParticleLayer(),
            new PlayersLayer(),
            new EffectsLayer(),
            new FinaleLayer(),
            new CueLayer(),
            new PrestigeCardLayer(),
        ];
    }
    // The scene the observer last saw (the boss gallery seeds this to stage a death).
    get previous() {
        return this.observer.previous;
    }
    set previous(scene) {
        this.observer.previous = scene;
    }
    sprite(name, x, y, scale, alpha) {
        this.px.sprite(name, x, y, scale, alpha);
    }
    text(...args) {
        this.px.text(...args);
    }
    // Everything a layer may need for this frame.
    #frame(scene, players) {
        return {
            ctx: this.context,
            px: this.px,
            scene,
            time: scene[S.VISUAL_MS],
            players,
            hulls: this.hulls,
            paints: this.paints,
            aimMarker: this.aimMarker,
            observer: this.observer,
            reduced: this.reduced,
            noFlash: this.noFlash,
            bossArt: this.bossArt,
            cue: this.cue,
        };
    }
    scenery(scene) {
        const state = scene[S.STATE],
            hold = state === 5 || state === 6;
        const dim = [1, 2, 3, 4, 7].includes(state);
        const act =
            scene[S.LEVEL_ACT] === 2 || (!scene[S.LEVEL_INDEX] && (scene[S.PRESTIGE] | 0) % 2 === 1)
                ? 2
                : 1;
        this.cue = this.backgrounds.draw(this.context, {
            time: scene[S.VISUAL_MS],
            wave: scene[S.WAVE],
            hold,
            dim,
            run: state >= 1 && state !== 0,
            practice: !!scene[S.PRACTICE],
            act,
            fight:
                scene[S.BOSS_ACTIVE] && scene[BOSS_AT + BOSS.TIER] >= 3
                    ? { kind: scene[BOSS_AT + BOSS.KIND], tier: scene[BOSS_AT + BOSS.TIER] }
                    : null,
        });
    }
    // Everything besides the scene that changes what render() paints (cached to avoid per-frame alloc).
    #settingsKey() {
        const { backgrounds, hulls, paints, bossArt } = this;
        const c = this._settingsCache;
        const v = c.vals;
        if (
            v &&
            v[0] === this.shake &&
            v[1] === this.aimMarker &&
            v[2] === backgrounds.motion &&
            v[3] === backgrounds.brightness &&
            v[4] === this.reduced &&
            v[5] === hulls[0] &&
            v[6] === hulls[1] &&
            v[7] === paints[0] &&
            v[8] === paints[1] &&
            v[9] === bossArt.version &&
            v[10] === this.noFlash
        )
            return c.key;
        c.vals = [
            this.shake,
            this.aimMarker,
            backgrounds.motion,
            backgrounds.brightness,
            this.reduced,
            hulls[0],
            hulls[1],
            paints[0],
            paints[1],
            bossArt.version,
            this.noFlash,
        ];
        c.key = c.vals.join('|');
        return c.key;
    }
    // render() for the live loop: the same pixels, but only when the scene or a setting moved
    // since the last call. Repeat calls between engine ticks cost a comparison, not a repaint.
    renderIfChanged(scene, players = null) {
        let scenes;
        if (players) {
            scenes = [scene, ...players.map((p) => p.scene)];
        } else {
            this._soloScenes[0] = scene;
            scenes = this._soloScenes;
        }
        if (!this.gate.changed(this.#settingsKey(), scenes)) return false;
        this.render(scene, players);
        return true;
    }
    render(scene, players = null) {
        this.observer.observe(scene);
        this.bossArt.prepare(scene[S.WAVE]);
        this.scenery(scene);
        const frame = this.#frame(scene, players);
        const state = scene[S.STATE];
        if (state === 0) this.title.draw(frame);
        else if (state === 5 || state === 6) this.summary.draw(frame);
        else {
            if (state !== 1) {
                const ctx = this.context;
                ctx.save();
                if (state !== 3) this.#shake(scene);
                for (const layer of this.layers) layer.draw(frame);
                ctx.restore();
            }
            if (state === 1) this.countdown.draw(frame);
            // Pause is drawn by the DOM pause menu over a scrim; the canvas stays clean.
        }
    }
    // Hit shake from decaying trauma² + engine shake offset, plus the kick of a boss going down.
    #shake(scene) {
        const ctx = this.context;
        const offset =
            scene[S.SHAKE_OFFSET] > 31 ? scene[S.SHAKE_OFFSET] - 64 : scene[S.SHAKE_OFFSET];
        let dx = 0;
        let dy = Math.round(offset * this.shake * 2);
        const { trauma, finale } = this.observer;
        if (!this.reduced && !finale && trauma > 0 && this.shake > 0) {
            const t = scene[S.VISUAL_MS] * 0.03;
            const s = trauma * trauma * this.shake * 2;
            dx += Math.round(6 * s * Math.sin(t * 1.7));
            dy += Math.round(4 * s * Math.sin(t * 2.3));
        }
        ctx.translate(dx, dy);
        if (finale && !this.reduced) {
            const kick = bossShake(scene[S.VISUAL_MS], finale) * 5 * this.shake * 2;
            ctx.translate(
                Math.round(Math.sin(scene[S.VISUAL_MS] * 0.09) * kick),
                Math.round(Math.cos(scene[S.VISUAL_MS] * 0.11) * kick),
            );
        }
    }
}
