import { S } from '../runtime/scene-layout.mjs';
import { createPreviewRuntime } from '../ship/preview.mjs';
import { createBossUi } from '../boss/ui.mjs';
import { setupCalibration } from '../input/calibration.mjs';
import { createDemo } from '../demo/engine.mjs';
import { createRuntime } from '../runtime/runtime.mjs';
import { PixelRenderer, loadArt } from '../render/renderer.mjs';
import { createCoopScreen } from '../screens/coop.mjs';
import { createHangarScreen } from '../screens/hangar/hangar.mjs';
import { createHelpScreen } from '../screens/help.mjs';
import { createEndlessPicker } from '../screens/endless-picker.mjs';
import { createLevelsScreen } from '../screens/levels.mjs';
import { createModeScreen } from '../screens/mode.mjs';
import { createRecordsActions } from '../screens/records/records-actions.mjs';
import { createSettingsScreen } from '../screens/settings.mjs';
import { Navigation, routeFromHash } from '../state/navigation.mjs';
import { createServices } from './bootstrap.mjs';
import { AchievementWatcher } from '../achievements/watcher.mjs';
import { AchievementToast } from '../achievements/toast.mjs';
import { CustomSelects } from './ui/custom-selects.mjs';
import { element } from './ui/dom.mjs';
import { GameLoop } from './game-loop.mjs';
import { PracticeRange } from '../screens/practice/practice-range.mjs';
import { UpgradeBay } from '../screens/play/upgrade-bay.mjs';
import { MenuLook, furthestWave } from './flow/menu-look.mjs';
import { HomeBackdrop } from './flow/home-backdrop.mjs';
import { InputHub } from './input/input-hub.mjs';
import { KeyboardRouter } from './input/keyboard-router.mjs';
import { KeyRebinder } from './input/key-rebinder.mjs';
import { Layout } from './ui/layout.mjs';
import { LaunchController } from './flow/launch-controller.mjs';
import { MenuNavigator } from './input/menu-navigator.mjs';
import { prefersReducedMotion } from './ui/motion.mjs';
import { PresentationClock } from './flow/presentation-clock.mjs';
import { Presenter } from './flow/presenter.mjs';
import { ScreenRouter } from './flow/screen-router.mjs';
import { SettingsController } from './ui/settings-controller.mjs';
import { CoopSession, SoloSession } from './sessions.mjs';
import { NetRuntime } from '../net/net-runtime.mjs';
import { NetSession } from '../net/net-session.mjs';
import { LanLobby } from '../screens/lan-lobby.mjs';
import { installActions } from './ui/ui-actions.mjs';

// The composition root: builds the services, controllers and screens, wires them to each
// other through `this`, and boots the engine. Controllers read what they need from `app`
// when they run, so the order they are created in does not matter.
export class App {
    constructor() {
        Object.assign(this, createServices());
        this.canvas = element('game');
        this.inputDiagnostics = document.getElementById('inputDiagnostics');
        if (this.inputDiagnostics) {
            this.inputDiagnostics.hidden = !new URLSearchParams(location.search).has('input-fix');
        }
        this.applyButton = element('applySettings');
        this.settingsStatus = element('settingsStatus');
        this.settingsUi = { category: 'controls', rebinding: null };

        // Set once the engine has loaded.
        // The campaign level the co-op lobby is starting (0 for an Endless run).
        this.pendingLevel = 0;
        this.runtime = null;
        this.navigation = null;
        this.demo = null;
        this.renderer = null;
        this.gameArt = null;
        this.diagnosticPad = null;

        this.soloSession = new SoloSession(this);
        this.coopSession = new CoopSession(this);
        this.netSession = new NetSession(this);
        this.lanLobby = new LanLobby(this);
        this.clock = new PresentationClock();
        this.input = new InputHub(this);
        this.menu = new MenuNavigator(this);
        this.keyRebinder = new KeyRebinder(this);
        this.keyboard = new KeyboardRouter(this);
        this.router = new ScreenRouter(this);
        this.launch = new LaunchController(this);
        this.homeBackdrop = new HomeBackdrop(this);
        this.menuLook = new MenuLook();
        this.practiceRange = new PracticeRange(this);
        this.upgradeBay = new UpgradeBay(this);
        this.layout = new Layout(this);
        this.loop = new GameLoop(this);
        this.presenter = new Presenter(this);
        this.settingsController = new SettingsController(this);
        this.achievementWatcher = new AchievementWatcher(this.achievements);
        this.achievementToast = new AchievementToast(this, this.achievementWatcher);
        this.bossUi = createBossUi();
        this.customSelects = new CustomSelects();

        this.calibration = setupCalibration({
            settings: this.settings,
            findController: () => this.input.findController(),
            persist: () => this.settingsScreen.changed(),
            render: () => this.settingsScreen.render(),
        });
        this.settingsScreen = createSettingsScreen({
            settings: this.settings,
            profileStore: this.profileStore,
            settingsDraft: this.settingsDraft,
            settingsUi: this.settingsUi,
            applyButton: this.applyButton,
            settingsStatus: this.settingsStatus,
            storage: this.storage,
            controls: this.controls,
            unlockAudio: () => this.unlockAudio(),
            calibration: this.calibration,
            engine: () => this.runtime?.fingerprint,
            furthestWave: () =>
                furthestWave(this.runtime?.records, this.profileStore.activeProfile),
        });
        this.helpScreen = createHelpScreen(this.settings);
        const activeProfile = () => this.profileStore.activeProfile;
        this.hangarScreen = createHangarScreen({
            getArt: () => this.gameArt,
            store: this.hangarStore,
            loadouts: this.loadouts,
            storage: this.storage,
            unlocks: this.unlocks,
            activeProfile,
            reduced: prefersReducedMotion,
        });
        this.modeScreen = createModeScreen({
            getArt: () => this.gameArt,
            store: this.hangarStore,
            activeProfile,
            reduced: prefersReducedMotion,
            getCampaign: () => this.runtime?.campaign,
            loadouts: this.loadouts,
        });
        this.levelsScreen = createLevelsScreen({
            getArt: () => this.gameArt,
            getBossArt: () => this.renderer?.bossArt,
            getRuntime: () => this.runtime,
            activeProfile,
            pick: (level) => this.chooseLevel(level),
        });
        this.endlessPicker = createEndlessPicker({
            getRuntime: () => this.runtime,
            activeProfile,
            getPilots: () => this.modeScreen.pilots,
            getMax: () => this.modeScreen.startPrestige(),
            pick: (prestige) => this.chooseEndless(prestige),
        });
        this.coopScreen = createCoopScreen({
            input: this.coopInput,
            getPads: () => this.input.connectedPads(),
            getRuntime: () => this.runtime,
            getNavigation: () => this.navigation,
            getLevel: () => this.pendingLevel,
            getStartPrestige: () => this.pendingStartPrestige || 0,
            launch: (go, options) => this.launch.begin(go, options),
            profiles: () => this.profileStore.profiles,
            hangar: {
                store: this.hangarStore,
                storage: this.storage,
                unlocks: this.unlocks,
                getArt: () => this.gameArt,
            },
        });
        this.recordsActions = createRecordsActions({
            getRuntime: () => this.runtime,
            profileStore: this.profileStore,
            draw: () => this.draw(),
            storage: this.storage,
        });
    }

