import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './render-harness.mjs';
import { S, BLOCKS, recordAt, SCENE_FLOATS } from '../src/runtime/scene-layout.mjs';
import { ROCK_KINDS } from '../src/render/rocks-data.mjs';
import { SceneObserver } from '../src/render/scene-observer.mjs';
import { EffectsLayer } from '../src/render/layers/effects.mjs';
import { drawMeteors } from '../src/render/backgrounds.mjs';

const makeScene = (ms = 1000) => {
    const s = new Float32Array(SCENE_FLOATS);
    s[S.STATE] = 2;
    s[S.GAME_MS] = ms;
    s[S.VISUAL_MS] = ms;
    s[S.SHIP_ALIVE] = 1;
    s[S.SHIP_X] = 120;
    s[S.SHIP_Y] = 135;
    return s;
};

test('vfx.json manifest contains all expected animation sets', () => {
    const cells = JSON.parse(readFileSync(new URL('../assets/vfx.json', import.meta.url)));
    const expected = [
        ['vfx-blast-sm', 8],
        ['vfx-blast-md', 8],
        ['vfx-blast-lg', 8],
        ['vfx-plasma-blast', 8],
        ['vfx-ship-death', 10],
        ['vfx-hit-spark', 6],
        ['vfx-ricochet', 6],
        ['vfx-shield-cyan', 8],
        ['vfx-shield-amber', 8],
        ['vfx-shield-block', 8],
        ['vfx-warp-in', 8],
        ['vfx-collect', 7],
        ['vfx-emp', 8],
        ['vfx-arc-bolt', 4],
        ['vfx-mine-orb', 4],
    ];
    for (const [prefix, count] of expected) {
        for (let i = 0; i < count; i++) {
            const cell = cells[`${prefix}-${i}`];
            assert.ok(cell && cell.w > 0 && cell.h > 0, `missing ${prefix}-${i}`);
        }
    }
    const strips = JSON.parse(
        readFileSync(new URL('../assets/vfx/vfxsmith.json', import.meta.url)),
    );
    for (const slug of [
        'homing-missile',
        'rocket',
        'star-fall',
        'fireball',
        'black-hole',
        'void-orb',
        'arcane-beam',
    ]) {
        const s = strips[slug];
        assert.ok(s && s.frames > 0 && s.w > 0 && s.h > 0, `missing strip ${slug}`);
    }
});

test('SceneObserver emits VFX events for combat states and expires them', () => {
    const obs = new SceneObserver();
    const s0 = makeScene(1000);
    s0[S.SHIELD] = 1;
    s0[S.BOSS_ACTIVE] = 1;
    s0[S.BOSS_X] = 360;
    s0[S.BOSS_Y] = 120;
    s0[S.BOSS_HEALTH] = 100;
    const r0 = recordAt(BLOCKS.ROCKS, 0);
    const e0 = recordAt(BLOCKS.ROCK_EXTRA, 0);
    s0[r0] = 1;
    s0[r0 + 1] = 200;
    s0[r0 + 2] = 90;
    s0[r0 + 5] = 0;
    s0[e0] = ROCK_KINDS.MINE;
    const r1 = recordAt(BLOCKS.ROCKS, 1);
    const e1 = recordAt(BLOCKS.ROCK_EXTRA, 1);
    s0[r1] = 1;
    s0[r1 + 1] = 250;
    s0[r1 + 2] = 140;
    s0[e1] = ROCK_KINDS.IRON;
    s0[e1 + 1] = 3;
    s0[e1 + 2] = 0;
    obs.observe(s0);

    const s1 = new Float32Array(s0);
    s1[S.GAME_MS] = 1050;
    s1[S.VISUAL_MS] = 1050;
    s1[r0] = 0; // mine destroyed -> plasma-blast
    s1[e1 + 2] = 1; // iron clang -> ricochet
    s1[S.SHIELD] = 0; // shield absorbed hit -> shield-block
    s1[S.BOSS_HEALTH] = 92; // boss hit -> hit-spark
    s1[S.COLLECT_CUE_MS] = 600; // pickup collected -> collect
    s1[S.COLLECT_X] = 130;
    s1[S.COLLECT_Y] = 135;
    s1[S.UPG_EVENT_SEQ] = 1;
    s1[S.UPG_EVENT_KIND] = 4; // shockwave -> emp
    s1[S.UPG_EVENT_X] = 120;
    s1[S.UPG_EVENT_Y] = 135;
    obs.observe(s1);

    const kinds = new Set(obs.effects.map((e) => e.kind));
    for (const k of ['plasma-blast', 'ricochet', 'shield-block', 'hit-spark', 'collect', 'emp'])
        assert.ok(kinds.has(k), `expected VFX kind ${k}`);

    // Ship death then respawn warp-in
    const s2 = new Float32Array(s1);
    s2[S.GAME_MS] = 1100;
    s2[S.VISUAL_MS] = 1100;
    s2[S.SHIP_ALIVE] = 0;
    obs.observe(s2);
    assert.ok(obs.effects.some((e) => e.kind === 'ship-death'));

    const s3 = new Float32Array(s2);
    s3[S.GAME_MS] = 1200;
    s3[S.VISUAL_MS] = 1200;
    s3[S.SHIP_ALIVE] = 1;
    obs.observe(s3);
    assert.ok(obs.effects.some((e) => e.kind === 'warp-in'));

    // After enough time, all effects expire cleanly
    const s4 = new Float32Array(s3);
    s4[S.GAME_MS] = 3000;
    s4[S.VISUAL_MS] = 3000;
    obs.observe(s4);
    assert.equal(obs.effects.length, 0);
});

