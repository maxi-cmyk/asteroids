// The Arbiter (nextSteps.md C3.2): the walk on its rail, the turning head, only the front mask
// hurt, contempt and the wax seals, and the moving weak point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARBITER, JURORS } from '../../src/boss/scene.mjs';
import {
    ATTACK,
    ENTRANCE,
    HAZARD,
    PART,
    S,
    SHOT,
    bossHazards,
    bossShots,
    phaseGame,
    bossParts,
    bossState,
    practiceGame,
    set,
    ticks,
    until,
} from './harness.mjs';

const ARBITER_KIND = 17;
const AUX = {
    face: 0,
    contempt: 2,
    pull: 4,
    yaw: 5,
    convict: 6,
    weak: 8,
    weakX: 9,
    weakY: 10,
    at: 11,
};
const AR = { gavel: 157, scales: 159 }; // the gavel strike and the scales weigh-in

// bossState's aux is a live view of the scene: copy it to keep a snapshot.
const snap = (game) => {
    const s = bossState(game.scene());
    return { ...s, aux: [...s.aux] };
};
async function arbiter(seed = 7) {
    const game = await practiceGame(ARBITER_KIND, 0, seed);
    ticks(game, ENTRANCE);
    set(game, 5, 1e9); // the ship cannot be hit
    return game;
}

test('the Arbiter walks its rail between attacks, in steps, never leaving it', async () => {
    const game = await arbiter();
    set(game, 11, 1e9); // no attacks
    set(game, 12, 1e9); // and no summons (it rises for those: see the juror tests)
    const seen = [];
    for (let i = 0; i < 1000; i++) {
        ticks(game, 1);
        const s = snap(game);
        seen.push(s);
        assert(s.x >= 340 - 0.5 && s.x <= 430 + 0.5, `x ${s.x}`);
        assert(s.y >= 128 - 0.5 && s.y <= 184 + 0.5, `y ${s.y}`);
    }
    const xs = seen.map((s) => s.x),
        ys = seen.map((s) => s.y);
    assert(Math.max(...ys) - Math.min(...ys) > 10 || Math.max(...xs) - Math.min(...xs) > 10);
    // The walk phase advances with distance walked (the renderer swings the legs by it).
    assert(seen.at(-1).aux[13] > seen[0].aux[13]);
});

test('it stands still while an attack runs', async () => {
    const game = await arbiter();
    set(game, 10, AR.gavel);
    until(game, (s) => s.attack === AR.gavel && s.attackMs > 0, 200);
    const at = bossState(game.scene());
    until(
        game,
        (s) => {
            assert.equal(s.x, at.x);
            assert.equal(s.y, at.y);
            return s.attack !== AR.gavel;
        },
        400,
    );
});

test('the head turns on its own and brings every mask to the front', async () => {
    const game = await arbiter();
    set(game, 11, 1e9);
    const faces = new Set(),
        yaws = new Set();
    for (let i = 0; i < 1500; i++) {
        ticks(game, 1);
        const s = bossState(game.scene());
        faces.add(s.aux[AUX.face]);
        yaws.add(Math.round(s.aux[AUX.yaw] * 10));
    }
    assert.deepEqual([...faces].sort(), [0, 1, 2]);
    assert(yaws.size > 20, 'it turns smoothly through many angles');
});

test('only the front mask is hurt: Wrath more, Law normally, Mercy not at all (contempt)', async () => {
    const game = await arbiter();
    set(game, 11, 1e9);
    const hitHead = (face) => {
        until(game, (s) => s.aux[AUX.face] === face, 3000);
        const before = snap(game);
        set(game, 9, 0); // one primary hit on the head
        const after = snap(game);
        return [before.health - after.health, after.aux[AUX.contempt] - before.aux[AUX.contempt]];
    };
    assert.deepEqual(hitHead(0), [2, 0], 'Wrath takes 1.2x (at least one more)');
    assert.deepEqual(hitHead(1), [1, 0], 'Law takes the hit');
    assert.deepEqual(hitHead(2), [0, 1], 'Mercy takes nothing and adds contempt');
});

