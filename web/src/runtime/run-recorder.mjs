import { S, BOSS, BOSS_AT } from './scene-layout.mjs';

// Turns the end of a run into a result and writes it to the personal-best and boss-defeat
// records. Solo and co-op share the bookkeeping; only the numbers they read differ.
// What a level run reports, read from the scene when the run ends: the level, whether its boss
// fell, the time it fell at, and the lives lost (by pilot) and hits taken.
function levelFacts(scene, level, players = null) {
    return {
        level,
        cleared: scene[S.LEVEL_CLEARED] === 1,
        timeMs: scene[S.LEVEL_TIME_MS],
        livesLost: [scene[S.LEVEL_LIVES_LOST], scene[S.LEVEL_LIVES_LOST_2]],
        hitsTaken: scene[S.LEVEL_HITS_TAKEN],
        livesRemaining: players ? players.map((p) => p.lives) : [scene[S.LIVES]],
    };
}

export class RunRecorder {
    constructor({ records, bossRecords, profile }) {
        this.records = records;
        this.bossRecords = bossRecords;
        this.profile = profile; // () => the active profile index
        this.run = null; // set while a run is live and unrecorded
        this.result = null; // the last finished run
    }
    get runProfile() {
        return this.run?.profile ?? this.result?.profile ?? (this.profile() === 1 ? 1 : 0);
    }
    // A campaign level (`level` 1-6) is a solo run that never touches the Endless personal bests.
    // `profile` pins the pilot (a Retry keeps the run's own); without it the active profile plays.
    beginSolo(practice = false, level = 0, profile = this.profile(), startPrestige = 0) {
        this.run = {
            profile: profile === 1 ? 1 : 0,
            rules: {
                mode: 'solo',
                friendlyFire: false,
                modifiers: [],
                practice,
                startPrestige: practice || level ? 0 : Math.max(0, startPrestige | 0),
            },
            level,
        };
        this.result = null;
    }
    beginCoop(friendlyFire, level = 0, startPrestige = 0) {
        this.run = {
            rules: {
                mode: 'co-op',
                friendlyFire: !!friendlyFire,
                modifiers: [],
                practice: false,
                startPrestige: level ? 0 : Math.max(0, startPrestige | 0),
            },
            level,
        };
        this.result = null;
    }
    discardRun() {
        this.run = null;
    }
    discardResult() {
        this.result = null;
    }
    finishSolo(stats, scene, bay = null) {
        const { run } = this;
        if (!run) return;
        this.result = {
            ...run,
            score: scene[S.SCORE],
            wave: stats.highestWave,
            peakCps: stats.peakCps,
            longestChain: stats.longestChain,
            shots: stats.spawned,
            hits: stats.hits,
            laserShots: stats.laserShots,
            laserKills: stats.laserKills,
            bossKills: scene[S.BOSS_KILLS],
            bossMask: scene[BOSS_AT + BOSS.DEFEATED_MASK],
            bossHits: scene[BOSS_AT + BOSS.HITS_TAKEN],
            elapsedMs: scene[S.GAME_MS],
            destroyed: scene[S.RUN_DESTROYED],
            bestMultiplier: scene[S.RUN_BEST_MULTIPLIER],
            upgrades: {
                wingmenEarned: scene[S.UPG_WINGMEN_EARNED] | 0,
                wingmenLost: scene[S.UPG_WINGMEN_LOST] | 0,
                overclockEarned: scene[S.UPG_OVERCLOCK_EARNED] | 0,
                overclockLost: scene[S.UPG_OVERCLOCK_LOST] | 0,
                anchorEarned: scene[S.UPG_ANCHOR_EARNED] | 0,
                ...(bay ? { bay } : {}),
            },
            ...(run.level ? { levelRun: levelFacts(scene, run.level) } : {}),
        };
        if (!run.level) this.records.record(run.profile, run.rules, this.result);
        if (!run.rules.practice) this.bossRecords.record(run.profile, this.result.bossMask || 0);
        this.run = null;
    }
    // `players` are the decoded co-op scenes; `profiles` says whose records they are.
    finishCoop(profiles, players, bays = []) {
        const { run } = this;
        if (!run) return false;
        const summaries = players.map((p, i) => ({
            profile: profiles[i],
            score: p.score,
            wave: p.stats.highestWave,
            peakCps: p.stats.peakCps,
            longestChain: p.stats.longestChain,
            shots: p.stats.spawned,
            hits: p.stats.hits,
            laserShots: p.stats.laserShots,
            laserKills: p.stats.laserKills,
            destroyed: p.scene[S.RUN_DESTROYED],
            bestMultiplier: p.scene[S.RUN_BEST_MULTIPLIER],
            bossParticipation: p.participation,
            upgrades: {
                wingmenEarned: p.scene[S.UPG_WINGMEN_EARNED] | 0,
                wingmenLost: p.scene[S.UPG_WINGMEN_LOST] | 0,
                overclockEarned: p.scene[S.UPG_OVERCLOCK_EARNED] | 0,
                overclockLost: p.scene[S.UPG_OVERCLOCK_LOST] | 0,
                anchorEarned: p.scene[S.UPG_ANCHOR_EARNED] | 0,
                ...(bays[i] ? { bay: bays[i] } : {}),
            },
        }));
        const mask = players[0].scene[BOSS_AT + BOSS.DEFEATED_MASK];
        this.result = {
            rules: run.rules,
            profile: profiles[0],
            players: summaries,
            loadouts: run.loadouts,
            loadoutVersion: run.loadoutVersion,
            score: players[0].teamScore,
            wave: players[0].scene[S.WAVE],
            elapsedMs: players[0].scene[S.GAME_MS],
            bossKills: players[0].scene[S.BOSS_KILLS],
            bossMask: mask,
            ...(run.level ? { levelRun: levelFacts(players[0].scene, run.level, players) } : {}),
        };
        if (!run.level) summaries.forEach((p) => this.records.record(p.profile, run.rules, p));
        summaries.forEach((p) => this.bossRecords.record(p.profile, mask));
        this.run = null;
        return true;
    }
}