test('EffectsLayer draws animated VFX sprites and respects reduced motion', () => {
    const drawn = [];
    const px = {
        art: {
            sprites: {
                'vfx-emp-0': { x: 0, y: 0, w: 44, h: 44 },
                'vfx-emp-2': { x: 88, y: 0, w: 44, h: 44 },
                'vfx-emp-4': { x: 176, y: 0, w: 44, h: 44 },
                'vfx-emp-5': { x: 220, y: 0, w: 44, h: 44 },
            },
        },
        sprite(name, x, y, scale, alpha) {
            drawn.push({ name, x, y, alpha });
        },
        text() {},
    };
    const ctx = { globalAlpha: 1, globalCompositeOperation: 'source-over', drawImage() {} };
    const layer = new EffectsLayer();
    const observer = {
        effects: [{ x: 100, y: 80, time: 1000, kind: 'emp', duration: 400 }],
        pops: [],
    };
    layer.draw({ ctx, px, observer, time: 1200, reduced: false });
    assert.equal(drawn[0].name, 'vfx-emp-4');
    assert.equal(drawn[0].x, 78);
    assert.equal(drawn[0].y, 58);

    // Halfway between frames 4 and 5 both cells draw fully opaque (no dimming dip).
    drawn.length = 0;
    layer.draw({ ctx, px, observer, time: 1225, reduced: false });
    assert.deepEqual(
        drawn.map((d) => [d.name, d.alpha]),
        [
            ['vfx-emp-4', 1],
            ['vfx-emp-5', 1],
        ],
    );

    drawn.length = 0;
    layer.draw({ ctx, px, observer, time: 1200, reduced: true });
    assert.equal(drawn[0].name, 'vfx-emp-2');
    assert.equal(drawn[0].alpha, 0.5);
});

test('background meteors move a small step every 60 fps frame, only left and down', () => {
    let heads = [];
    const ctx = {
        globalAlpha: 1,
        fillStyle: '',
        fillRect(x, y) {
            // The first white pixel of each meteor is its head.
            if (this.fillStyle === '#ffffff' && this.globalAlpha > 0) heads.push([x, y]);
        },
    };
    let previous = null,
        moving = 0;
    for (let time = 0; time < 20000; time += 1000 / 60) {
        heads = [];
        drawMeteors(ctx, time, 1);
        const head = heads.filter((_, i) => i % 2 === 0)[0];
        if (head && previous) {
            const [dx, dy] = [head[0] - previous[0], head[1] - previous[1]];
            if (Math.abs(dx) < 20) {
                assert.ok(dx <= 0 && dy >= 0, `meteor moved ${dx},${dy}`);
                assert.ok(Math.hypot(dx, dy) <= 6, `meteor jumped ${dx},${dy}`);
                if (dx || dy) moving++;
            }
        }
        previous = head ?? null;
    }
    assert.ok(moving > 20, 'meteors appear and move');
});