test('full contempt brings two wax seals; breaking one opens the 2x Conviction window', async () => {
    const game = await arbiter();
    set(game, 11, 1e9);
    for (let i = 0; i < 3; i++) {
        until(game, (s) => s.aux[AUX.face] === 2, 3000);
        set(game, 9, 0);
        ticks(game, 1);
    }
    const seals = bossParts(game.scene()).filter((p) => p.kind === PART.star);
    assert.equal(seals.length, 2);
    const hp = bossState(game.scene()).health;
    for (let i = 0; i < 3; i++) set(game, 9, seals[0].index);
    const s = bossState(game.scene());
    assert.equal(s.aux[AUX.convict], 1);
    assert.equal(s.aux[AUX.contempt], 0);
    assert(s.health < hp, 'a broken seal wounds the Arbiter');
    assert.equal(bossParts(game.scene()).filter((p) => p.kind === PART.star).length, 0);
});

test('the weak point twitches, then surfaces at the part the attack comes from', async () => {
    const game = await arbiter();
    set(game, 10, AR.scales);
    let tell = false,
        open = null;
    until(
        game,
        (s) => {
            if (s.aux[AUX.weak] < 0) tell = true;
            if (s.aux[AUX.weak] > 0 && !open) open = s;
            return open;
        },
        400,
    );
    assert(tell, 'a tell before it opens');
    assert.equal(open.aux[AUX.at], 2, 'the scales attack opens it at the heavy pan');
    assert(open.aux[AUX.weakX] < open.x - 40, 'the pan hangs left of the body');
});

// ---------------------------------------------------------------- its own attacks (stage 2)
const OWN = { strike: 157, volley: 158, weigh: 159, spokes: 160, lines: 161 };
const GATHER = 15;
async function own(id, phase = 1, { x = 80, y = 135, seed = 7 } = {}) {
    const game = await phaseGame(ARBITER_KIND, phase, seed);
    ticks(game, ENTRANCE);
    set(game, 8, 0);
    set(game, 11, 1e9);
    set(game, 12, 1e9); // no summons
    set(game, 3, x);
    set(game, 4, y);
    ticks(game, 1);
    set(game, 10, id);
    return game;
}
// Runs an attack to its end, collecting every hazard and shot seen and the gather codes.
function watch(game, id, limit = 600) {
    const hz = new Map(),
        shots = new Map(),
        gather = new Set();
    let started = false;
    for (let i = 0; i < limit; i++) {
        ticks(game, 1);
        const s = bossState(game.scene());
        if (s.attack === id) started = true;
        else if (started) break;
        gather.add(s.aux[GATHER]);
        for (const h of bossHazards(game.scene()))
            if (!hz.has(h.index + ':' + h.warnTotal + ':' + h.kind))
                hz.set(h.index + ':' + h.warnTotal + ':' + h.kind, {
                    ...h,
                    at: i,
                    boss: { x: s.x, y: s.y },
                });
        for (const b of bossShots(game.scene()))
            if (b.age <= 20 && !shots.has(b.index + ':' + b.family + ':' + i))
                shots.set(b.index + ':' + b.family + ':' + i, { ...b, at: i });
    }
    // A shot is first seen at age 0 or one tick: keep one per (index, family) start.
    const fresh = [...shots.values()].filter((b) => b.age <= 20);
    return { hazards: [...hz.values()], shots: fresh, gather, finished: started };
}

test('gavel strike: a warned line at your column, a warned shock ring, then embers', async () => {
    const game = await own(OWN.strike, 1, { x: 120, y: 100 });
    const { hazards, shots, gather, finished } = watch(game, OWN.strike);
    assert(finished);
    assert(gather.has(2), 'the gavel wrist gathers light');
    const line = hazards.find((h) => h.kind === HAZARD.lane);
    assert(
        line && Math.abs(line.x - 120) < 2 && line.warnTotal >= 900,
        'line warned 900 ms at your column',
    );
    const ring = hazards.find((h) => h.kind === HAZARD.ring);
    assert(
        ring && ring.warnTotal >= 700 && Math.abs(ring.x - 120) < 2,
        'the shock ring is warned at the impact',
    );
    const embers = shots.filter((b) => b.family === SHOT.ember);
    assert(embers.length >= 12, `${embers.length} embers`);
});

