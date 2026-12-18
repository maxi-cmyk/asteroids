import { routeFromHash } from '../../state/navigation.mjs';
import { element } from '../ui/dom.mjs';

const TITLES = {
    home: 'Asteroids',
    play: 'Solo flight',
    pause: 'Paused',
    records: 'Records',
    settings: 'Settings',
    help: 'How to Play',
    developer: 'Developer tools',
    mode: 'Game mode selection',
    levels: 'Campaign',
    hangar: 'Hangar',
    lobby: 'Local co-op',
    drills: 'Practice',
};

// Reacts to the Navigation state machine: shows the right view, resets what the last screen
// left behind, runs the per-screen enter/leave work, and keeps focus and the URL hash honest.
export class ScreenRouter {
    constructor(app) {
        this.app = app;
        this.focusOrigins = new Map(); // screen -> the control that opened the next one
        this.fromHistory = false; // the change came from the browser's back/forward
    }
    // Moves to another screen, remembering where focus was so Back can restore it.
    navigate(target, invoker = document.activeElement) {
        const { app } = this;
        if (!app.navigation) return;
        if (app.consumeDemo()) return;
        this.focusOrigins.set(app.navigation.screen, invoker);
        app.navigation.request(target);
    }
    installHistory() {
        const { app } = this;
        window.addEventListener('hashchange', () => {
            if (app.launch.active) app.launch.cancel();
            if (!app.navigation) return;
            this.fromHistory = true;
            app.navigation.request(
                location.hash === '#play' && app.navigation.live
                    ? 'pause'
                    : routeFromHash(location.hash),
            );
            this.fromHistory = false;
        });
        window.addEventListener('beforeunload', (event) => {
            if (app.navigation?.live) {
                event.preventDefault();
                event.returnValue = '';
            }
        });
    }
    // Navigation's `changed` callback.
    changed = (screen, previous) => {
        const { app } = this,
            { navigation } = app;
        this.#resetInput(screen, previous);
        if (previous === 'settings' && screen !== 'settings') this.#leaveSettings();
        if (screen === 'settings' && previous !== 'settings') this.#enterSettings();
        this.#showView(screen);
        if (app.runtime) {
            app.draw();
            app.layout.fit();
        }
        if (screen === 'lobby') app.lanLobby?.render();
        if (screen === 'hangar') app.hangarScreen.open();
        if (screen === 'mode') app.modeScreen.render();
        if (screen === 'levels') app.levelsScreen.render();
        if (screen === 'drills') app.practiceRange.renderDrills();
        if (navigation.pending) this.#showDecision();
        else this.#restoreFocus(screen);
        this.#syncHash(screen);
    };
    #resetInput(screen, previous) {
        const { app } = this;
        app.customSelects?.close(false);
        app.coopScreen.resetMenu();
        app.coopInput.clear();
        app.coopSession.resumeReady = false;
        if (screen === 'home' && !app.runtime?.coop && !app.lanLobby?.client)
            app.session.enterHome();
        if (screen !== 'home') app.demo?.stop();
        if (previous === 'records' && screen !== 'records') app.recordsActions.cancelBrowserReset();
        app.menu.editing = false;
        app.controls.clear();
        app.input.gameplayReady = false;
        app.input.pointerPosition = null;
        app.loop.resetTiming();
        app.menu.reset();
    }
    #leaveSettings() {
        const { app } = this;
        app.settingsDraft.discard();
        app.session.leaveSettings();
        app.settingsController.sync();
        app.settingsUi.rebinding = null;
        app.calibration.reset();
    }
    #enterSettings() {
        const { app } = this;
        app.settingsScreen.select('controls');
        app.settingsDraft.begin();
        app.applyButton.disabled = true;
        app.settingsStatus.textContent = '';
        app.session.enterSettings();
        app.calibration.reset();
        app.settingsScreen.render();
    }
    #playTransition(kind) {
        if (typeof document === 'undefined' || !document.body) return;
        let fx = document.getElementById('screenFx');
        if (!fx) {
            fx = document.createElement('div');
            fx.id = 'screenFx';
            fx.setAttribute('aria-hidden', 'true');
            document.body.append(fx);
        }
        fx.dataset.fx = '';
        void fx.offsetWidth;
        fx.dataset.fx = kind;
        clearTimeout(this.fxTimer);
        this.fxTimer = setTimeout(() => {
            fx.dataset.fx = '';
        }, 300);
    }
    #showView(screen) {
        const { navigation } = this.app;
        const prev = document.body.dataset.screen;
        const view = screen === 'pause' ? 'play' : screen;
        for (const el of document.querySelectorAll('[data-view]')) {
            el.hidden = el.dataset.view !== view;
            el.inert = el.hidden;
        }
        document.body.dataset.screen = screen;
        if (
            prev &&
            prev !== screen &&
            !(prev === 'play' && screen === 'pause') &&
            !(prev === 'pause' && screen === 'play')
        ) {
            if (screen === 'play') this.#playTransition('dissolve');
            else if ((prev === 'play' || prev === 'pause') && screen === 'home')
                this.#playTransition('crt-off');
        }
        element('screenTitle').textContent =
            screen === 'lobby' && this.app.lanLobby?.mode === 'lan' ? 'LAN co-op' : TITLES[screen];
        element('screenBack').hidden = ['home', 'play', 'pause'].includes(screen);
        document.title = screen === 'home' ? 'Asteroids' : `${TITLES[screen]} · Asteroids`;
        element('helpPractice').hidden = navigation.origin === 'pause';
        element('watchDemo').hidden = navigation.origin === 'pause';
        element('helpPaused').hidden = navigation.origin !== 'pause';
    }
    // The "Quit this run?" / "Unapplied settings" dialog.
    #showDecision() {
        const { app } = this,
            { navigation, runtime } = app;
        const decision = element('navigationDecision');
        const draft = navigation.pending.kind === 'draft',
            postRun = ['results', 'initials'].includes(runtime.state),
            levelDone = !!runtime.result?.levelRun && runtime.state === 'results';
        element('decisionTitle').textContent = draft
            ? 'Unapplied settings'
            : levelDone
              ? 'Leave the level result?'
              : postRun
                ? 'Leave score review?'
                : 'Quit this run?';
        element('decisionMessage').textContent = draft
            ? 'Apply your changes, discard them, or stay here.'
            : levelDone
              ? 'Your stars and best times are already saved.'
              : postRun
                ? 'Any initials you have not saved will be lost. Your personal bests are kept.'
                : 'Your current run will end. Stay paused to keep playing.';
        for (const button of decision.querySelectorAll('[data-decision]'))
            button.hidden = draft
                ? button.dataset.decision === 'quit'
                : ['apply', 'discard'].includes(button.dataset.decision);
        decision.querySelector('[data-decision="quit"]').textContent = postRun
            ? 'Leave to Home'
            : 'Quit run';
        if (!decision.open) decision.showModal();
        decision.querySelector('[data-decision="stay"]').focus();
    }
    #restoreFocus(screen) {
        const decision = element('navigationDecision');
        if (decision.open) decision.close();
        const restore = this.focusOrigins.get(screen);
        const view = screen === 'pause' ? 'play' : screen;
        if (restore?.isConnected && !restore.closest('[hidden]')) restore.focus();
        else if (screen === 'home') element('play').focus();
        else if (screen === 'pause') element('resume').focus();
        else if (screen === 'play') this.app.canvas.focus();
        else {
            const panel = document.querySelector(`[data-view="${view}"]`);
            const target =
                panel?.querySelector('button.primary:not([hidden]):not(:disabled)') ??
                panel?.querySelector('button:not([hidden]):not(:disabled)') ??
                panel?.querySelector('h1');
            target?.focus();
        }
    }
    #syncHash(screen) {
        const hash = `#${['play', 'pause'].includes(screen) ? 'play' : screen}`;
        if (location.hash === hash) return;
        if (this.fromHistory || this.app.navigation.pending) history.replaceState(null, '', hash);
        else history.pushState(null, '', hash);
    }
}
