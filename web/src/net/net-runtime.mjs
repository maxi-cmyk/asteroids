import { decodeCoopPlayer } from '../runtime/coop/coop-scene.mjs';
import { BLOCKS, S, SCENE_FLOATS } from '../runtime/scene-layout.mjs';
import { STATES } from '../runtime/runtime.mjs';
import { CoopLeaderboard, LAN_SCORE_KEYS } from '../state/coop-records.mjs';
import { buildInfo } from '../version.mjs';
import { levelInfo } from '../state/campaign-data.mjs';

const DEFAULT_LOADOUT = { ship: 0, primary: 0, secondary: 0 };

const STAT_KEYS = [
    'cps',
    'peakCps',
    'spawned',
    'hits',
    'longestChain',
    'highestWave',
    'doubleFireMs',
    'laserShots',
    'laserKills',
    'presses',
    'pending',
];

export class NetRuntime {
    constructor({ localRuntime, client, seat, startInfo, onTone = () => {}, onLeave = () => {} }) {
        this.local = localRuntime;
        this.client = client;
        this.isNet = true;
        this.localSeat = seat;
        this.onTone = onTone;
        this.onLeave = onLeave;

        this.records = localRuntime.records;
        this.bossRecords = localRuntime.bossRecords;
        this.campaign = localRuntime.campaign;
        this.prestigeBoards = localRuntime.prestigeBoards;
        this.loadouts = localRuntime.loadouts;
        this.fightLog = localRuntime.fightLog;
        this.fingerprint = buildInfo().id;
        this.scoreStatus = 'Team scores saved in this browser.';
        this.practiceHold = { doubleFire: false, multishot: false };
        this.practiceConfig = localRuntime.practiceConfig;

        this.coop = {
            lan: true,
            friendlyFire: !!startInfo.friendlyFire,
            profiles: [startInfo.initials?.[0] || 'P1', startInfo.initials?.[1] || 'P2'],
            startPrestige: startInfo.startPrestige || 0,
        };
        this.level =
            startInfo.level > 0
                ? {
                      level: startInfo.level,
                      profiles: [0, 1],
                      friendlyFire: !!startInfo.friendlyFire,
                  }
                : null;
        this.loadoutSpecs = startInfo.loadouts || [DEFAULT_LOADOUT, DEFAULT_LOADOUT];
        this.paintIds = startInfo.paints || ['cobalt', 'cobalt'];

        const blank0 = new Float32Array(SCENE_FLOATS);
        blank0[S.COOP_VERSION] = 1;
        blank0[S.COOP_ID] = 0;
        const blank1 = new Float32Array(blank0);
        blank1[S.COOP_ID] = 1;
        this.scenes = [blank0, blank1];
        this.upgradeStates = [null, null];
        this.result = null;
        this.lastToneHz = 0;
    }

    get runProfile() {
        return this.local.profile();
    }

    get room() {
        return this.client.room;
    }

    get upgradeReady() {
        return this.client.room?.upgradeReady || [false, false];
    }

    get state() {
        if (this.result) return 'results';
        if (this.client.room?.phase === 'paused') return 'paused';
        const code = this.scenes[this.localSeat]?.[S.STATE] | 0;
        return STATES[code] || 'countdown';
    }

    scene() {
        return this.scenes[this.localSeat] || this.scenes[0];
    }

    coopPlayers() {
        return this.scenes.map((s) => decodeCoopPlayer(s));
    }

    stats() {
        const s = this.scene();
        return Object.fromEntries(STAT_KEYS.map((k, i) => [k, s[BLOCKS.COOP_STATS.at + i] || 0]));
    }

    applySnapshot(snap) {
        this.scenes = snap.scenes;
        this.upgradeStates = snap.upgradeStates || [null, null];
        if (snap.toneHz !== this.lastToneHz) {
            this.lastToneHz = snap.toneHz;
            this.onTone(snap.toneHz);
        }
    }

