import test from 'node:test';
import assert from 'node:assert/strict';
import './render-harness.mjs';
import { S, BLOCKS, SCENE_FLOATS } from '../src/runtime/scene-layout.mjs';
import { PlayersLayer } from '../src/render/layers/players.mjs';
import { LoadoutShotsLayer } from '../src/render/layers/loadout-shots.mjs';
import { NOVA_COLOURS } from '../src/render/layers/nova-pulse.mjs';

function makeRecorder() {
    const fills = new Set();
    const rects = [];
    const ctx = {
        fillStyle: '',
        strokeStyle: '',
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        save() {},
        restore() {},
        drawImage() {},
        fillRect(x, y, w, h) {
            assert(
                Number.isFinite(x) &&
                    Number.isFinite(y) &&
                    Number.isFinite(w) &&
                    Number.isFinite(h),
                `finite rect (${x},${y},${w},${h})`,
            );
            fills.add(String(this.fillStyle).toLowerCase());
            rects.push([x, y, w, h]);
        },
        beginPath() {},
        arc() {},
        stroke() {},
        translate() {},
        rotate() {},
    };
    const rays = [];
    const px = {
        ray(...args) {
            rays.push(args);
        },
        box() {},
        sprite() {},
        text() {},
    };
    return { ctx, px, fills, rects, rays };
}

test('Nova Pulse charge draws radial icon-matched rings + orange core instead of a laser ray', () => {
    const layer = new PlayersLayer();
    const scene = new Float32Array(SCENE_FLOATS);
    scene[S.SHIP_ALIVE] = 1;
    scene[S.SHIP_X] = 120;
    scene[S.SHIP_Y] = 135;
    scene[S.AIM_X] = 1;
    scene[S.AIM_Y] = 0;
    scene[S.CHARGING] = 1;
    scene[S.CHARGE_MS] = 510;
    scene[S.SECONDARY_WINDUP] = 600;
    scene[S.LOADOUT_ENABLED] = 1;
    scene[S.SECONDARY_TYPE] = 2; // nova-pulse

    const nova = makeRecorder();
    layer.draw({
        ctx: nova.ctx,
        px: nova.px,
        scene,
        hulls: ['lancer'],
        observer: { readyUntil: 0 },
    });
    // Only the 2 short thruster rays on the ship itself — no 560 px laser aim ray!
    assert.equal(
        nova.rays.filter((args) => args[4] === 560).length,
        0,
        'Nova Pulse charge must not draw a straight laser aim ray',
    );
    for (const hex of Object.values(NOVA_COLOURS))
        assert(nova.fills.has(hex), `expected Nova charge colour ${hex}`);

    // Beam secondary still draws the 560 px straight aim ray unchanged.
    scene[S.SECONDARY_TYPE] = 0;
    const beam = makeRecorder();
    layer.draw({
        ctx: beam.ctx,
        px: beam.px,
        scene,
        hulls: ['vanguard'],
        observer: { readyUntil: 0 },
    });
    assert.equal(beam.rays.filter((args) => args[4] === 560).length, 1);
});

test('Nova Pulse detonation renders concentric icon bands and core across all phases', () => {
    const shots = new LoadoutShotsLayer();
    const players = new PlayersLayer();

    for (const age of [60, 168, 312, 450, 552]) {
        const scene = new Float32Array(SCENE_FLOATS);
        scene[S.LOADOUT_ENABLED] = 1;
        scene[S.SECONDARY_TYPE] = 2;
        const n = BLOCKS.LOADOUT_SHOTS.at;
        scene[n] = 1;
        scene[n + 1] = 200;
        scene[n + 2] = 135;
        scene[n + 3] = 3; // PULSE
        scene[n + 4] = 1; // secondary
        scene[n + 5] = age;
        scene[n + 6] = 600;

        const rec = makeRecorder();
        shots.draw({ ctx: rec.ctx, scene });
        players.novaOverlay({ ctx: rec.ctx }, scene);

        assert(rec.rects.length > 40, `age ${age}: expected crisp pixel ring spans`);
        assert(rec.fills.has(NOVA_COLOURS.cyanDark), `age ${age}: cyanDark outer band`);
        assert(rec.fills.has(NOVA_COLOURS.cyan), `age ${age}: cyan mid band`);
        if (age < 400) {
            assert(rec.fills.has(NOVA_COLOURS.cream), `age ${age}: cream inner crest`);
            assert(rec.fills.has(NOVA_COLOURS.orange), `age ${age}: orange nova core`);
        }
    }
});
