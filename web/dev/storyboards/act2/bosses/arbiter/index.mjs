// Arbiter storyboard (nextSteps.md C3.2): the colossus's movement, weak point, own attacks,
// phase 3 split, final verdict and death, and the ten jurors of its halo, animated on a
// loop with a rigged titan. A mock-up for approval, not the engine. The page: its tiles
// and the frame loop; the drawing lives in arbiter-storyboard/.

import { W, H, backdrop } from './kit.mjs';
import { OWN } from './own.mjs';
import { JUROR_TILES } from './jurors.mjs';

const tiles = [];
const root = document.getElementById('tiles');
function addSection(group, note = '') {
    let section = document.getElementById(group);
    if (section) return section;
    section = document.createElement('section');
    section.id = group;
    section.innerHTML = `<h2></h2><p class="note"></p><div class="grid"></div>`;
    section.querySelector('h2').textContent = group;
    section.querySelector('p').textContent = note;
    root.append(section);
    return section;
}
function addTile(group, title, text, draw, loop, tag = '') {
    const section = addSection(group);
    const fig = document.createElement('figure'),
        canvas = document.createElement('canvas'),
        cap = document.createElement('figcaption');
    canvas.width = W;
    canvas.height = H;
    cap.innerHTML = `<b></b><i></i><p></p>`;
    cap.querySelector('b').textContent = title;
    cap.querySelector('i').textContent = tag;
    cap.querySelector('p').textContent = text;
    fig.append(canvas, cap);
    section.querySelector('.grid').append(fig);
    tiles.push({ ctx: canvas.getContext('2d'), draw, loop, title });
}

const GROUP = {
    Movement: 'The colossus',
    'Phase 1': 'Phase 1: its own attacks',
    'Phase 2': 'Phase 2: added attacks',
    'Phase 3': 'Phase 3: the split, the verdict and the end',
};
for (const [group, title, draw, loop, text] of OWN.slice(0, 3))
    addTile(GROUP[group], title, text, draw, loop);
addSection(
    'The ten jurors',
    'Ten seats on the brass halo. One juror out in phase 1, two from phase 2, thrown at least 1.2 s apart; at most one wall, one charger, one field effect and two ranged at once. Each carries a seal key (three hits or the laser) that takes its walls, light or pull with it and costs the Arbiter 3 sub-hits.',
);
for (const juror of JUROR_TILES)
    addTile(
        'The ten jurors',
        juror.name,
        juror.text,
        juror.draw,
        juror.loop,
        juror.type.toUpperCase(),
    );
for (const [group, title, draw, loop, text] of OWN.slice(3))
    addTile(GROUP[group], title, text, draw, loop);

function frame(now) {
    for (const tile of tiles) {
        tile.ctx.imageSmoothingEnabled = false;
        backdrop(tile.ctx);
        tile.draw(tile.ctx, now % tile.loop, now);
    }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.storyboardReady = true;
// Exposed for frame export: draw a tile at a given time onto a canvas.
window.drawTileAt = (index, t) => {
    const tile = tiles[index];
    backdrop(tile.ctx);
    tile.draw(tile.ctx, t, t);
    return tile.ctx.canvas;
};
window.tileCount = () => tiles.length;
