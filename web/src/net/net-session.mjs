import { HULLS } from '../state/hangar.mjs';
import { element } from '../app/ui/dom.mjs';

export class NetSession {
    constructor(app) {
        this.app = app;
    }

    keyboardControls() {
        return this.app.controls;
    }

    findPad() {
        const { app } = this,
            { input } = app;
        let pads = [];
        try {
            pads = [...(navigator.getGamepads?.() || [])];
        } catch {}
        const current = pads.find(
            (pad) =>
                pad?.index === input.activePadIndex && pad.connected && pad.mapping === 'standard',
        );
        const pad = current || pads.find((pad) => pad?.connected && pad.mapping === 'standard');
        input.activePadIndex = pad?.index ?? null;
        element('runDevice').textContent = pad ? 'Controller connected' : 'Keyboard + mouse';
        return pad;
    }

    menuPad() {
        return this.findPad();
    }

    menuPauseButton() {
        return this.app.settings.buttons.pause;
    }

    claimMenu() {}

    observe(pad) {
        this.app.controls.observeController(pad);
    }

    pauseFrame() {}

    pumpNetwork() {
        const { app } = this;
        const runtime = app.runtime;
        if (!runtime?.isNet) return false;
        const client = runtime.client;
        client.updateDiagnosticsNow();
        if (app.navigation.screen !== 'play' || runtime.state !== 'playing') return false;
        const pad = this.findPad();
        const { input } = app;
        if (!input.gameplayReady && !input.held(pad)) {
            app.controls.clear();
            input.gameplayReady = true;
        }
        const sampled = input.gameplayReady ? app.controls.sample(pad, performance.now()) : {};
        client.sendInput({
            stickX: ((sampled.x ?? 2048) - 2048) / 2048,
            stickY: ((sampled.y ?? 2048) - 2048) / 2048,
            aimX: sampled.aimX || 0,
            aimY: sampled.aimY || 0,
            firePressed: !!(sampled.fire || sampled.firePressed),
            laser: !!sampled.laser,
            precision: !!sampled.precision,
            shield: !!sampled.shield,
        });
        return true;
    }

    tick(now, pad) {
        const { app } = this;
        if (!app.runtime?.isNet) return false;
        if (app.runtime.state === 'playing') {
            if (!app.input.gameplayReady && !app.input.held(pad)) {
                app.controls.clear();
                app.input.gameplayReady = true;
            }
            const sampled = app.input.gameplayReady ? app.controls.sample(pad, now) : {};
            if (sampled.pause) {
                app.runtime.pause();
                return true;
            }
            app.runtime.client.sendInput({
                stickX: ((sampled.x ?? 2048) - 2048) / 2048,
                stickY: ((sampled.y ?? 2048) - 2048) / 2048,
                aimX: sampled.aimX || 0,
                aimY: sampled.aimY || 0,
                firePressed: !!(sampled.fire || sampled.firePressed),
                laser: !!sampled.laser,
                precision: !!sampled.precision,
                shield: !!sampled.shield,
            });
        }
        app.navigation.sync();
        return true;
    }

    aimScene() {
        return this.app.runtime.scene();
    }

    hulls() {
        const specs = this.app.runtime?.loadoutSpecs;
        if (!specs) return ['vanguard', 'vanguard'];
        return specs.map((kit) => HULLS[kit.ship]?.id || HULLS[0].id);
    }

    paints() {
        return this.app.runtime?.paintIds || ['cobalt', 'cobalt'];
    }

    players() {
        return this.app.runtime.coopPlayers();
    }

    unlockProfiles() {
        return [0, 1];
    }

    canResume() {
        const runtime = this.app.runtime;
        const room = runtime?.room;
        if (!room || room.waitingFor !== null) return false;
        return runtime.localSeat === 0 || room.pausedBy === runtime.localSeat;
    }

    fireClick() {
        return false;
    }

    padDisconnected() {
        this.findPad();
        this.app.controls.clear();
        this.app.input.gameplayReady = false;
    }

    enterHome() {}
    enterSettings() {}
    leaveSettings() {}
}
