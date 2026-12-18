import { element } from './dom.mjs';

// The plain button handlers: each one is a single call into the app, with no state of its own.
export function installActions(app) {
    const on = (id, handler) => element(id).addEventListener('click', handler);
    const nav = () => app.navigation;

    // Home and mode select
    on('play', () => {
        if (!nav() || app.launch.active || app.consumeDemo()) return;
        nav().request('mode');
    });
    // Practice opens the drill list (nextSteps.md H3); Help's button starts the last drill.
    on('practice', () => {
        if (app.consumeDemo()) return;
        app.modeScreen.rememberMode('practice');
        app.router.navigate('drills');
    });
    // Play: Campaign opens the level select; Endless opens the starting-prestige picker, which
    // launches at once (one pilot) or goes through the lobby (two).
    on('campaignPlay', () => {
        if (app.consumeDemo()) return;
        app.modeScreen.rememberMode('campaign');
        app.router.navigate('levels');
    });
    on('endlessPlay', () => {
        if (!app.modeScreen.endlessOpen() || app.consumeDemo()) return;
        app.modeScreen.rememberMode('endless');
        app.endlessPicker.open();
    });
    on('pilotsOne', () => app.modeScreen.setPilots(1));
    on('pilotsTwo', () => app.modeScreen.setPilots(2));
    // The level result's buttons, and Restart level in the pause menu.
    on('levelNext', () => {
        const next = app.runtime.nextLevel();
        if (next && app.runtime.campaign.isOpen(app.runtime.runProfile, next)) app.runLevel(next);
    });
    on('levelRetry', () => app.restartLevel());
    on('levelSelect', () => {
        app.runtime.abandon();
        app.controls.clear();
        nav().request('levels');
    });
    on('restartLevel', () => (app.runtime.level ? app.restartLevel() : app.restartEndless()));
    // Help's "Watch a flight": the demo plays on Home, so go there first.
    on('watchDemo', () => {
        if (app.consumeDemo()) return;
        app.router.navigate('home');
        app.startDemo();
    });
    on('stopDemo', () => app.consumeDemo());
    on('helpPractice', () => app.practiceRange.startDrill(app.practiceRange.config.drill));
    for (const button of document.querySelectorAll('[data-go]'))
        button.addEventListener('click', () => app.router.navigate(button.dataset.go, button));

    // Pause menu and its practice tools, which drop you straight back into the flight.
    on('resume', () => nav().resume());
    on('quitRun', () => nav().request('home'));
    on('gameHome', () => nav().request('home'));
    on('screenBack', () => nav().back());
    on('pause', () => {
        if (nav().screen === 'pause') nav().resume();
        else nav().pause();
        app.draw();
    });
    // The HUD toggles keep the pause menu closed: switch a pickup on or off mid-flight.
    on('practiceMultishot', () => app.runtime.togglePractice('multishot'));
    on('practiceDoubleFire', () => app.runtime.togglePractice('doubleFire'));
    on('bossPracticeStart', () => {
        app.controls.clear();
        app.runtime.bossPractice(
            Number(element('bossPick').value),
            Number(element('bossTier').value),
            Number(element('bossPhase').value),
        );
        if (nav().screen === 'pause') nav().resume();
        app.practiceRange.close();
    });
    on('endPractice', () => {
        app.controls.clear();
        app.input.pointerPosition = null;
        app.runtime.menu();
        nav().set('play');
        app.draw();
        app.layout.fit();
    });

    // Results and records
    on('continueResults', () => {
        app.coopInput.clear();
        if (app.runtime?.isNet) {
            if (app.runtime.localSeat === 0) app.runtime.continueResults();
            else app.lanLobby.leave();
            app.controls.clear();
            app.input.gameplayReady = false;
            app.draw();
            return;
        }
        app.runtime.continueResults();
        app.controls.clear();
        app.input.gameplayReady = false;
        app.menu.reset();
        app.input.pointerPosition = null;
        if (app.runtime.state === 'menu') nav().request('home');
        app.draw();
    });
    // The optional boss fight log (Settings → Playtest): saved as a JSON file, never uploaded.
    on('exportFightLog', () => {
        const url = URL.createObjectURL(
            new Blob([app.runtime.fightLog.json()], { type: 'application/json' }),
        );
        const link = Object.assign(document.createElement('a'), {
            href: url,
            download: `asteroids-fight-log-${new Date().toISOString().slice(0, 10)}.json`,
        });
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    on('clearFightLog', () => app.runtime.fightLog.clear());
    on('retryRecords', () => {
        app.runtime.savePersonalBests();
        app.draw();
    });

    // The on-field Fire button doubles as Continue on end screens.
    on('fire', () => {
        const { runtime, controls } = app;
        if (app.session.fireClick()) return;
        if (runtime?.state === 'results') {
            runtime.continueResults();
            controls.discardFirePresses();
            app.draw();
            return;
        }
        controls.pulseUntil = performance.now() + 70;
        app.canvas.focus();
    });

    // Modal decision dialog
    for (const button of document.querySelectorAll('[data-decision]'))
        button.addEventListener('click', () => nav().resolve(button.dataset.decision));
    element('navigationDecision').addEventListener('cancel', (event) => {
        event.preventDefault();
        nav().resolve('stay');
    });

    on('fullscreen', async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.querySelector('.app-shell').requestFullscreen();
            element('fullscreen').focus();
            app.layout.fit();
        } catch {
            element('hint').textContent = 'Fullscreen unavailable in this browser';
            element('shellStatus').textContent = 'Fullscreen unavailable in this browser';
        }
    });

    window.addEventListener('gamepaddisconnected', (event) => app.session.padDisconnected(event));
}
