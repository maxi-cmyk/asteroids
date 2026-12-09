import { element } from '../../app/ui/dom.mjs';
import { saveHangar } from '../../state/hangar.mjs';
import { HangarSelection } from '../../state/hangar-selection.mjs';
import { LoadoutPreview } from '../../ship/preview.mjs';
import { SHIPS, loadoutText } from '../../ship/catalogue.mjs';
import { PAINTS, paintById } from '../../ship/paint.mjs';
import { actLevel } from '../../state/act-level.mjs';
import { HangarStage } from './hangar-stage.mjs';
import { buildAppearances } from './hangar-appearances.mjs';
import { HangarWeapons, weaponFacts } from './hangar-weapons.mjs';
import { renderHangarStats } from './hangar-stats.mjs';

const DEFAULT_NOTE = 'Weapons fit any ship.';

// The Hangar: one big box for the ship (browse with the arrows, then Equip) and two rows of
// small weapon tiles underneath (press one to equip it). The selection model keeps browsing
// apart from equipping; for weapons the two happen in one press.
class HangarScreen {
    constructor(options) {
        Object.assign(this, options);
        this.pilot = 0;
        this.status = '';
        this.note = '';
        this.selection = new HangarSelection(this.loadouts);
        this.stage = new HangarStage(element('hangarStage'));
        this.weapons = new HangarWeapons(this);
        this.pilotButtons = [...document.querySelectorAll('[data-pilot]')];
        for (const button of this.pilotButtons)
            button.addEventListener('click', () => this.open(Number(button.dataset.pilot)));
        element('hangarPrevious').addEventListener('click', () => this.browse(-1));
        element('hangarNext').addEventListener('click', () => this.browse(1));
        const stage = element('hangarCarousel');
        let down = null,
            wheel = 0;
        stage.addEventListener('pointerdown', (event) => {
            down = event.clientX;
        });
        stage.addEventListener('pointerup', (event) => {
            if (down !== null && Math.abs(event.clientX - down) > 45)
                this.browse(event.clientX < down ? 1 : -1);
            down = null;
        });
        stage.addEventListener('pointercancel', () => {
            down = null;
        });
        stage.addEventListener(
            'wheel',
            (event) => {
                const delta = event.deltaX || (event.shiftKey ? event.deltaY : 0);
                if (!delta) return;
                event.preventDefault();
                wheel += delta;
                if (Math.abs(wheel) > 45) {
                    this.browse(Math.sign(wheel));
                    wheel = 0;
                }
            },
            { passive: false },
        );
        element('equipPreview').addEventListener('click', () => this.equip());
        element('testLoadout').addEventListener('click', () => {
            const test = element('hangarTest');
            test.hidden = !test.hidden;
            element('testLoadout').setAttribute('aria-expanded', String(!test.hidden));
            element('testLoadout').textContent = test.hidden ? 'Test flight' : 'Stop test';
        });
        element('retryLoadout').addEventListener('click', () => {
            this.loadouts.save();
            this.render();
        });
        element('retryPaint').addEventListener('click', () => {
            this.appearanceSaved(saveHangar(this.storage, this.store));
            this.render();
        });
        element('hangarPaints').replaceChildren(
            ...PAINTS.map((paint) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.paint = paint.id;
                button.title = paint.name;
                button.setAttribute('aria-label', `Accent colour: ${paint.name}`);
                button.style.setProperty('--paint', paint.hex);
                button.addEventListener('click', () => {
                    this.store.paints[this.pilot] = paint.id;
                    this.appearanceSaved(saveHangar(this.storage, this.store));
                    this.render();
                });
                return button;
            }),
        );
    }
    shipIndex() {
        return SHIPS.findIndex((ship) => ship.id === this.selection.kit.ship);
    }
    browse(delta) {
        this.selection.select('ship', this.shipIndex() + delta);
        this.render();
    }
    // A weapon tile: equip it now, or say what unlocks it. Browsing stays on the ship.
    pickWeapon(slot, index) {
        const tile = this.weapons.tiles.find((t) => t.slot === slot && t.index === index);
        if (!tile) return;
        if (this.weapons.locked(tile)) {
            this.note = this.weapons.lockText(tile);
            this.render();
            return;
        }
        const ship = this.shipIndex();
        this.selection.select(slot, index);
        this.selection.equip();
        this.selection.select('ship', ship);
        this.note = '';
        this.render();
    }
    // The note line under the rows describes the weapon under the pointer or focus.
    describe(tile) {
        const text = !tile
            ? this.note || DEFAULT_NOTE
            : this.weapons.locked(tile)
              ? `${tile.item.name}: ${this.weapons.lockText(tile).toLowerCase()}.`
              : `${tile.item.name}: ${tile.item.detail} ${weaponFacts(tile.slot, tile.item)}.`;
        element('hangarNote').textContent = text;
    }
    setPreview(runtime, renderer) {
        this.range = new LoadoutPreview(runtime, renderer);
    }
    appearanceSaved(saved) {
        this.paintUnsaved = !saved;
        this.status = saved
            ? ''
            : 'Appearance kept for this visit. Browser storage is unavailable; retry saving.';
    }
    equip() {
        const { selection } = this;
        if (selection.equip()) {
            this.store.profiles[this.pilot] = selection.item.id;
            this.appearanceSaved(saveHangar(this.storage, this.store));
        }
        this.render();
    }
    render() {
        const { selection } = this,
            { item, index } = selection;
        const equipped = this.loadouts.get(this.pilot);
        const same = equipped.ship === item.id;
        element('hangarName').textContent = item.name;
        const tag = element('hangarTag');
        tag.textContent = selection.locked
            ? `Locked: clear ${actLevel(index + 1)}`
            : same
              ? 'Equipped'
              : 'Preview';
        tag.dataset.state = selection.locked ? 'locked' : same ? 'equipped' : 'preview';
        element('hangarBlurb').textContent = item.detail;
        renderHangarStats(item);
        element('hangarCount').textContent = `${index + 1} of ${SHIPS.length}`;
        element('hangarPrevious').disabled = index === 0;
        element('hangarNext').disabled = index === SHIPS.length - 1;
        const equip = element('equipPreview');
        equip.textContent = selection.locked
            ? `Clear ${actLevel(index + 1)}`
            : same
              ? 'Equipped'
              : `Equip ${item.name}`;
        equip.disabled = same || selection.locked;
        element('loadoutSummary').textContent = `Equipped: ${loadoutText(equipped)}`;
        element('loadoutStatus').textContent = this.loadouts.status;
        element('retryLoadout').hidden = !this.loadouts.status;
        element('hangarStatus').textContent = this.status;
        element('retryPaint').hidden = !this.paintUnsaved;
        for (const button of this.pilotButtons)
            button.setAttribute(
                'aria-pressed',
                String(Number(button.dataset.pilot) === this.pilot),
            );
        this.weapons.render(equipped);
        this.describe(null);
        const paint = paintById(this.store.paints[this.pilot]);
        element('paintLabel').textContent = `Accent colour: ${paint.name}`;
        for (const button of element('hangarPaints').children)
            button.setAttribute('aria-pressed', String(button.dataset.paint === paint.id));
        this.range?.select(selection.kit);
        if (this.range) this.range.renderer.paints = [paint.id];
        this.stage.draw(selection.kit, paint.id);
        this.weapons.draw();
        buildAppearances(this, element('hangarBay'));
    }
    open(profile = this.activeProfile()) {
        this.pilot = profile;
        this.selection.open(profile);
        this.status = '';
        this.note = '';
        this.store.paints ||= ['cobalt', 'cobalt'];
        this.render();
    }
    draw(time) {
        if (!element('hangarTest').hidden) this.range?.draw(time, this.reduced());
        this.stage.draw(this.selection.kit, this.store.paints[this.pilot]);
        this.weapons.draw();
    }
}
export const createHangarScreen = (options) => new HangarScreen(options);
