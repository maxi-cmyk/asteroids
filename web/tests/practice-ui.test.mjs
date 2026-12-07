import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleHtml } from '../tools/assemble-html.mjs';

const html = assembleHtml();
const pause = html.slice(html.indexOf('id="pauseMenu"'), html.indexOf('id="runSummary"'));

test('practice tools: End practice in Pause, everything else in the tools drawer', () => {
    for (const id of ['openPracticeTools', 'endPractice']) {
        assert.ok(pause.includes(`id="${id}"`), `${id} should be in the pause menu`);
    }
    const drawer = html.slice(
        html.indexOf('id="practiceDrawer"'),
        html.indexOf('id="unlockToast"'),
    );
    for (const id of [
        'practicePrestige',
        'practiceWave',
        'practiceStartWave',
        'practiceRock',
        'practiceStartRock',
        'bossPick',
        'bossPracticeStart',
        'practiceWingmen',
        'practiceOverclock',
        'practiceAnchor',
        'practiceApplyUpgrades',
    ])
        assert.ok(drawer.includes(`id="${id}"`), `${id} should be in the drawer`);
    assert.equal(
        drawer.match(/<button/g).length,
        11,
        'Close, Start wave, Practice rock, Fight boss, Apply upgrades, and 6 pickup/upgrade drop buttons',
    );
    assert.ok(html.includes('data-view="drills"'), 'the drill list is its own screen');
    for (const id of ['practiceMultishot', 'practiceDoubleFire']) {
        assert.ok(!pause.includes(`id="${id}"`), `${id} moved out of the pause menu`);
        assert.ok(
            html.includes(`id="${id}" type="button" aria-pressed="false"`),
            `${id} is a HUD toggle`,
        );
    }
    assert.ok(!html.includes('id="practicePanel"'), 'the on-field practice panel is gone');
    assert.ok(!html.includes('id="practiceGoals"'), 'the skills checklist is gone');
});

test('the practice HUD shows a tag and a note, and nothing else for practice', () => {
    assert.ok(html.includes('class="practice-tag"'));
    assert.ok(html.includes('class="practice-note"'));
});
