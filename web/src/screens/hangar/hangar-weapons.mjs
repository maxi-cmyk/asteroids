import { element } from '../../app/ui/dom.mjs';
import { SLOTS } from '../../ship/catalogue.mjs';
import { actLevel } from '../../state/act-level.mjs';

const ROWS = Object.freeze({ primary: 'hangarPrimaries', secondary: 'hangarSecondaries' });
const seconds = (ms) => `${ms / 1000} s`;

// What a weapon does, in one line, for the note under the rows.
export const weaponFacts = (slot, item) =>
    slot === 'primary'
        ? `${item.damage} damage every ${item.interval} ms`
        : `${seconds(item.windup)} charge, ${seconds(item.cooldown)} cooldown`;

// The two weapon rows under the ship: one small tile per weapon. Pressing an unlocked tile
// equips it at once; a locked tile says which level opens it. Hover or focus describes the
// weapon in the note line.
export class HangarWeapons {
    constructor(screen) {
        this.screen = screen;
        this.tiles = [];
        this.key = '';
        for (const [slot, id] of Object.entries(ROWS)) {
            const row = element(id);
            const tiles = SLOTS[slot].map((item, index) => {
                const button = document.createElement('button'),
                    canvas = document.createElement('canvas'),
                    name = document.createElement('span');
                button.type = 'button';
                button.className = 'hangar-weapon';
                button.dataset.slot = slot;
                button.dataset.option = item.id;
                canvas.width = 48;
                canvas.height = 48;
                canvas.setAttribute('aria-hidden', 'true');
                name.className = 'hangar-weapon-name';
                button.append(canvas, name);
                const tile = { slot, item, index, button, canvas, name };
                button.addEventListener('click', () => screen.pickWeapon(slot, index));
                button.addEventListener('focus', () => screen.describe(tile));
                button.addEventListener('pointerenter', () => screen.describe(tile));
                button.addEventListener('pointerleave', () => screen.describe(null));
                button.addEventListener('blur', () => screen.describe(null));
                return tile;
            });
            row.replaceChildren(...tiles.map((tile) => tile.button));
            this.tiles.push(...tiles);
        }
    }
    locked(tile) {
        const { loadouts, pilot } = this.screen;
        return !loadouts.owns(pilot, tile.slot, tile.item.id);
    }
    lockText(tile) {
        return `Clear ${actLevel(tile.index + 1)} to unlock`;
    }
    render(equipped) {
        for (const tile of this.tiles) {
            const locked = this.locked(tile),
                worn = equipped[tile.slot] === tile.item.id;
            tile.button.dataset.locked = String(locked);
            tile.button.setAttribute('aria-pressed', String(worn));
            tile.button.setAttribute('aria-disabled', String(locked));
            tile.name.textContent = locked ? actLevel(tile.index + 1) : tile.item.name;
            tile.button.setAttribute(
                'aria-label',
                `${tile.item.name}${locked ? `, locked: ${this.lockText(tile).toLowerCase()}` : worn ? ', equipped' : ''}`,
            );
        }
    }
    draw() {
        const { stage } = this.screen;
        const key = String(stage.version);
        if (this.key === key) return;
        this.key = key;
        for (const tile of this.tiles) stage.paint(tile.canvas, tile.slot, tile.item.id);
    }
}