    // Solo, local co-op, or LAN co-op rules for whatever run is current.
    get session() {
        if (this.runtime?.isNet) return this.netSession;
        return this.runtime?.coop ? this.coopSession : this.soloSession;
    }
    isSettingsOpen() {
        return this.navigation?.screen === 'settings';
    }
    // True when the player is in a menu rather than flying: the menu pad and keys are live.
    menuActive() {
        return (
            this.navigation?.screen !== 'play' ||
            this.practiceRange?.open ||
            this.upgradeBay?.open ||
            this.runtime?.state === 'results' ||
            (this.runtime?.coop && this.runtime.state === 'game-over') ||
            this.navigation.pending
        );
    }
    // A level card was chosen: fly it now with one pilot, or set up two pilots in the lobby.
    chooseLevel(level) {
        if (this.modeScreen.pilots === 2) {
            this.pendingLevel = level;
            this.navigation.lobbyFrom = 'levels';
            this.coopScreen.reset();
            this.navigation.request('lobby');
            return;
        }
        this.pendingLevel = 0;
        this.coopInput.live = false;
        this.launch.begin(() => this.navigation.startLevel(level), { level });
    }
    chooseEndless(prestige) {
        this.pendingLevel = 0;
        this.pendingStartPrestige = prestige;
        if (this.modeScreen.pilots === 2) {
            this.navigation.lobbyFrom = 'mode';
            this.coopScreen.reset();
            this.navigation.request('lobby');
            return;
        }
        this.coopInput.live = false;
        this.launch.begin(() => this.navigation.start(false, { startPrestige: prestige }), {
            startPrestige: prestige,
        });
    }
    // Next level: straight back in with the same pilots, no warp.
    runLevel(level) {
        const { profiles, friendlyFire } = this.runtime.level ?? {};
        this.#resetForRun();
        this.navigation.startLevel(level, { profiles, friendlyFire });
        this.#showRun();
    }
    // Retry and Restart level: the same level with the run's captured pilot and kit, even if the
    // active profile or equipment changed meanwhile (paused Settings).
    restartLevel() {
        if (!this.runtime.level) return;
        this.#resetForRun();
        this.navigation.restartLevel();
        this.#showRun();
    }
    restartEndless() {
        if (!this.runtime || this.runtime.level || this.runtime.scene()[S.PRACTICE]) return;
        const startPrestige = this.runtime.scene()[S.START_PRESTIGE] | 0;
        this.#resetForRun();
        if (this.runtime.coop) {
            const { profiles, friendlyFire } = this.runtime.coop;
            this.navigation.startCoop({ profiles, friendlyFire, startPrestige });
        } else {
            this.navigation.start(false, { startPrestige });
        }
        this.#showRun();
    }
    #resetForRun() {
        this.controls.clear();
        this.coopInput.clear();
        this.menu.reset();
        this.input.gameplayReady = false;
        this.input.pointerPosition = null;
    }
    #showRun() {
        this.draw();
        this.layout.fit();
    }
    // Any key or tap while the demo plays ends it (and reports that it did).
    consumeDemo() {
        if (!this.demo?.active) return false;
        this.demo.stop();
        this.controls.clear();
        this.menu.reset();
        this.draw();
        if (this.navigation?.screen === 'home') element('play').focus();
        this.noteActivity();
        return true;
    }
    // Starts the Home demo (from Help, or after IDLE_DEMO_MS without input on Home).
    startDemo() {
        if (!this.demo || this.demo.active) return;
        this.demo.start();
        this.menu.reset();
        this.loop.resetTiming();
        this.draw();
        element('stopDemo').focus();
    }
    noteActivity() {
        this.lastActivity = performance.now();
    }
    unlockAudio() {
        this.audio.onStateChange ??= () => this.settingsController.syncMusicLabel();
        this.audio.unlock();
    }
    draw() {
        this.presenter.draw();
    }

    async start() {
        this.settingsController.install();
        this.settingsController.syncMusicLabel();
        this.input.install();
        this.keyboard.install();
        this.launch.install();
        this.router.installHistory();
        this.loop.installFocusHandling();
        this.layout.observe(element('coopHud'));
        installActions(this);
        this.practiceRange.install();
        this.customSelects.install();
        try {
            await this.#loadEngine();
        } catch (error) {
            this.#showLoadFailure(error);
        }
    }
    async #loadEngine() {
        // Art loads alongside the engine download so menu previews fill in as early as possible.
        const artLoad = loadArt().then((art) => (this.gameArt = art));
        const response = await fetch('./game.wasm');
        if (!response.ok) throw new Error(`Game download failed (${response.status})`);
        const [art, bytes] = await Promise.all([artLoad, response.arrayBuffer()]);
        this.renderer = new PixelRenderer(this.canvas, art);
        this.demo = await createDemo(bytes, new PixelRenderer(element('homeDemo'), art));
        element('watchDemo').disabled = false;
        this.localRuntime = this.runtime = await createRuntime(bytes, {
            storage: this.storage,
            tone: (value) => this.audio.setTone(value),
            scoreKey: 'asteroids.web.hd.scores-v3',
            loadouts: this.loadouts,
            profile: () => this.profileStore.activeProfile,
            devUnlock: this.devUnlock,
        });
        this.hangarScreen.setPreview(
            await createPreviewRuntime(bytes),
            new PixelRenderer(element('hangarRange'), art),
        );
        this.settingsController.sync();
        this.navigation = new Navigation({
            runtime: this.runtime,
            dirty: () => this.settingsDraft.changed(),
            apply: this.settingsController.apply,
            discard: () => this.settingsDraft.discard(),
            changed: this.router.changed,
            canResume: () => this.session.canResume(),
        });
        this.lanLobby.probeServer();
        element('fire').disabled = false;
        const play = element('play');
        play.disabled = false;
        play.removeAttribute('aria-busy');
        play.textContent = 'Play';
        this.settingsController.persist();
        window.asteroids = Object.freeze({
            snapshot: () => this.runtime.snapshot(),
            state: () => this.runtime.state,
        });
        this.navigation.request(routeFromHash(location.hash));
        this.layout.fit();
        this.draw();
        this.loop.start();
    }
    enterLanRun(client, seat, startInfo) {
        if (!this.localRuntime) return;
        this.localRuntime.abandon();
        const net = new NetRuntime({
            localRuntime: this.localRuntime,
            client,
            seat,
            startInfo,
            onTone: (hz) => this.audio.setTone(hz),
            onLeave: () => this.leaveLan(true),
        });
        this.runtime = net;
        this.navigation.runtime = net;
        this.#resetForRun();
        this.navigation.pending = null;
        this.navigation.origin = 'home';
        this.navigation.set('play');
        this.#showRun();
    }
    leaveLan(goHome = false, reason = '') {
        if (this.runtime?.isNet) {
            this.audio.setTone(0);
            this.runtime = this.localRuntime;
            this.navigation.runtime = this.localRuntime;
            this.localRuntime.abandon();
        }
        if (this.navigation && ['play', 'pause'].includes(this.navigation.screen)) {
            this.navigation.pending = null;
            this.navigation.set(goHome ? 'home' : 'lobby');
        }
        if (reason) this.lanLobby.statusMessage = reason;
        this.lanLobby.render();
        this.#showRun();
    }
    #showLoadFailure(error) {
        element('state').textContent = 'UNAVAILABLE';
        element('homeHint').textContent = 'Could not load the game. Choose Reload to retry.';
        const retry = element('play');
        retry.disabled = false;
        retry.removeAttribute('aria-busy');
        retry.textContent = 'Reload';
        retry.addEventListener('click', () => location.reload(), { once: true });
        element('hint').textContent =
            'Could not load the game. Serve web/dist over HTTP and reload.';
        console.error(error);
    }
}
