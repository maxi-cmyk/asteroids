import { S } from '../runtime/scene-layout.mjs';
import { copyScene } from '../runtime/scene-copy.mjs';
import { MusicPlayer } from './music.mjs';
import { bossHazards } from '../boss/scene.mjs';
import { BossSound } from '../boss/sound.mjs';
export class GameAudio {
    constructor(settings) {
        this.settings = settings;
        this.frequency = 0;
        this.previous = null;
        this.copies = [];
        this.suspended = false;
        this.manifest = null;
        this.launchBuffer = null;
        this.request = null;
        this.lastMusicFrame = 0;
        this.musicTimer = null;
        this.bossSound = new BossSound(this);
    }
    unlock() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!this.context) {
            this.context = new Audio();
            this.context.addEventListener?.('statechange', () => {
                if (this.context.state === 'suspended' || this.context.state === 'interrupted') {
                    this.context.resume().catch(() => {});
                }
                this.onStateChange?.();
            });
            this.master = this.context.createGain();
            this.limiter = this.context.createDynamicsCompressor?.() ?? null;
            if (this.limiter) {
                this.limiter.threshold.value = -2;
                this.limiter.ratio.value = 12;
                this.master.connect(this.limiter).connect(this.context.destination);
            } else {
                this.master.connect(this.context.destination);
            }
            this.music = new MusicPlayer(this.context, this.limiter || this.context.destination, {
                manifest: () => this.manifest,
            });
            this.#loadAssets();
            this.tone = this.context.createOscillator();
            this.tone.type = 'square';
            this.toneGain = this.context.createGain();
            this.toneGain.gain.value = 0;
            this.tone.connect(this.toneGain).connect(this.master);
            this.tone.start();
            this.charge = this.context.createOscillator();
            this.charge.type = 'sine';
            this.chargeGain = this.context.createGain();
            this.chargeGain.gain.value = 0;
            this.charge.connect(this.chargeGain).connect(this.master);
            this.charge.start();
        }
        this.context
            .resume()
            .then(() => this.onStateChange?.())
            .catch(() => {});
        this.apply();
        // Start (or retry) the soundtrack inside this gesture, not a frame later: a browser
        // that only lets media start from a gesture would otherwise refuse it.
        this.#tickMusic();
        this.music.retry();
        this.onStateChange?.();
    }
    // Audio exists and the browser lets it play. False until the first click, key or button.
    get running() {
        return this.context?.state === 'running' && !this.music?.blocked;
    }
    // The soundtrack manifest and the warp-jump sound, fetched once the first gesture unlocks audio.
    async #loadAssets() {
        try {
            const manifest = await fetch('./assets/soundtracks/soundtracks.json');
            this.manifest = await manifest.json();
        } catch {}
        try {
            const response = await fetch('./assets/sfx/launch.mp3');
            this.launchBuffer = await this.context.decodeAudioData(await response.arrayBuffer());
        } catch {}
    }
    apply() {
        if (!this.context) return;
        const now = this.context.currentTime;
        const vol = this.settings.volume;
        this.master.gain.setTargetAtTime(
            this.settings.soundEnabled && !this.suspended ? vol * vol : 0,
            now,
            0.015,
        );
        this.tone.frequency.setValueAtTime(Math.max(1, this.frequency), now);
        this.toneGain.gain.setValueAtTime(this.frequency > 0 ? 0.06 : 0, now);
    }
    setTone(value) {
        this.frequency = value;
        this.apply();
    }
    cue(kind) {
        if (!this.context || !this.settings.soundEnabled || this.suspended) return;
        const now = this.context.currentTime,
            osc = this.context.createOscillator(),
            gain = this.context.createGain();
        const discharge = kind === 'discharge',
            bonus = kind === 'bonus';
        const jitter = bonus ? 0.95 + Math.random() * 0.1 : 1;
        osc.type = discharge ? 'sawtooth' : bonus ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime((discharge ? 1200 : bonus ? 880 : 660) * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(
            (discharge ? 60 : 1320) * jitter,
            now + (discharge ? 0.28 : bonus ? 0.11 : 0.16),
        );
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(discharge ? 0.16 : bonus ? 0.055 : 0.09, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + (discharge ? 0.35 : bonus ? 0.15 : 0.22),
        );
        osc.connect(gain).connect(this.master);
        osc.start(now);
        osc.stop(now + (bonus ? 0.18 : 0.4));
        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }
    // Distinct crisp sound cue for each C2 special rock event.
    rockCue(kind) {
        if (!this.context || !this.settings.soundEnabled || this.suspended) return;
        const presets = {
            1: { type: 'sine', f0: 1480, f1: 420, ms: 0.16, gain: 0.06 }, // comet whoosh
            2: { type: 'sawtooth', f0: 320, f1: 720, ms: 0.18, gain: 0.055 }, // missile launch
            3: { type: 'square', f0: 520, f1: 140, ms: 0.22, gain: 0.075 }, // cluster shatter
            4: { type: 'triangle', f0: 260, f1: 90, ms: 0.2, gain: 0.08 }, // iron break
            5: { type: 'square', f0: 640, f1: 220, ms: 0.15, gain: 0.06 }, // mine pop
            6: { type: 'sine', f0: 240, f1: 480, ms: 0.18, gain: 0.055 }, // magnet hum pop
            7: { type: 'triangle', f0: 980, f1: 680, ms: 0.1, gain: 0.05 }, // swarm buzz
            8: { type: 'sine', f0: 760, f1: 380, ms: 0.16, gain: 0.055 }, // phase chime
            10: { type: 'sawtooth', f0: 440, f1: 75, ms: 0.26, gain: 0.09 }, // mine burst
            11: { type: 'triangle', f0: 1320, f1: 980, ms: 0.07, gain: 0.07 }, // iron metallic clang
        };
        const p = presets[kind];
        if (!p) return;
        const now = this.context.currentTime,
            osc = this.context.createOscillator(),
            env = this.context.createGain();
        const jitter = 0.95 + Math.random() * 0.1;
        osc.type = p.type;
        osc.frequency.setValueAtTime(p.f0 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, p.f1 * jitter), now + p.ms);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(p.gain, now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.001, now + p.ms + 0.03);
        osc.connect(env).connect(this.master);
        osc.start(now);
        osc.stop(now + p.ms + 0.05);
        osc.onended = () => {
            osc.disconnect();
            env.disconnect();
        };
    }
    // A short tell tick, 200 ms before a lethal hazard goes live. The rest of the
    // boss sound design lives in boss-sound.mjs.
    bossCue() {
        if (!this.context || !this.settings.soundEnabled || this.suspended) return;
        const now = this.context.currentTime,
            osc = this.context.createOscillator(),
            env = this.context.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1500, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.04, now + 0.005);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(env).connect(this.master);
        osc.start(now);
        osc.stop(now + 0.08);
        osc.onended = () => {
            osc.disconnect();
            env.disconnect();
        };
    }
    // `request` is what soundtrack.mjs chose for this frame. Music is not tied to the game's
    // pause or focus: it plays on through a pause, another tab or another window.
    setMusic(request) {
        this.request = request;
        this.#tickMusic();
        this.lastMusicFrame = performance.now();
        // A hidden tab gets no animation frames, so a timer keeps the loop and crossfades going.
        this.musicTimer ??= setInterval(() => {
            if (performance.now() - this.lastMusicFrame > 300) this.#tickMusic();
        }, 250);
    }
    #tickMusic() {
        const vol = this.settings.volume;
        this.music?.update(this.request, this.settings.musicEnabled, vol * vol, false);
    }
    preloadMusic(request) {
        if (this.settings.musicEnabled) this.music?.prepare(request);
    }
    startWarp() {
        if (!this.context || !this.settings.soundEnabled || !this.launchBuffer) return;
        this.stopWarp();
        const now = this.context.currentTime;
        const source = this.context.createBufferSource();
        const gain = this.context.createGain();
        source.buffer = this.launchBuffer;
        gain.gain.value = this.settings.volume * this.settings.volume * 0.3;
        source.connect(gain).connect(this.limiter || this.context.destination);
        source.start(now);
        this.warp = { source, gain };
        source.onended = () => {
            source.disconnect();
            gain.disconnect();
        };
    }
    stopWarp() {
        if (!this.warp) return;
        const { source, gain } = this.warp;
        gain.gain.setTargetAtTime(0, this.context.currentTime, 0.015);
        try {
            source.stop(this.context.currentTime + 0.05);
        } catch {}
        this.warp = null;
    }
    observe(scene) {
        const old = this.previous;
        if (this.context) {
            const charging = scene[S.CHARGING] && scene[S.STATE] === 2 && !this.suspended;
            const windup = scene[S.SECONDARY_WINDUP] || 700;
            const pitch = 180 + (scene[S.CHARGE_MS] / windup) * 900,
                level = charging ? 0.07 : 0;
            // Every automation call adds an event to the audio timeline, so only schedule
            // when the target moved (not 60 times a second while nothing is charging).
            if (pitch !== this.chargePitch) {
                this.charge.frequency.setTargetAtTime(pitch, this.context.currentTime, 0.025);
                this.chargePitch = pitch;
            }
            if (level !== this.chargeLevel) {
                this.chargeGain.gain.setTargetAtTime(level, this.context.currentTime, 0.025);
                this.chargeLevel = level;
            }
        }
        if (old && scene[S.GAME_MS] >= old[S.GAME_MS] && scene[S.STATE] === 2) {
            if (scene[S.BEAM_MS] > old[S.BEAM_MS]) this.cue('discharge');
            if (old[S.LASER_COOLDOWN_MS] > 0 && scene[S.LASER_COOLDOWN_MS] === 0) this.cue('ready');
            if (scene[S.BONUS_SEQ] > old[S.BONUS_SEQ]) this.cue('bonus');
            if (scene[S.ROCK_EVENT_SEQ] > old[S.ROCK_EVENT_SEQ])
                this.rockCue(scene[S.ROCK_EVENT_KIND] | 0);
            this.bossSound.observe(old, scene);
            if (scene[S.BOSS_ACTIVE] && old[S.BOSS_ACTIVE]) {
                const before = new Map(bossHazards(old).map((h) => [h.index, h]));
                for (const h of bossHazards(scene)) {
                    const prev = before.get(h.index);
                    if (
                        h.kind <= 4 &&
                        h.warn > 0 &&
                        h.warn <= 200 &&
                        prev &&
                        prev.warn > 200 &&
                        prev.kind === h.kind
                    ) {
                        this.bossCue();
                        break;
                    }
                }
            }
        }
        this.previous = copyScene(this.copies, scene, old);
    }
    suspend(value) {
        if (value) this.stopWarp();
        this.suspended = value;
        this.apply();
        if (value && this.context) {
            this.chargeGain.gain.setValueAtTime(0, this.context.currentTime);
            this.chargeLevel = 0;
        }
    }
}
