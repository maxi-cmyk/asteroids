import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleHtml } from '../tools/assemble-html.mjs';
import { PlayersLayer } from '../src/render/layers/players.mjs';
import { SCENE_FLOATS, S } from '../src/runtime/scene-layout.mjs';
import { SECONDARIES, SLOTS } from '../src/ship/catalogue.mjs';
import { CampaignProgress } from '../src/state/campaign.mjs';
import { Loadouts } from '../src/state/loadouts.mjs';
import { createUnlocks } from '../src/boss/unlocks.mjs';
import { HULLS } from '../src/state/hangar.mjs';

const memory = (seed = {}) => {
    const data = new Map(Object.entries(seed));
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), data };
};

test('ready flash shows the equipped secondary name instead of hardcoding LASER READY', () => {
    const layer = new PlayersLayer();
    for (let index = 0; index < SECONDARIES.length; index++) {
        const scene = new Float32Array(SCENE_FLOATS);
        scene[S.SHIP_ALIVE] = 1;
        scene[S.SHIP_X] = 100;
        scene[S.SHIP_Y] = 135;
        scene[S.INVINCIBLE_MS] = 50; // blink-off frame skips DOM glow canvas creation in Node
        scene[S.AIM_X] = 1;
        scene[S.VISUAL_MS] = 1000;
        scene[S.LOADOUT_ENABLED] = 1;
        scene[S.SECONDARY_TYPE] = index;
        const drawn = [];
        const px = {
            ray() {},
            box() {},
            sprite() {},
            text(label) {
                drawn.push(label);
            },
        };
        const ctx = {
            fillStyle: '',
            globalAlpha: 1,
            fillRect() {},
            save() {},
            restore() {},
            beginPath() {},
            arc() {},
            fill() {},
            createRadialGradient() {
                return { addColorStop() {} };
            },
        };
        layer.draw({
            px,
            ctx,
            scene,
            hulls: ['vanguard'],
            paints: ['cobalt'],
            observer: { readyUntil: 2000 },
            players: null,
        });
        const expected = `${SECONDARIES[index].name.toUpperCase()} READY`;
        assert.deepEqual(drawn, [expected]);
        assert.equal(drawn.includes('LASER READY'), false);
    }
});

test('devUnlock markup and meta tag appear only when devUnlock is enabled', () => {
    const release = assembleHtml();
    const normalDev = assembleHtml(undefined, { developer: true });
    const unlockedDev = assembleHtml(undefined, { developer: true, devUnlock: true });

    assert.doesNotMatch(release, /name="dev-unlock"/);
    assert.doesNotMatch(release, /id="devBadge"/);
    assert.doesNotMatch(normalDev, /name="dev-unlock"/);
    assert.doesNotMatch(normalDev, /id="devBadge"/);
    assert.match(unlockedDev, /<meta name="dev-unlock" content="1" \/>/);
    assert.match(unlockedDev, /id="devBadge"/);
});

test('devUnlock unlocks all levels, endless, prestige starts, hulls and loadouts', () => {
    const storage = memory();
    const campaign = new CampaignProgress(storage, null, { unlockAll: true });
    for (const profile of [0, 1]) {
        assert.equal(campaign.openLevels(profile), 12);
        assert.equal(campaign.endlessOpen(profile), true);
        assert.ok(campaign.maxStartPrestige(profile) >= 9);
    }

    const loadouts = new Loadouts(storage, { unlockAll: true });
    for (const profile of [0, 1]) {
        for (const [slot, items] of Object.entries(SLOTS)) {
            for (const item of items) {
                assert.equal(loadouts.owns(profile, slot, item.id), true);
            }
        }
        assert.equal(loadouts.equip(profile, 'secondary', 'arc-volley'), true);
    }

    const unlocks = createUnlocks(storage, { unlockAll: true });
    assert.equal(unlocks.all, true);
    for (const profile of [0, 1]) {
        for (const hull of HULLS) {
            assert.equal(unlocks.isUnlocked(profile, hull.id), true);
        }
    }
});