test('three-mask volley: each mask turns to you and fires its own pattern from its mouth', async () => {
    const game = await own(OWN.volley);
    const faces = [];
    const seen = { fire: 0, needle: 0, pellet: 0 };
    let aims = 0;
    for (let i = 0; i < 400; i++) {
        ticks(game, 1);
        const s = snap(game);
        if (s.attack !== OWN.volley) break;
        if (faces.at(-1) !== s.aux[AUX.face]) faces.push(s.aux[AUX.face]);
        for (const b of bossShots(game.scene())) {
            if (b.age >= 20 || b.family === SHOT.ember) continue; // new this tick; embers come from fireballs
            // From the head (the masks), not the pelvis.
            assert(
                Math.hypot(b.x - s.x, b.y - (s.y - 90)) < 30,
                `shot ${b.family} at ${b.x},${b.y}; head ${s.x},${s.y - 90}`,
            );
            if (b.family === SHOT.fireball) seen.fire++;
            if (b.family === SHOT.needle) seen.needle++;
            if (b.family === SHOT.pellet) seen.pellet++;
        }
        aims += bossHazards(game.scene()).filter((h) => h.kind === HAZARD.aim).length;
    }
    for (const f of [0, 1, 2]) assert(faces.includes(f), `mask ${f} came to the front`);
    assert(faces.indexOf(0) < faces.lastIndexOf(1) && faces.lastIndexOf(1) < faces.lastIndexOf(2));
    assert.equal(seen.fire, 3);
    assert.equal(seen.needle, 5);
    assert.equal(seen.pellet, 9, 'nine pellets: a curtain with one gap');
    assert(aims > 0, 'the needles are aimed (shown) first');
});

test('full contempt doubles the next volley, and is spent by it', async () => {
    // Fill contempt before the volley's first tick.
    const g2 = await phaseGame(ARBITER_KIND, 1, 7);
    ticks(g2, ENTRANCE);
    set(g2, 8, 0);
    set(g2, 11, 1e9);
    set(g2, 12, 1e9);
    ticks(g2, 1);
    for (let i = 0; i < 3; i++) {
        until(g2, (s) => s.aux[AUX.face] === 2, 3000);
        set(g2, 9, 0);
        ticks(g2, 1);
    }
    assert.equal(bossState(g2.scene()).aux[AUX.contempt], 3);
    set(g2, 10, OWN.volley);
    let fire = 0,
        needles = 0;
    for (let i = 0; i < 400; i++) {
        ticks(g2, 1);
        const s = bossState(g2.scene());
        if (s.attack !== OWN.volley && i > 2) break;
        for (const b of bossShots(g2.scene())) {
            if (b.age >= 20) continue;
            if (b.family === SHOT.fireball) fire++;
            if (b.family === SHOT.needle) needles++;
        }
    }
    assert.equal(fire, 6);
    assert.equal(needles, 10);
    assert.equal(bossState(g2.scene()).aux[AUX.contempt], 0);
});

test('scales weigh-in: the pans drop magnet rocks and the field pulls (not under calm forces)', async () => {
    const game = await own(OWN.weigh);
    const magnets = () => {
        const sc = game.scene();
        let n = 0;
        for (let i = 0; i < 24; i++) if (sc[64 + i * 8] && sc[2070 + i * 4] === 6) n++;
        return n;
    };
    let most = 0,
        pulled = false,
        opened = null;
    for (let i = 0; i < 260; i++) {
        ticks(game, 1);
        const s = snap(game);
        most = Math.max(most, magnets());
        if (s.aux[AUX.pull] === 1) pulled = true;
        if (s.aux[AUX.weak] > 0 && !opened) opened = s;
    }
    assert(most >= 2, `${most} magnet rocks`);
    assert(pulled);
    assert.equal(opened.aux[AUX.at], 2, 'the weak point is at the pan');
});