    applyResult(serverResult) {
        if (!serverResult) return;
        const localProfile = this.local.profile();
        const mySummary = serverResult.players?.[this.localSeat] ?? serverResult.players?.[0];
        const copy = structuredClone(serverResult);
        copy.profile = localProfile;
        if (!copy.levelRun && mySummary) {
            this.records.record(localProfile, copy.rules, mySummary);
            this.campaign.recordEndlessWave(localProfile, copy.wave || 1);
            const board = this.lanLeaderboard(copy.rules.friendlyFire);
            const tag = /^[A-Z]{3}$/.test(mySummary.initials)
                ? mySummary.initials
                : this.localSeat === 0
                  ? 'ONE'
                  : 'TWO';
            board.save(`lan:${copy.seed}:${copy.elapsedMs}`, tag, copy.score || 0);
            this.scoreStatus = board.status;
        }
        if (copy.bossMask) this.bossRecords.record(localProfile, copy.bossMask);
        if (copy.levelRun) {
            const facts = copy.levelRun;
            facts.pilots = copy.players.map((p, i) => {
                const recorded =
                    i === this.localSeat
                        ? this.campaign.record(localProfile, facts.level, {
                              cleared: facts.cleared,
                              timeMs: facts.timeMs,
                              score: p.score,
                              livesRemaining: facts.livesRemaining[i],
                          })
                        : {
                              stars: facts.cleared ? 1 : 0,
                              newStars: 0,
                              firstClear: false,
                          };
                return {
                    profile: p.profile ?? i,
                    livesLost: facts.livesLost[i],
                    livesRemaining: facts.livesRemaining[i],
                    score: p.score,
                    ...recorded,
                };
            });
            if (facts.cleared && this.loadouts && mySummary) {
                const kit = this.loadouts.grant(localProfile, facts.level);
                facts.newKits = kit ? [{ profile: localProfile, kit }] : [];
            }
            facts.parMs = levelInfo(facts.level).parMs;
            facts.act1Done = facts.cleared && facts.level === 6;
        }
        this.result = copy;
        this.onTone(0);
    }

    lanLeaderboard(friendlyFire) {
        return new CoopLeaderboard(this.local.storage, !!friendlyFire, LAN_SCORE_KEYS);
    }

    teamLeaderboard(friendlyFire) {
        return this.local.teamLeaderboard(friendlyFire);
    }

    nextLevel() {
        if (!this.level) return null;
        return levelInfo(this.level.level + 1) ? this.level.level + 1 : null;
    }

    upgradeState(owner = this.localSeat) {
        return this.upgradeStates[owner] || null;
    }

    upgradeBuy(owner, slot) {
        if (owner !== this.localSeat) return false;
        return this.client.sendControl({ type: 'upgrade_buy', slot });
    }

    upgradeReroll(owner) {
        if (owner !== this.localSeat) return false;
        return this.client.sendControl({ type: 'upgrade_reroll' });
    }

    upgradeClose() {
        return this.client.sendControl({ type: 'upgrade_ready' });
    }

    pause() {
        this.client.sendControl({ type: 'pause' });
    }

    step(input = {}) {
        if (input?.pause && this.state === 'paused') {
            this.client.sendControl({ type: 'resume' });
        }
    }

    abandon() {
        this.onTone(0);
        this.client.close('Returned to home');
        this.onLeave();
    }

    continueResults() {
        if (this.localSeat === 0) {
            this.client.sendControl({ type: 'return_lobby' });
        }
    }

    resetPersonalBests(profile) {
        return this.local.resetPersonalBests(profile);
    }

    savePersonalBests() {
        return this.local.savePersonalBests();
    }

    clearRecords() {
        return this.local.clearRecords();
    }

    snapshot() {
        const s = this.scene();
        return [s[S.STATE], s[S.SHIP_X], s[S.SHIP_Y], s[S.LIVES], s[S.SCORE], s[S.GAME_MS]];
    }

    releaseCoopLasers() {}
    setPractice() {}
    bossPractice() {}
    menu() {}
}
