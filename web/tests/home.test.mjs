import test from 'node:test';
import assert from 'node:assert/strict';
import { isFirstRun } from '../src/screens/home.mjs';
import { assembleHtml } from '../tools/assemble-html.mjs';

const key = (practice) => JSON.stringify(['solo', false, [], practice]);

test('a first run has no real run on either profile; practice never ends it', () => {
    assert.equal(isFirstRun(undefined), true);
    assert.equal(isFirstRun({ profiles: [{}, {}] }), true);
    assert.equal(isFirstRun({ profiles: [{ [key(true)]: { wave: 9 } }, {}] }), true);
    assert.equal(isFirstRun({ profiles: [{ [key(false)]: { wave: 1 } }, {}] }), false);
    assert.equal(isFirstRun({ profiles: [{}, { [key(false)]: { wave: 3 } }] }), false);
});

test('the Home page has the How to play link the highlight is written to', () => {
    assert.match(assembleHtml(), /id="homeHelp"/);
});

test('PB1: Home shows a loading state on Play and #homeHint before the engine boots', () => {
    const html = assembleHtml();
    assert.match(html, /id="play"[^>]*disabled[^>]*aria-busy="true"[^>]*>Loading…</);
    assert.match(html, /id="homeHint">Loading game…<\/span>/);
});
