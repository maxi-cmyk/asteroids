// Achievement toast controller reusing #unlockToast (nextSteps.md C4).
// Shows for 1.8 s top-right (never covers #score or center sightline), collapses
// simultaneous unlocks into one pill, plays a brief chime, never pauses play.
import { element } from '../app/ui/dom.mjs';
import { achievementLabel } from './list.mjs';
import { readUpgradeState } from '../screens/play/upgrade-bay.mjs';

export const TOAST_MS = 1800;

export class AchievementToast {
    constructor(app, watcher) {
        this.app = app;
        this.watcher = watcher;
        this.timer = 0;
        this.lastResultRef = null;
    }
    #profile() {
        return this.app.profileStore?.activeProfile ?? 0;
    }
    observeTick(scene) {
        const { app } = this;
        const { runtime, session } = app;
        if (!runtime) return;
        const players = runtime.coop ? session.players() : null;
        const earned = [];
        if (players?.length >= 2) {
            const profiles = runtime.coop?.profiles ?? [0, 1];
            for (let i = 0; i < 2; i++) {
                earned.push(
                    ...this.watcher.observeTick({
                        profile: profiles[i] ?? i,
                        scene: players[i].scene,
                        stats: players[i].stats,
                        bay: readUpgradeState(runtime, i),
                        players,
                        bossRecords: runtime.bossRecords,
                    }),
                );
            }
        } else {
            earned.push(
                ...this.watcher.observeTick({
                    profile: this.#profile(),
                    scene,
                    stats: runtime.stats?.(),
                    bay: readUpgradeState(runtime, 0),
                    players: null,
                    bossRecords: runtime.bossRecords,
                }),
            );
        }
        if (earned.length) this.show(earned);
    }
    observeResult(result) {
        if (!result || result === this.lastResultRef) return;
        this.lastResultRef = result;
        const { runtime } = this.app;
        const earned = [];
        if (result.players?.length >= 2) {
            for (const p of result.players) {
                earned.push(
                    ...this.watcher.observeResult({
                        profile: p.profile ?? 0,
                        result: { ...result, ...p, players: result.players },
                        campaign: runtime?.campaign,
                        bossRecords: runtime?.bossRecords,
                    }),
                );
            }
        } else {
            earned.push(
                ...this.watcher.observeResult({
                    profile: result.profile ?? this.#profile(),
                    result,
                    campaign: runtime?.campaign,
                    bossRecords: runtime?.bossRecords,
                }),
            );
        }
        if (earned.length) this.show(earned);
    }
    observeMeta(id) {
        const earned = this.watcher.observeMeta(this.#profile(), id);
        if (earned.length) this.show(earned);
    }
    show(keys) {
        const list = Array.isArray(keys) ? keys : [keys];
        if (!list.length) return;
        const toast = element('unlockToast');
        if (!toast) return;
        const text =
            list.length === 1 ? achievementLabel(list[0]) : `${list.length} achievements unlocked`;
        toast.textContent = text;
        toast.dataset.kind = 'achievement';
        toast.dataset.burst = 'false';
        void toast.offsetWidth;
        toast.dataset.burst = 'true';
        toast.hidden = false;
        this.app.audio?.cue?.('bonus');
        clearTimeout(this.timer);
        this.timer = setTimeout(() => {
            toast.hidden = true;
        }, TOAST_MS);
    }
}
