import { element, setAttr, setHidden, setProp } from '../../app/ui/dom.mjs';
import { S } from '../../runtime/scene-layout.mjs';
import { DRILLS, drillById, drillConfig, sanitizePractice } from '../../state/practice.mjs';
import { ROCK_TYPES, lapWaveOf, prestigeOf } from '../../render/rocks-data.mjs';

// Gamepad View / Select (standard mapping) toggles the tools in flight.
const VIEW_BUTTON = 8;
export const TOOLS_KEY = 'KeyT';

// The practice range (nextSteps.md H3): the drill list on its own screen, and a small tools
// panel in flight with two jobs: start any wave, or fight any boss. The buffs stay on the HUD
// toggles. The panel freezes the run while open (the game loop does not step).
export class PracticeRange {
    constructor(app) {
        this.app = app;
        this.open = false;
        this.viewHeld = false;
    }
    get config() {
        return this.app.runtime?.practiceConfig ?? sanitizePractice(this.app.settings.practice);
    }
    // Is a practice (targets, waves or a boss) flying right now?
    #practising(scene = this.app.runtime?.scene()) {
        return (
            !!scene?.[S.PRACTICE] &&
            this.app.navigation?.screen === 'play' &&
            ['playing', 'paused'].includes(this.app.runtime.state)
        );
    }
    install() {
        const list = element('drillList');
        for (const drill of DRILLS) {
            const button = document.createElement('button');
            button.className = 'drill-card';
            button.dataset.drill = drill.id;
            button.setAttribute('role', 'listitem');
            const name = document.createElement('strong');
            name.textContent = drill.name;
            const note = document.createElement('span');
            note.textContent = drill.note;
            button.append(name, note);
            button.addEventListener('click', () => this.startDrill(drill.id));
            list.append(button);
        }
        for (const id of ['drillPrestige', 'practicePrestige']) {
            const node = document.getElementById(id);
            if (!node) continue;
            for (let p = 0; p <= 4; p++) {
                const option = document.createElement('option');
                option.value = String(p);
                option.textContent = p === 0 ? 'P0 (Act 1)' : `Prestige ${p}`;
                node.append(option);
            }
        }
        for (const id of ['drillWave', 'practiceWave'])
            for (let wave = 1; wave <= 30; wave++) {
                const option = document.createElement('option');
                option.value = wave;
                option.textContent = `Wave ${wave}`;
                element(id).append(option);
            }
        for (const id of ['drillRock', 'practiceRock']) {
            const node = document.getElementById(id);
            if (!node) continue;
            for (const rock of ROCK_TYPES) {
                const option = document.createElement('option');
                option.value = String(rock.kind);
                option.textContent = `${rock.name} (${rock.group === 'campaign2' ? 'P1' : 'P2+'})`;
                node.append(option);
            }
        }
        const readDrillWave = () => {
            const p = Number(document.getElementById('drillPrestige')?.value) || 0;
            const w = Number(element('drillWave').value) || 1;
            return p * 30 + w;
        };
        document
            .getElementById('drillPrestige')
            ?.addEventListener('change', () => this.#save({ wave: readDrillWave() }));
        element('drillWave').addEventListener('change', () =>
            this.#save({ wave: readDrillWave() }),
        );
        document
            .getElementById('drillRock')
            ?.addEventListener('change', (event) =>
                this.#save({ rockKind: Number(event.target.value) }),
            );
        const on = (id, handler) => document.getElementById(id)?.addEventListener('click', handler);
        on('practiceStartWave', () => {
            const p = Number(document.getElementById('practicePrestige')?.value) || 0;
            const w = Number(element('practiceWave').value) || 1;
            this.startWave(p * 30 + w);
        });
        on('practiceStartRock', () =>
            this.startRock(Number(document.getElementById('practiceRock')?.value) || 1),
        );
        on('practiceApplyUpgrades', () => {
            const w = Number(document.getElementById('practiceWingmen')?.value) || 0;
            const oc = Number(document.getElementById('practiceOverclock')?.value) || 0;
            const anc = Number(document.getElementById('practiceAnchor')?.value) || 0;
            this.app.runtime.practiceUpgrades(w, oc, anc);
            this.close();
        });
        const dropButtons = [
            ['practiceDropMultishot', 0],
            ['practiceDropShield', 1],
            ['practiceDropDouble', 2],
            ['practiceDropWingman', 4],
            ['practiceDropOverclock', 5],
            ['practiceDropAnchor', 6],
        ];
        for (const [id, kind] of dropButtons) {
            on(id, () => {
                this.app.runtime.practiceSpawn(kind);
                this.close();
            });
        }
        on('closePracticeTools', () => this.close());
        on('openPracticeTools', () => {
            this.app.navigation.resume();
            this.show();
        });
    }
    #save(patch) {
        const { app } = this;
        app.runtime.setPractice(patch);
        app.settings.practice = { ...app.runtime.practiceConfig };
        app.settingsController.persist();
    }
    startDrill(id) {
        const { app } = this;
        if (app.consumeDemo()) return;
        const p = Number(document.getElementById('drillPrestige')?.value) || 0;
        const w = Number(element('drillWave').value) || lapWaveOf(this.config.wave);
        const rockKind =
            Number(document.getElementById('drillRock')?.value) || this.config.rockKind || 1;
        this.#save(
            drillConfig(id, {
                ...this.config,
                wave: p * 30 + w,
                rockKind,
            }),
        );
        app.coopInput.live = false;
        app.navigation.start(true);
        if (drillById(id).tools === 'boss') this.show('bossPick');
    }
    // Start wave: a fresh practice of real waves from that wave (from a boss fight too).
    startWave(wave) {
        const { app } = this;
        this.close();
        this.#save({ rocks: 'waves', wave, drill: 'waves' });
        app.controls.clear();
        app.navigation.start(true);
    }
    startRock(kind) {
        const { app } = this;
        this.close();
        this.#save({ rocks: 'rock', rockKind: kind, drill: 'rocks' });
        app.controls.clear();
        app.navigation.start(true);
    }
    show(focusId = null) {
        const { app } = this;
        if (this.open || !this.#practising()) return;
        this.open = true;
        app.controls.clear();
        const scene = app.runtime.scene();
        const wave = scene[S.WAVE] || this.config.wave;
        const pp = document.getElementById('practicePrestige');
        if (pp) setProp(pp, 'value', String(Math.min(4, prestigeOf(wave))));
        setProp(element('practiceWave'), 'value', String(lapWaveOf(wave)));
        const pr = document.getElementById('practiceRock');
        if (pr) setProp(pr, 'value', String(this.config.rockKind || 1));
        const pw = document.getElementById('practiceWingmen');
        if (pw) setProp(pw, 'value', String(scene[S.UPG_WINGMEN] | 0));
        const poc = document.getElementById('practiceOverclock');
        if (poc) setProp(poc, 'value', String(scene[S.UPG_OVERCLOCK] | 0));
        const pa = document.getElementById('practiceAnchor');
        if (pa) setProp(pa, 'value', String(scene[S.UPG_ANCHOR] | 0));
        setHidden(element('practiceDrawer'), false);
        (focusId ? element(focusId) : element('practiceWave'))?.focus();
    }
    close() {
        const { app } = this;
        if (!this.open) return;
        this.open = false;
        app.customSelects?.close(false);
        setHidden(element('practiceDrawer'), true);
        // A key or button held to close the panel must not leak into the flight.
        app.controls.clear();
        app.input.gameplayReady = false;
        app.canvas.focus({ preventScroll: true });
    }
    toggle() {
        if (this.open) this.close();
        else this.show();
    }
    // Keyboard in flight: T opens the tools. Returns true if handled.
    key(event, bound) {
        if (event.repeat || event.code !== TOOLS_KEY || bound.includes(TOOLS_KEY)) return false;
        if (!this.#practising() || this.app.navigation.screen !== 'play') return false;
        this.toggle();
        return true;
    }
    // Controller View / Select toggles the tools (edge-triggered).
    pad(pad) {
        const held = !!pad?.buttons?.[VIEW_BUTTON]?.pressed;
        if (held && !this.viewHeld && this.#practising()) this.toggle();
        this.viewHeld = held;
    }
    // Leaving practice (or the play screen) closes the panel.
    render(scene) {
        if (this.open && !this.#practising(scene)) this.close();
    }
    // The drills screen shows the remembered drill and wave.
    renderDrills() {
        const c = this.config;
        setProp(element('drillWave'), 'value', String(c.wave));
        for (const card of document.querySelectorAll('.drill-card'))
            setAttr(card, 'aria-current', String(card.dataset.drill === c.drill));
    }
}
