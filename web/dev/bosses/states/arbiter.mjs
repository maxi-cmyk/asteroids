// The Arbiter's states (nextSteps.md C3.2) for boss-states.html?kind=17: walking and turning,
// every one of its own attacks, each juror, the weak point, contempt and the seals, phase 3's
// heads, the final verdict and the death. Attacks are started by name (the fight rotates
// them), and the frames before each photo are rendered too, since the painter's particles and
// walk are remembered frame to frame.
import { ATTACK, PART, bossParts, bossState } from '../../../src/boss/scene.mjs';
import { GUIDE } from '../../../src/boss/guide.mjs';

export async function arbiter(h) {
    const { fight, photo, add, death, healthAt, status } = h;
    const film = async (game, frames, pin = true) => {
        for (let i = 0; i < frames; i++) {
            game.tick(1, pin);
            await photo(game);
        }
        return photo(game);
    };
    // Start `id` now (no summons, no other attack) and photograph it `at` ms in.
    async function forced(entry, seed) {
        const game = await fight(entry.phase, seed);
        game.set(12, 1e9);
        game.set(11, 1e9);
        game.tick(70);
        // Clearing the parts would take phase 3's heads too.
        if (entry.phase < 3) game.set(8, 0);
        game.set(10, entry.id);
        const juror = entry.id >= ATTACK.arJuror;
        game.until((b) => juror || (b.attack === entry.id && b.attackMs >= entry.at - 400), 600);
        if (juror) game.tick(Math.round((900 + entry.at - 400) / 20));
        return film(game, 20);
    }
    const guide = GUIDE.find((b) => b.kind === 17);
    status.textContent = 'The titan walks…';
    const walk = [];
    {
        const game = await fight(1, 3);
        game.set(11, 1e9);
        game.set(12, 1e9);
        for (let k = 0; k < 4; k++) {
            game.tick(40);
            walk.push({ label: `Walking the rail · +${k * 800} ms`, canvas: await film(game, 6) });
        }
    }
    {
        const game = await fight(1, 4);
        game.set(11, 1e9);
        game.set(12, 0);
        game.until((b) => b.aux[14] === 4, 400);
        walk.push({
            label: 'Rising to call a juror (jets from the soles)',
            canvas: await film(game, 12),
        });
        game.until(() => bossParts(game.scene()).some((p) => p.kind === PART.juror), 200);
        walk.push({ label: 'The Law mask wakes a seat', canvas: await film(game, 6) });
        game.tick(20);
        walk.push({ label: 'The juror arcs down to its mark', canvas: await film(game, 4) });
    }
    add('It walks and calls', walk);
    const own = [];
    for (const [i, entry] of guide.attacks.entries()) {
        status.textContent = `Firing · ${entry.name}…`;
        own.push({ label: entry.name, canvas: await forced(entry, 20 + i) });
    }
    add('Its attacks, the heads and the jurors', own);
    const hurt = [];
    status.textContent = 'Weak point and seals…';
    {
        const game = await fight(1, 5);
        game.set(11, 1e9);
        game.set(12, 1e9);
        game.set(10, ATTACK.arWeigh);
        game.until((b) => b.aux[8] < 0, 200);
        hurt.push({ label: 'Weak point: the tell at the pan', canvas: await film(game, 4) });
        game.until((b) => b.aux[8] > 0.6, 200);
        hurt.push({ label: 'Weak point open: countdown, pink rim', canvas: await film(game, 4) });
    }
    {
        const game = await fight(1, 6);
        game.set(11, 1e9);
        game.set(12, 1e9);
        for (let i = 0; i < 3; i++) {
            game.until((b) => b.aux[0] === 2, 3000);
            game.set(9, 0);
            game.tick(1);
        }
        hurt.push({ label: 'Full contempt: two wax seals', canvas: await film(game, 10) });
        const seal = bossParts(game.scene()).find((p) => p.kind === PART.star);
        if (seal) for (let i = 0; i < 3; i++) game.set(9, seal.index);
        hurt.push({ label: 'A seal broken: the Conviction aura', canvas: await film(game, 10) });
    }
    hurt.push(await healthAt(0.5, 'Phase 2 · 50%', 2));
    add('Weak point, contempt and conviction', hurt);
    const late = [];
    status.textContent = 'Phase 3…';
    {
        const game = await fight(3, 7);
        game.set(12, 1e9);
        game.set(11, 1e9);
        game.tick(20);
        late.push({ label: 'The masks lift out', canvas: await film(game, 10) });
        game.tick(60);
        late.push({ label: 'Three heads; Mercy heals the others', canvas: await film(game, 10) });
        const max = bossState(game.scene()).maximum;
        game.set(0, Math.floor(max * 0.1));
        game.tick(60);
        late.push({ label: 'Final verdict: the gavel-shaped void', canvas: await film(game, 10) });
    }
    add('Phase 3', late);
    add('Death', await death());
}
