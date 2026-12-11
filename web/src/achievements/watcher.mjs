// Pure AchievementWatcher (nextSteps.md C4).
// Reads scene, stats, result, campaign, bossRecords, and S9 upgrade state without
// ever mutating the engine — replays earn the exact same set.
import { BOSS, BOSS_AT, S } from '../runtime/scene-layout.mjs';
import { KINDS } from '../boss/scene.mjs';
import { ACT1_LEVELS, LEVELS, STAR_PAR, starCount } from '../state/campaign-data.mjs';
import { UPGRADE_MODS, modRank } from '../screens/play/upgrade-bay.mjs';

const ACT1_BOSS_IDS = KINDS.slice(0, 6).map((k) => k.id);
const ACT2_BOSS_IDS = KINDS.slice(12, 18).map((k) => k.id);

export class AchievementWatcher {
    constructor(store) {
        this.store = store;
        this.resetRun();
    }
    resetRun() {
        this.runEarned = [];
        this.prevBossActive = false;
        this.prevWave = 0;
        this.prevLives = 0;
        this.prevDestroyed = 0;
        this.prevGameMs = 0;
        this.maxChainStartMs = null;
        this.waveHadMaxChain = false;
        this.waveLastLife = false;
    }
    #grant(profile, key) {
        if (this.store.grant(profile, key)) {
            this.runEarned.push(key);
            return [key];
        }
        return [];
    }
    #raise(profile, counter, value) {
        const list = this.store.raiseCounter(profile, counter, value);
        this.runEarned.push(...list);
        return list;
    }
    #add(profile, counter, delta) {
        const list = this.store.addCounter(profile, counter, delta);
        this.runEarned.push(...list);
        return list;
    }
    /** Called once per live gameplay tick (never earns in Practice or Demo). */
    observeTick({
        profile = 0,
        scene,
        stats = null,
        bay = null,
        players = null,
        bossRecords = null,
    }) {
        if (!scene || scene[S.PRACTICE] || scene[S.STATE] === 4) return [];
        const gameMs = scene[S.GAME_MS];
        if (gameMs < this.prevGameMs) this.resetRun();
        this.prevGameMs = gameMs;

        const earned = [];
        const push = (keys) => earned.push(...keys);
        const state = scene[S.STATE] | 0;
        const wave = scene[S.WAVE] | 0;
        const lives = scene[S.LIVES] | 0;
        const prestige = scene[S.PRESTIGE] | 0;
        const mult = scene[S.MULTIPLIER] | 0;
        const cap = 5 + prestige;

        // Cumulative rocks destroyed (delta since last tick)
        const destroyed = scene[S.RUN_DESTROYED] | 0;
        if (destroyed > this.prevDestroyed) {
            push(this.#add(profile, 'rocksDestroyed', destroyed - this.prevDestroyed));
            this.prevDestroyed = destroyed;
        }

        // Score & Prestige thresholds
        if (scene[S.SCORE] >= 100_000) push(this.#raise(profile, 'bestScore', scene[S.SCORE]));
        if (prestige >= 1) push(this.#raise(profile, 'maxPrestige', prestige));
        if (!scene[S.LEVEL_INDEX] && scene[S.START_PRESTIGE] >= 1)
            push(this.#grant(profile, 'prestige_start'));
        if (!scene[S.LEVEL_INDEX] && wave > 30) push(this.#grant(profile, 'full_circuit'));

        // Max chain held for 10 s
        if (state === 2 && mult >= cap && scene[S.CHAIN_MS] > 0) {
            if (this.maxChainStartMs === null) this.maxChainStartMs = gameMs;
            else if (gameMs - this.maxChainStartMs >= 10_000)
                push(this.#grant(profile, 'max_chain'));
            this.waveHadMaxChain = true;
        } else {
            this.maxChainStartMs = null;
        }
        if (lives === 1) this.waveLastLife = true;

        // Wave advance check (Close shave: cleared wave on last life at max multiplier)
        if (this.prevWave > 0 && wave > this.prevWave) {
            if (this.waveLastLife && this.waveHadMaxChain && lives === 1)
                push(this.#grant(profile, 'close_shave'));
            this.waveHadMaxChain = false;
            this.waveLastLife = lives === 1;
        }
        this.prevWave = wave;

        // Rough launch (hidden): lose a life on wave 1 within 5 s
        if (this.prevLives > 0 && lives < this.prevLives && wave === 1 && gameMs <= 5000)
            push(this.#grant(profile, 'first_rock'));
        this.prevLives = lives;

        // Fully loaded: multishot + 2x fire active together
        if (scene[S.MULTISHOT_MS] > 0 && (stats?.doubleFireMs || 0) > 0)
            push(this.#grant(profile, 'fully_loaded'));

        // Boss defeat edge (BOSS_ACTIVE 1 -> 0 while alive/playing)
        const bossActive = !!scene[S.BOSS_ACTIVE];
        if (this.prevBossActive && !bossActive && state === 2) {
            if ((scene[BOSS_AT + BOSS.HITS_TAKEN] | 0) === 0)
                push(this.#grant(profile, 'untouched'));
            const tier = scene[BOSS_AT + BOSS.TIER] | 0;
            if (tier >= 1) push(this.#raise(profile, 'maxBossTier', tier));
            if (players?.length >= 2 && players.every((p) => p.alive))
                push(this.#grant(profile, 'synchronized'));
        }
        this.prevBossActive = bossActive;

        // S9 Upgrade Bay achievements (Endless only)
        if (bay && !scene[S.LEVEL_INDEX]) {
            let totalRanks = 0;
            let maxedAny = false;
            for (const mod of UPGRADE_MODS) {
                const r = modRank(bay, mod.id);
                totalRanks += r;
                if (mod.id < 8 && r >= mod.max) maxedAny = true;
            }
            if (maxedAny) push(this.#grant(profile, 'maxed_out'));
            if (totalRanks >= 10) push(this.#grant(profile, 'loaded_build'));
        }

        if (bossRecords) push(this.syncBossRecords(profile, bossRecords));
        return earned;
    }

    /** Called once when a run finishes (never earns in Practice). */
    observeResult({ profile = 0, result, campaign = null, bossRecords = null }) {
        if (!result || result.rules?.practice) return [];
        const earned = [];
        const push = (keys) => earned.push(...keys);

        if (result.score >= 100_000) push(this.#raise(profile, 'bestScore', result.score));
        if (result.shots >= 200 && result.hits / result.shots >= 0.9)
            push(this.#grant(profile, 'sharpshooter'));
        if (result.players?.length >= 2) push(this.#grant(profile, 'wingmates'));
        if (!result.levelRun && result.wave > 30) push(this.#grant(profile, 'full_circuit'));

        const level = result.levelRun;
        if (level?.cleared) {
            if (level.livesLost === 0) push(this.#grant(profile, 'iron_hull'));
            const pilot = level.pilots?.find((p) => p.profile === profile) ?? level.pilots?.[0];
            if (pilot && (pilot.stars & STAR_PAR) !== 0) push(this.#grant(profile, 'speedrunner'));
        }

        if (campaign) push(this.syncCampaign(profile, campaign));
        if (bossRecords) push(this.syncBossRecords(profile, bossRecords));
        return earned;
    }

    syncCampaign(profile, campaign) {
        const earned = [];
        const p = campaign?.profile?.(profile);
        if (!p) return earned;
        let totalStars = 0;
        let act1 = 0;
        let act2 = 0;
        for (const info of LEVELS) {
            const entry = p.levels?.[info.level];
            if (!entry) continue;
            totalStars += starCount(entry.stars || 0);
            if (entry.cleared) {
                if (info.level <= ACT1_LEVELS) act1++;
                else act2++;
            }
        }
        if (act1 >= ACT1_LEVELS) earned.push(...this.#grant(profile, 'act1_clear'));
        if (act2 >= ACT1_LEVELS) earned.push(...this.#grant(profile, 'act2_clear'));
        if (totalStars > 0) earned.push(...this.#raise(profile, 'stars', totalStars));
        return earned;
    }

    syncBossRecords(profile, bossRecords) {
        const earned = [];
        const counts = bossRecords?.profiles?.[profile];
        if (!counts) return earned;
        const total = Object.values(counts).reduce((a, b) => a + (b || 0), 0);
        if (total > 0) earned.push(...this.#raise(profile, 'bossKills', total));
        if (ACT1_BOSS_IDS.every((id) => (counts[id] || 0) > 0))
            earned.push(...this.#grant(profile, 'act1_bosses'));
        if (ACT2_BOSS_IDS.every((id) => (counts[id] || 0) > 0))
            earned.push(...this.#grant(profile, 'act2_bosses'));
        return earned;
    }

    /** Hidden meta achievements (non-gameplay UI triggers). */
    observeMeta(profile, id) {
        return this.#grant(profile, id);
    }
}