test('under calm forces the weigh-in does not pull (the pans still tip and drop rocks)', async () => {
    // A ship left alone ends where it started only if nothing pulls it.
    const drift = async (calm, attack) => {
        const game = await phaseGame(ARBITER_KIND, 1, 7);
        if (calm) game.api.web_boss_assist(0, 1);
        ticks(game, ENTRANCE);
        set(game, 8, 0);
        set(game, 11, 1e9);
        set(game, 12, 1e9);
        set(game, 3, 120);
        set(game, 4, 135);
        ticks(game, 1);
        if (attack) set(game, 10, OWN.weigh);
        let tipped = false;
        for (let i = 0; i < 200; i++) {
            ticks(game, 1);
            if (snap(game).aux[AUX.pull] === 1) tipped = true;
        }
        const sc = game.scene();
        return { x: sc[S.SHIP_X], y: sc[S.SHIP_Y], tipped };
    };
    const still = await drift(true, false),
        calm = await drift(true, true),
        live = await drift(false, true);
    assert(calm.tipped, 'the pans still tip under calm forces');
    assert(Math.hypot(calm.x - still.x, calm.y - still.y) < 0.01, 'and the ship is not moved');
    assert(Math.hypot(live.x - still.x, live.y - still.y) > 20, 'without calm forces it pulls');
});

test('the weak point surfaces where each of its own attacks comes from', async () => {
    // chest 0, gavel wrist 1, heavy pan 2, halo hub 3 (ARB_WEAK in arbiter/data.h)
    const where = [
        [OWN.strike, 1, 1],
        [OWN.volley, 1, 0],
        [OWN.weigh, 1, 2],
        [OWN.spokes, 2, 3],
        [OWN.lines, 2, 0],
    ];
    for (const [id, phase, at] of where) {
        const game = await own(id, phase);
        let open = null;
        for (let i = 0; i < 300 && !open; i++) {
            ticks(game, 1);
            const s = snap(game);
            if (s.aux[AUX.weak] > 0) open = s;
        }
        assert(open, `attack ${id} opens the weak point`);
        assert.equal(open.aux[AUX.at], at, `attack ${id}`);
        const dx = open.aux[AUX.weakX] - open.x,
            dy = open.aux[AUX.weakY] - open.y;
        // The chest and the halo sit on the body's line; the wrist is up and right; the pan left.
        if (at === 0) assert(Math.abs(dx) < 20 && dy < -20 && dy > -70, `chest ${dx},${dy}`);
        if (at === 1) assert(dx > 0 && dy < -20, `wrist ${dx},${dy}`);
        if (at === 2) assert(dx < -40, `pan ${dx},${dy}`);
        if (at === 3) assert(dy < -70, `halo ${dx},${dy}`);
    }
});

test('halo spokes (phase 2): three beams from the halo rim, warned, each sweeping 20 degrees', async () => {
    const game = await own(OWN.spokes, 2);
    const { hazards, gather } = watch(game, OWN.spokes);
    const beams = hazards.filter((h) => h.kind === HAZARD.beam);
    assert.equal(beams.length, 3);
    for (const b of beams) {
        assert(b.warnTotal >= 900);
        const head = { x: b.boss.x, y: b.boss.y - 90 };
        assert(Math.abs(Math.hypot(b.x - head.x, b.y - head.y) - 30) < 1, 'from the halo rim');
        assert(Math.abs(Math.abs(b.e - b.c) - 0.34) < 0.01, 'sweeps 20 degrees');
    }
    assert(gather.has(4), 'the halo gathers light');
});

test('sentence lanes (phase 2): columns with one break each march toward you, never more than two', async () => {
    const game = await own(OWN.lines, 2, { x: 60 });
    let most = 0,
        moved = false;
    const xs = new Map();
    for (let i = 0; i < 400; i++) {
        ticks(game, 1);
        const words = bossHazards(game.scene()).filter((h) => h.kind === HAZARD.lane && h.e === 24);
        most = Math.max(most, words.length);
        for (const w of words) {
            if (w.warn > 0) assert(w.warnTotal >= 900);
            if (xs.has(w.index) && w.x < xs.get(w.index) - 1) moved = true;
            xs.set(w.index, w.x);
        }
        if (!words.length && bossState(game.scene()).attack !== OWN.lines) break;
    }
    assert(most >= 2 && most <= 4, `${most} word lanes at once (two columns of two)`);
    assert(moved, 'the columns advance once written');
});

