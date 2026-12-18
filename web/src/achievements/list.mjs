// Declarative achievement catalogue (nextSteps.md C4).
// Pure data: no DOM, no storage, no engine imports.
// Icon index maps to web/assets/ui/achievements.png (7 x 16px icons):
//   0: trophy, 1: campaign, 2: bosses, 3: combat, 4: endless, 5: coop, 6: hidden

export const ACHIEVEMENT_CATEGORIES = Object.freeze({
    campaign: { label: 'Campaign', icon: 1 },
    bosses: { label: 'Bosses', icon: 2 },
    combat: { label: 'Combat & Score', icon: 3 },
    endless: { label: 'Endless & Bay', icon: 4 },
    coop: { label: 'Co-op', icon: 5 },
    hidden: { label: 'Hidden', icon: 6 },
});

export const ACHIEVEMENTS = Object.freeze([
    // Campaign (5)
    {
        id: 'act1_clear',
        name: 'Act 1 cleared',
        desc: 'Clear all 6 Act 1 campaign levels.',
        category: 'campaign',
    },
    {
        id: 'act2_clear',
        name: 'Act 2 cleared',
        desc: 'Clear all 6 Act 2 campaign levels.',
        category: 'campaign',
    },
    {
        id: 'star_pilot',
        name: 'Star pilot',
        desc: 'Earn 12 / 24 / 36 campaign stars.',
        category: 'campaign',
        counter: 'stars',
        tiers: [12, 24, 36],
    },
    {
        id: 'iron_hull',
        name: 'Iron hull',
        desc: 'Clear any campaign level without losing a life.',
        category: 'campaign',
    },
    {
        id: 'speedrunner',
        name: 'Under par',
        desc: 'Clear any campaign level under its par time.',
        category: 'campaign',
    },

    // Bosses (5)
    {
        id: 'act1_bosses',
        name: 'Act 1 slayer',
        desc: 'Defeat all 6 Act 1 main bosses.',
        category: 'bosses',
    },
    {
        id: 'act2_bosses',
        name: 'Act 2 slayer',
        desc: 'Defeat all 6 Act 2 main bosses.',
        category: 'bosses',
    },
    {
        id: 'untouched',
        name: 'Untouched',
        desc: 'Defeat any boss or mini-boss without taking a hit.',
        category: 'bosses',
    },
    {
        id: 'tiered_up',
        name: 'Tiered up',
        desc: 'Defeat a Tier II, III, or IV boss.',
        category: 'bosses',
        counter: 'maxBossTier',
        tiers: [1, 2, 3],
    },
    {
        id: 'boss_hunter',
        name: 'Boss hunter',
        desc: 'Defeat 10 / 50 / 200 bosses and mini-bosses in total.',
        category: 'bosses',
        counter: 'bossKills',
        tiers: [10, 50, 200],
    },

    // Combat & Score (6)
    {
        id: 'high_roller',
        name: 'High roller',
        desc: 'Reach 100k / 1M / 10M score in a single run.',
        category: 'combat',
        counter: 'bestScore',
        tiers: [100_000, 1_000_000, 10_000_000],
    },
    {
        id: 'max_chain',
        name: 'Max chain',
        desc: 'Reach the multiplier cap and hold it for 10 s.',
        category: 'combat',
    },
    {
        id: 'quarryman',
        name: 'Quarryman',
        desc: 'Destroy 500 / 5,000 / 25,000 asteroids in total.',
        category: 'combat',
        counter: 'rocksDestroyed',
        tiers: [500, 5_000, 25_000],
    },
    {
        id: 'sharpshooter',
        name: 'Sharpshooter',
        desc: 'Finish a run with 90%+ accuracy and at least 200 shots.',
        category: 'combat',
    },
    {
        id: 'close_shave',
        name: 'Close shave',
        desc: 'Clear a wave on your last life at the multiplier cap.',
        category: 'combat',
    },
    {
        id: 'fully_loaded',
        name: 'Fully loaded',
        desc: 'Have Multishot and 2× Fire active at the same time.',
        category: 'combat',
    },

    // Endless & S9 Upgrade Bay (5)
    {
        id: 'full_circuit',
        name: 'Full circuit',
        desc: 'Clear Wave 30 in Endless mode.',
        category: 'endless',
    },
    {
        id: 'prestige',
        name: 'Prestige',
        desc: 'Reach Prestige 1 / 3 / 5 in Endless mode.',
        category: 'endless',
        counter: 'maxPrestige',
        tiers: [1, 3, 5],
    },
    {
        id: 'prestige_start',
        name: 'Deep jump',
        desc: 'Start an Endless run at Prestige 1 or higher.',
        category: 'endless',
    },
    {
        id: 'maxed_out',
        name: 'Maxed out',
        desc: 'Max out any Upgrade Bay track in Endless mode.',
        category: 'endless',
    },
    {
        id: 'loaded_build',
        name: 'Loaded build',
        desc: 'Hold 10 or more Upgrade Bay ranks in a single Endless run.',
        category: 'endless',
    },

    // Co-op (2)
    {
        id: 'wingmates',
        name: 'Wingmates',
        desc: 'Complete a local co-op run.',
        category: 'coop',
    },
    {
        id: 'synchronized',
        name: 'Synchronized',
        desc: 'Defeat a boss in co-op with both pilots alive.',
        category: 'coop',
    },

    // Hidden (3)
    {
        id: 'first_rock',
        name: 'Rough launch',
        desc: 'Lose a life on Wave 1 within 5 seconds.',
        category: 'hidden',
        hidden: true,
    },
    {
        id: 'mid_boss_scholar',
        name: 'Field manual',
        desc: 'Open How to Play during an active boss fight.',
        category: 'hidden',
        hidden: true,
    },
    {
        id: 'attract_watcher',
        name: 'Arcade regular',
        desc: 'Watch the Home demo for 2 minutes.',
        category: 'hidden',
        hidden: true,
    },
]);

export const ACHIEVEMENT_BY_ID = Object.freeze(
    Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])),
);

export const TIER_NAMES = Object.freeze(['Bronze', 'Silver', 'Gold']);

/** Tiered key for storage (e.g. `quarryman:1`), or plain `id` for single-step achievements. */
export const tierKey = (id, tierIndex) => (tierIndex === undefined ? id : `${id}:${tierIndex}`);

/** Human-readable title for a stored unlock key. */
export function achievementLabel(key) {
    const [id, tier] = key.split(':');
    const def = ACHIEVEMENT_BY_ID[id];
    if (!def) return key;
    if (tier === undefined) return def.name;
    const t = Number(tier);
    return `${def.name} (${TIER_NAMES[t] ?? `Tier ${t + 1}`})`;
}

/** Valid unlock keys (used by store/save validators to drop unknown keys). */
export const VALID_UNLOCK_KEYS = Object.freeze(
    new Set(
        ACHIEVEMENTS.flatMap((a) => (a.tiers ? a.tiers.map((_, i) => tierKey(a.id, i)) : [a.id])),
    ),
);

export const VALID_COUNTERS = Object.freeze(
    new Set(ACHIEVEMENTS.map((a) => a.counter).filter(Boolean)),
);
