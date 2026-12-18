import { Loadouts } from '../state/loadouts.mjs';
import { AchievementStore } from '../achievements/store.mjs';
import { CoopInput } from '../input/coop-input.mjs';
import { Controls } from '../input/controls.mjs';
import { GameAudio } from '../audio/audio.mjs';
import { createUnlocks } from '../boss/unlocks.mjs';
import { loadHangar } from '../state/hangar.mjs';
import { loadProfiles, sanitizeSettings, SettingsDraft } from '../state/settings.mjs';
import { prefersReducedMotion } from './ui/motion.mjs';

// True only when served via `npm start dev` (port 4174, everything unlocked).
export function isDevUnlock() {
    return (
        typeof document !== 'undefined' &&
        document.querySelector('meta[name="dev-unlock"]')?.content === '1'
    );
}

// The long-lived services: browser storage and everything built from it. Nothing here
// touches the DOM or the engine.
export function createServices() {
    const devUnlock = isDevUnlock();
    let storage;
    try {
        storage = localStorage;
    } catch {}
    const profileStore = loadProfiles(storage);
    const settings = sanitizeSettings(profileStore.profiles[profileStore.activeProfile]);
    // A first visit from someone who asked their system for less motion starts with no shake.
    try {
        if (!storage?.getItem('asteroids.web.settings-v1') && prefersReducedMotion()) {
            settings.shake = 0;
            for (const profile of profileStore.profiles) profile.shake = 0;
        }
    } catch {}
    return {
        devUnlock,
        storage,
        loadouts: new Loadouts(storage, { unlockAll: devUnlock }),
        achievements: new AchievementStore(storage),
        profileStore,
        settings,
        unlocks: createUnlocks(storage, { unlockAll: devUnlock }),
        hangarStore: loadHangar(storage),
        controls: new Controls(settings),
        coopInput: new CoopInput(profileStore.profiles),
        audio: new GameAudio(settings),
        settingsDraft: new SettingsDraft(profileStore, settings),
    };
}