test('the pick never repeats an attack and uses only its own set in phases 1 and 2', async () => {
    for (const phase of [1, 2]) {
        const game = await phaseGame(ARBITER_KIND, phase, 3);
        ticks(game, ENTRANCE);
        const seen = [];
        for (let i = 0; i < 50 * 60 && seen.length < 8; i++) {
            ticks(game, 1);
            const a = bossState(game.scene()).attack;
            if (a > 0 && a !== seen.at(-1)) seen.push(a);
        }
        const allowed = phase === 1 ? [157, 158, 159] : [157, 158, 159, 160, 161];
        for (const a of seen) assert(allowed.includes(a), `attack ${a} in phase ${phase}`);
        assert(seen.length >= 4);
    }
});

// ---------------------------------------------------------------- the jurors (stage 3)
const jurors = (game) => bossParts(game.scene()).filter((p) => p.kind === PART.juror);
const CLASS_CAP = { wall: 1, ranged: 2, field: 1, charger: 1 };

test('it rises to call a juror, which arcs down from its halo seat to a marked spot', async () => {
    const game = await arbiter();
    set(game, 11, 1e9);
    set(game, 12, 0);
    let rose = false,
        first = null,
        landed = null;
    for (let i = 0; i < 400 && !landed; i++) {
        ticks(game, 1);
        const s = snap(game);
        if (s.aux[14] === ARBITER.move.rise) rose = true;
        const j = jurors(game)[0];
        if (j && !first) first = { ...j, boss: s };
        if (j && j.state === 1) landed = j;
    }
    assert(rose, 'it rises first');
    assert(first && landed);
    // It starts on the halo, ARBITER.haloR from the head.
    const hx = first.boss.x + ARBITER.head[0],
        hy = first.boss.y + ARBITER.head[1];
    assert(Math.abs(Math.hypot(first.x - hx, first.y - hy) - ARBITER.haloR) < 3, 'from its seat');
    const spot = JURORS[landed.slot].spot;
    if (spot[1] !== null) assert(Math.abs(landed.y - spot[1]) < 1);
    assert(landed.x <= spot[0] + 0.5);
});

test('jurors keep their caps: one in phase 1, two from phase 2, class limits always', async () => {
    for (const phase of [1, 2]) {
        const game = await phaseGame(ARBITER_KIND, phase, 11);
        ticks(game, ENTRANCE);
        let most = 0;
        const kinds = new Set();
        for (let i = 0; i < 50 * 90; i++) {
            ticks(game, 1);
            const out = jurors(game);
            most = Math.max(most, out.length);
            const count = {};
            for (const j of out) {
                kinds.add(j.slot);
                const t = JURORS[j.slot].type;
                count[t] = (count[t] ?? 0) + 1;
                assert(count[t] <= CLASS_CAP[t], `${t} cap`);
            }
        }
        assert.equal(most, phase === 1 ? 1 : 2);
        assert(kinds.size >= 4, `${kinds.size} different jurors in 90 s`);
    }
});

// Wakes juror `id` (by luck of the pick: retried with seeds) and returns the game at its landing.
async function juror(id, phase = 1) {
    for (let seed = 1; seed < 200; seed++) {
        const game = await phaseGame(ARBITER_KIND, phase, seed);
        ticks(game, ENTRANCE);
        set(game, 11, 1e9);
        set(game, 12, 0);
        set(game, 3, 80);
        set(game, 4, 135);
        for (let i = 0; i < 300; i++) {
            ticks(game, 1);
            const j = jurors(game)[0];
            if (!j) continue;
            if (j.slot !== id) break;
            if (j.state === 1) return { game, j };
        }
    }
    throw new Error(`juror ${id} never came`);
}

