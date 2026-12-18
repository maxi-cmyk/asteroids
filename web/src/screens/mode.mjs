import { loadoutText } from '../ship/catalogue.mjs';
import { element, setAttr } from '../app/ui/dom.mjs';
import { hullById, hullIcon } from '../state/hangar.mjs';
import { drawShowcase } from '../render/showcase.mjs';

const LAST_MODE_KEY = 'asteroids.lastMode';
const MODE_CARDS = {
    campaign: 'campaignPlay',
    endless: 'endlessPlay',
    practice: 'practice',
};

function readLastMode() {
    try {
        const value = localStorage.getItem(LAST_MODE_KEY);
        return value && Object.hasOwn(MODE_CARDS, value) ? value : null;
    } catch {
        return null;
    }
}

// The Play screen (nextSteps.md C1): Campaign, Endless (locked until Act 1 is done) and Practice,
// with one switch for one or two pilots. The cards preview the hulls you will actually fly: the
// active profile's hull alone, or both profiles side by side.
export function createModeScreen({ getArt, store, activeProfile, reduced, getCampaign, loadouts }) {
    const campaign = element('modeArtCampaign').getContext('2d'),
        endless = element('modeArtEndless').getContext('2d'),
        practice = element('modeArtPractice').getContext('2d');
    const chip = element('modeHull').getContext('2d');
    let pilots = 1;
    let lastMode = readLastMode();
    const ship = (slot, width, height, x, y) => ({
        hull: store.profiles[slot],
        x: Math.round(width * x),
        y: Math.round(height * y),
        scale: 2,
    });
    // One ship centred, or two staggered, for the cards that follow the pilot switch.
    const ships = (width, height) =>
        pilots === 2
            ? [ship(0, width, height, 0.36, 0.34), ship(1, width, height, 0.5, 0.68)]
            : [ship(activeProfile(), width, height, 0.42, 0.5)];
    const screen = {
        get pilots() {
            return pilots;
        },
        setPilots(count) {
            pilots = count === 2 ? 2 : 1;
            this.render();
        },
        rememberMode(mode) {
            if (!Object.hasOwn(MODE_CARDS, mode)) return;
            lastMode = mode;
            try {
                localStorage.setItem(LAST_MODE_KEY, mode);
            } catch {
                // Storage may be unavailable in private browsing.
            }
        },
        // Endless starts from the highest prestige every pilot on board has unlocked.
        startPrestige() {
            if (!this.endlessOpen()) return 0;
            const progress = getCampaign();
            return pilots === 2
                ? (progress?.maxStartPrestigeFor([0, 1]) ?? 0)
                : (progress?.maxStartPrestige(activeProfile()) ?? 0);
        },
        // Is Endless open for the active profile? (No campaign yet counts as locked.)
        endlessOpen() {
            return !!getCampaign()?.endlessOpen(activeProfile());
        },
        render() {
            setAttr(element('pilotsOne'), 'aria-pressed', String(pilots === 1));
            setAttr(element('pilotsTwo'), 'aria-pressed', String(pilots === 2));
            const open = this.endlessOpen();
            setAttr(element('endlessPlay'), 'aria-disabled', String(!open));
            // Locked shows only as dimmed art, so screen readers hear why.
            setAttr(
                element('endlessPlay'),
                'aria-label',
                open ? 'Endless' : 'Endless, locked: finish Act 1 to unlock',
            );
            const activeMode =
                lastMode === 'endless' && open
                    ? 'endless'
                    : lastMode === 'practice'
                      ? 'practice'
                      : 'campaign';
            for (const [mode, id] of Object.entries(MODE_CARDS)) {
                const card = element(id);
                card.classList.toggle('primary', mode === activeMode);
                setAttr(card, 'data-continue', String(lastMode === mode && mode === activeMode));
            }
            const hull = store.profiles[activeProfile()],
                art = getArt(),
                cell = art?.sprites[hullIcon(hull)];
            element('modeHullName').textContent = hullById(hull).name;
            const summary = document.getElementById('modeLoadout');
            if (summary && loadouts)
                summary.textContent =
                    pilots === 2
                        ? [0, 1]
                              .map((i) => `P${i + 1}: ${loadoutText(loadouts.get(i))}`)
                              .join(' | ')
                        : loadoutText(loadouts.get(activeProfile()));
            if (cell) {
                chip.imageSmoothingEnabled = false;
                chip.clearRect(0, 0, 24, 16);
                chip.drawImage(art.atlas, cell.x, cell.y, cell.w, cell.h, 0, 0, 24, 16);
            }
        },
        draw(time) {
            const art = getArt();
            if (!art) return;
            const { width, height } = campaign.canvas,
                still = reduced();
            drawShowcase(campaign, art, {
                ships: ships(width, height),
                time,
                reduced: still,
                seed: 3,
                world: 'storm-giant',
            });
            drawShowcase(endless, art, {
                ships: ships(width, height),
                time,
                reduced: still,
                seed: 4,
                world: 'sgr-a',
            });
            drawShowcase(practice, art, {
                ships: [ship(activeProfile(), width, height, 0.34, 0.52)],
                time,
                reduced: still,
                seed: 5,
                world: 'lava-world',
                reticle: true,
            });
        },
    };
    return screen;
}
