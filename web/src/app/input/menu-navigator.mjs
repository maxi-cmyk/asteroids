import { adjustField } from '../../input/menu-fields.mjs';
import { MenuInput } from '../../state/navigation.mjs';
import { element } from '../ui/dom.mjs';
import { MenuFocus } from './menu-focus.mjs';

// Everything the player does in a menu: which menu is reachable, focus movement, the
// select-edit mode, and the controller's menu buttons.
export class MenuNavigator {
    constructor(app) {
        this.app = app;
        this.focus = new MenuFocus(() => this.scope());
        this.input = new MenuInput();
        this.editing = false; // a select or slider is being adjusted with the arrows
        this.lastPad = null;
    }
    // The element whose controls the arrows and d-pad can reach right now.
    scope() {
        const { navigation, runtime, demo } = this.app;
        const decision = element('navigationDecision');
        if (decision.open) return decision;
        if (this.app.endlessPicker?.isOpen) return element('endlessPicker');
        if (this.app.upgradeBay?.open) return element('upgradeBay');
        if (demo?.active) return element('demoControls');
        if (this.app.practiceRange?.open) return element('practiceDrawer');
        if (runtime?.state === 'results' && navigation.screen === 'play')
            return element('runSummary');
        if (navigation.screen === 'pause') return element('pauseMenu');
        if (runtime?.coop && runtime.state === 'game-over')
            return document.querySelector('.toolbar');
        return document.querySelector(`[data-view="${navigation.screen}"]`);
    }
    reset() {
        this.input.reset();
    }
    // Up/Down: adjust an open dropdown/select, otherwise move focus.
    vertical(event) {
        event.preventDefault();
        const direction = event.code === 'ArrowUp' ? -1 : 1;
        if (this.app.customSelects?.isOpen) {
            this.app.customSelects.moveActive(direction);
            return;
        }
        if (this.editing && event.target.matches('select,.px-select-trigger'))
            adjustField(event.target, direction);
        else {
            this.editing = false;
            this.focus.move(direction);
        }
    }
    toggleEditing() {
        this.editing = !this.editing;
    }
    // Escape: close an open dropdown or leave select-edit mode first, then go back.
    back(event) {
        event.preventDefault();
        if (this.app.customSelects?.isOpen) {
            this.app.customSelects.close(true);
            return;
        }
        if (this.editing) {
            this.editing = false;
            return;
        }
        if (this.app.practiceRange?.open) {
            this.app.practiceRange.close();
            return;
        }
        if (this.app.upgradeBay?.open) {
            this.app.upgradeBay.close();
            return;
        }
        if (this.app.endlessPicker?.isOpen) {
            this.app.endlessPicker.close();
            return;
        }
        this.app.navigation.back();
    }
    handlePad(pad, now) {
        const { app } = this,
            { navigation } = app;
        if (!navigation) return;
        const input = this.input.sample(pad, now, app.session.menuPauseButton());
        if (
            !input.direction &&
            !input.horizontal &&
            !input.confirm &&
            !input.back &&
            !input.pause &&
            !input.tab
        )
            return;
        app.input.device = 'controller';
        app.noteActivity();
        if (app.consumeDemo()) return;
        if (input.pause && navigation.screen === 'pause' && !navigation.pending) {
            navigation.resume();
            return;
        }
        const field = document.activeElement;
        if (input.tab && !navigation.pending) this.focus.stepTab(input.tab);
        if (input.horizontal && !adjustField(field, input.horizontal))
            this.focus.moveToward(input.horizontal, 0);
        if (input.direction) {
            if (app.customSelects?.isOpen) app.customSelects.moveActive(input.direction);
            else if (this.editing && field.matches('select,.px-select-trigger'))
                adjustField(field, input.direction);
            else {
                this.editing = false;
                this.focus.moveToward(0, input.direction);
            }
        }
        if (input.back) {
            if (app.keyRebinder.active) app.keyRebinder.cancel();
            else if (app.customSelects?.isOpen) app.customSelects.close(true);
            else if (this.editing) this.editing = false;
            else if (navigation.pending) navigation.resolve('stay');
            else if (this.app.upgradeBay?.open) this.app.upgradeBay.close();
            else if (app.endlessPicker?.isOpen) app.endlessPicker.close();
            else navigation.back();
        }
        if (input.confirm) {
            if (app.customSelects?.isOpen) {
                app.customSelects.confirmActive();
                return;
            }
            const focused = document.activeElement;
            if (
                this.scope().contains(focused) &&
                focused.matches('input[type=checkbox],button,a,summary')
            )
                focused.click();
            else if (focused.matches('select,input[type=range]')) {
                this.editing = !this.editing;
                app.settingsStatus.textContent = this.editing
                    ? 'Left/right adjusts values; up/down changes select options. Circle ends editing.'
                    : 'Cross selects; Circle goes back.';
            } else this.scope().querySelector('button:not([hidden]):not(:disabled)')?.click();
        }
    }
}