test('breaking a juror key ends it, takes its walls and wounds the Arbiter', async () => {
    const { game } = await juror(0); // the chain: two walls
    ticks(game, 5);
    const walls = () => bossHazards(game.scene()).filter((h) => h.e === ARBITER.style.chain);
    assert.equal(walls().length, 2);
    const hp = bossState(game.scene()).health;
    const j = jurors(game)[0];
    for (let i = 0; i < 3; i++) set(game, 9, j.index);
    assert.equal(jurors(game).length, 0);
    assert.equal(walls().length, 0, 'its chain goes with it');
    assert.equal(hp - bossState(game.scene()).health, 3, 'three sub-hits');
});

test('each juror attacks with warned walls only, and the bell, purse, book and sword work as drawn', async () => {
    // The chain snaps in toward your row.
    {
        const { game } = await juror(0);
        ticks(game, 1);
        const before = bossHazards(game.scene()).filter((h) => h.e === ARBITER.style.chain);
        assert(before.every((h) => h.warnTotal >= 900));
        ticks(game, 100);
        const after = bossHazards(game.scene()).filter((h) => h.e === ARBITER.style.chain);
        assert(
            after.length === 2 &&
                Math.abs(after[0].y - after[1].y) < Math.abs(before[0].y - before[1].y),
        );
    }
    // The bell: three rings, each with a gap.
    {
        const { game } = await juror(3);
        let rings = 0;
        const seen = new Set();
        for (let i = 0; i < 160; i++) {
            ticks(game, 1);
            for (const h of bossHazards(game.scene()))
                if (h.kind === HAZARD.ring && !seen.has(h.index + ':' + h.warnTotal)) {
                    seen.add(h.index + ':' + h.warnTotal);
                    rings++;
                    assert(h.warnTotal >= 700 && h.c > 0.2);
                }
        }
        assert.equal(rings, 3);
    }
    // The purse: coins bounce off the edges.
    {
        const { game } = await juror(5);
        let bounced = false;
        const last = new Map();
        for (let i = 0; i < 200; i++) {
            ticks(game, 1);
            for (const s of bossShots(game.scene()).filter((s) => s.family === SHOT.coin)) {
                const was = last.get(s.index);
                if (was && Math.sign(Math.sin(s.angle)) !== Math.sign(Math.sin(was)))
                    bounced = true;
                last.set(s.index, s.angle);
            }
        }
        assert(bounced);
    }
    // The book: letters spiral out and are shootable.
    {
        const { game } = await juror(9);
        ticks(game, 60);
        const letters = bossShots(game.scene()).filter((s) => s.family === SHOT.letter);
        assert(letters.length >= 4);
    }
    // The sword: crescents (warned 900 ms) that slide left.
    {
        const { game } = await juror(6);
        let moved = false,
            first = null;
        for (let i = 0; i < 160; i++) {
            ticks(game, 1);
            const c = bossHazards(game.scene()).find((h) => h.e === ARBITER.style.crescent);
            if (c && !first) first = c;
            if (c && first && c.index === first.index && c.x < first.x - 20) moved = true;
        }
        assert(first && first.warnTotal >= 900 && first.b === 2 * ARBITER.crescentHalf);
        assert(moved);
    }
});

// ---------------------------------------------------------------- phase 3 and the verdict (stage 4)
const heads = (game) => bossParts(game.scene()).filter((p) => p.kind === PART.head);
async function split(seed = 7, { calm = false } = {}) {
    const game = await phaseGame(ARBITER_KIND, 3, seed);
    if (calm) game.api.web_boss_assist(0, 1);
    ticks(game, ENTRANCE);
    set(game, 12, 1e9);
    ticks(game, 70); // the masks lift out
    return game;
}

test('phase 3: the three masks lift out as heads to their own homes, the titan stands', async () => {
    const game = await split();
    const hs = heads(game);
    assert.equal(hs.length, 3);
    assert.deepEqual(hs.map((h) => h.slot).sort(), [0, 1, 2]);
    const [wrath, law, mercy] = [0, 1, 2].map((k) => hs.find((h) => h.slot === k));
    assert(wrath.y < law.y && law.y < mercy.y, 'Wrath above, Law between, Mercy below');
    assert.equal(bossState(game.scene()).aux[1], 1);
    // Mercy's seal circles it.
    const seal = bossParts(game.scene()).find((p) => p.kind === PART.star);
    assert(seal && Math.hypot(seal.x - mercy.x, seal.y - mercy.y) < 30);
});

