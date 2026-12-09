import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHangarScreen } from '../../src/screens/hangar/hangar.mjs';
import { Loadouts } from '../../src/state/loadouts.mjs';
import { loadHangar } from '../../src/state/hangar.mjs';
import { memoryStorage } from '../../src/state/save.mjs';

const node = () => ({
    children: [],
    dataset: {},
    attrs: {},
    events: {},
    style: { setProperty() {} },
    setAttribute(k, v) {
        this.attrs[k] = v;
    },
    addEventListener(k, fn) {
        this.events[k] = fn;
    },
    replaceChildren(...items) {
        this.children = items;
    },
    append(...items) {
        this.children.push(...items);
    },
    getContext() {
        return { clearRect() {}, fillRect() {}, drawImage() {} };
    },
});
const html = readFileSync(new URL('../../html/hangar.html', import.meta.url), 'utf8');
const nodes = new Map([...html.matchAll(/id="([^"]+)"/g)].map((m) => [m[1], node()]));
const pilots = [0, 1].map((i) => Object.assign(node(), { dataset: { pilot: String(i) } }));
globalThis.document = {
    getElementById: (id) => nodes.get(id),
    createElement: node,
    querySelectorAll: () => pilots,
};
globalThis.Image = class {};
const tile = (row, index) => nodes.get(row).children[index];

test('Hangar browses and equips ships, equips weapons from the rows, and saves profile paint', () => {
    const storage = memoryStorage(),
        loadouts = new Loadouts(storage),
        store = loadHangar(storage);
    loadouts.grant(0, 2);
    const screen = createHangarScreen({ storage, loadouts, store, activeProfile: () => 0 });
    screen.open();
    // Ships: the arrows only browse; Equip makes it stick.
    nodes.get('hangarNext').events.click();
    assert.equal(nodes.get('hangarName').textContent, 'Dart');
    assert.equal(loadouts.get(0).ship, 'vanguard');
    nodes.get('equipPreview').events.click();
    assert.equal(loadouts.get(0).ship, 'dart');
    assert.equal(store.profiles[0], 'dart');
    // A locked ship cannot be equipped and says what opens it.
    for (let i = 0; i < 4; i++) nodes.get('hangarNext').events.click();
    assert.equal(nodes.get('equipPreview').disabled, true);
    assert.match(nodes.get('hangarTag').textContent, /Act 1 Level 6/);
    // Weapons: an unlocked tile equips at once; a locked one says what opens it.
    tile('hangarPrimaries', 1).events.click();
    assert.equal(loadouts.get(0).primary, 'twin-shot');
    assert.equal(tile('hangarPrimaries', 1).attrs['aria-pressed'], 'true');
    assert.equal(nodes.get('hangarName').textContent, 'Moth', 'browsing stays on the ship');
    tile('hangarSecondaries', 5).events.click();
    assert.equal(loadouts.get(0).secondary, 'beam');
    assert.match(nodes.get('hangarNote').textContent, /Act 1 Level 6/);
    // Paint is saved per profile.
    nodes.get('hangarPaints').children[1].events.click();
    assert.equal(loadHangar(storage).paints[0], 'crimson');
    // Player 2 starts from their own loadout.
    pilots[1].events.click();
    assert.equal(nodes.get('hangarName').textContent, 'Vanguard');
    assert.equal(nodes.get('paintLabel').textContent, 'Accent colour: Cobalt');
    assert.equal(loadouts.get(1).ship, 'vanguard');
    nodes.get('hangarCarousel').events.wheel({ deltaX: 60, preventDefault() {} });
    assert.equal(nodes.get('hangarName').textContent, 'Dart');
    assert.equal(loadouts.get(1).ship, 'vanguard');
    assert.equal(nodes.get('equipPreview').disabled, true);
});