test('each head fires its own set from where it floats', async () => {
    const game = await split();
    set(game, 11, 1e9);
    // Wrath's charge: a warned lane from its home, then it dashes and comes back.
    set(game, 10, ATTACK.arCharge);
    ticks(game, 2);
    const lane = bossHazards(game.scene()).find((h) => h.kind === HAZARD.lane);
    const wrath0 = heads(game).find((h) => h.slot === 0);
    assert(lane && lane.warnTotal >= 900 && Math.hypot(lane.x - wrath0.x, lane.y - wrath0.y) < 12);
    let far = 0;
    for (let i = 0; i < 100; i++) {
        ticks(game, 1);
        const w = heads(game).find((h) => h.slot === 0);
        far = Math.max(far, Math.hypot(w.x - wrath0.x, w.y - wrath0.y));
        assert(w.x - 17 >= 119, 'the charge stays right of x 120');
    }
    assert(far > 120, 'it dashes down the lane');
    const back = heads(game).find((h) => h.slot === 0);
    assert(Math.hypot(back.x - wrath0.x, back.y - wrath0.y) < 15, 'and comes back');
    // Law's cell: two warned lanes framing your row.
    set(game, 4, 150);
    set(game, 10, ATTACK.arLawCell);
    ticks(game, 2);
    const cell = bossHazards(game.scene()).filter((h) => h.kind === HAZARD.lane);
    assert.equal(cell.length, 2);
    assert(Math.abs((cell[0].y + cell[1].y) / 2 - 150) < 1);
});

test('Mercy heals the other heads until its seal is broken', async () => {
    const game = await split();
    set(game, 11, 1e9);
    const law = () => heads(game).find((h) => h.slot === 1);
    for (let i = 0; i < 6; i++) set(game, 9, law().index);
    const hurt = law().hp;
    ticks(game, 150); // three seconds
    assert(law().hp > hurt, 'healed');
    const seal = bossParts(game.scene()).find((p) => p.kind === PART.star);
    for (let i = 0; i < 3; i++) set(game, 9, seal.index);
    assert(!bossParts(game.scene()).some((p) => p.kind === PART.star), 'the seal breaks');
    const now = law().hp;
    ticks(game, 150);
    assert.equal(law().hp, now, 'no more healing');
});

test('the final verdict: a void that pulls (not under calm forces) and swallows shots; seals stamp down warned', async () => {
    for (const calm of [false, true]) {
        const game = await split(7, { calm });
        // Down to the last head.
        const max = bossState(game.scene()).maximum;
        set(game, 0, Math.floor(max * 0.1)); // under 15%
        ticks(game, 60);
        const s = bossState(game.scene());
        assert.equal(s.aux[7], 1, 'verdict');
        const pull = bossHazards(game.scene()).find((h) => h.kind === HAZARD.pull && h.e === 1);
        assert(pull, 'the void');
        assert.equal(pull.b > 0, !calm, calm ? 'no pull under calm forces' : 'it pulls');
        // Shots fired straight through it never come out the other side.
        set(game, 3, pull.x - 180);
        set(game, 4, pull.y);
        let past = 0;
        for (let i = 0; i < 90; i++) {
            game.step({
                aimX: 1,
                aimY: 0,
                firePressed: i % 6 === 0,
                fire: i % 6 === 0,
                x: 2048,
                y: 2048,
            });
            const sc = game.scene();
            for (let b = 0; b < 12; b++)
                if (sc[256 + b * 6] && sc[256 + b * 6 + 1] > pull.x + 30) past++;
        }
        assert.equal(past, 0, 'swallowed');
        // Stamps: warned squares, 900 ms.
        set(game, 11, 1e9);
        set(game, 10, ATTACK.arStamp);
        ticks(game, 2);
        const stamp = bossHazards(game.scene()).find(
            (h) => h.kind === HAZARD.pool && h.e === ARBITER.style.stamp,
        );
        assert(stamp && stamp.warnTotal >= 900);
    }
});
