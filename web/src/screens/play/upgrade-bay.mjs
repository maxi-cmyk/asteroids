import { element, setHidden } from '../../app/ui/dom.mjs';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export const UPGRADE_MODS = Object.freeze([
    {
        id: 0,
        name: 'Damage',
        category: 'OFFENSE',
        tone: '#ff4fa8',
        icon: './assets/ui/bolt.png',
        max: 4,
        effect: '+25% primary damage per rank',
    },
    {
        id: 1,
        name: 'Fire rate',
        category: 'OFFENSE',
        tone: '#ff4fa8',
        icon: './assets/ui/doublefire.png',
        max: 5,
        effect: '−8% shot interval per rank',
    },
    {
        id: 2,
        name: 'Shot speed',
        category: 'OFFENSE',
        tone: '#ff4fa8',
        icon: './assets/ui/chevron.png',
        max: 3,
        effect: '+10% primary bolt speed per rank',
    },
    {
        id: 3,
        name: 'Secondary CD',
        category: 'SYSTEMS',
        tone: '#38e0ff',
        icon: './assets/ui/bolt.png',
        max: 5,
        effect: '−10% secondary cooldown & +10% charge speed',
    },
    {
        id: 4,
        name: 'Engines',
        category: 'SYSTEMS',
        tone: '#38e0ff',
        icon: './assets/ui/chevron.png',
        max: 3,
        effect: '+5% ship speed and acceleration per rank',
    },
    {
        id: 5,
        name: 'Combo window',
        category: 'SYSTEMS',
        tone: '#38e0ff',
        icon: './assets/ui/doublefire.png',
        max: 3,
        effect: '+0.4 s chain timer per rank',
    },
    {
        id: 6,
        name: 'Power-up time',
        category: 'SYSTEMS',
        tone: '#38e0ff',
        icon: './assets/ui/shield.png',
        max: 3,
        effect: '+20% multishot and 2× fire duration',
    },
    {
        id: 7,
        name: 'Magnet',
        category: 'SYSTEMS',
        tone: '#38e0ff',
        icon: './assets/ui/chevron.png',
        max: 2,
        effect: '+40% pickup collection radius',
    },
    {
        id: 8,
        name: 'Extra life',
        category: 'DEFENSE',
        tone: '#ffd36b',
        icon: './assets/ui/ship-life.png',
        max: 3,
        effect: '+1 life immediately (up to 5)',
    },
    {
        id: 9,
        name: 'Wingman',
        category: 'ESCORT',
        tone: '#38e0ff',
        icon: 'wingman',
        max: 2,
        effect: 'Escort ship fires primary & absorbs one lethal hit',
    },
    {
        id: 10,
        name: 'Anchor',
        category: 'DEFENSE',
        tone: '#ffd36b',
        icon: './assets/ui/chevron.png',
        max: 1,
        effect: 'Death halves chain multiplier instead of resetting',
    },
    {
        id: 11,
        name: 'Shield reserve',
        category: 'DEFENSE',
        tone: '#ffd36b',
        icon: './assets/ui/shield.png',
        max: 1,
        effect: 'Start every region with a stored shield ready',
    },
    {
        id: 12,
        name: 'Piercing',
        category: 'OFFENSE',
        tone: '#ff4fa8',
        icon: './assets/ui/bolt.png',
        max: 1,
        effect: 'Primary bolts pass through +1 extra rock',
    },
]);

export function readUpgradeState(runtime, owner = 0) {
    if (typeof runtime?.upgradeState === 'function') return runtime.upgradeState(owner);
    const ptr = runtime?.api?.web_upgrade_state?.(owner);
    if (!ptr) return null;
    const raw = new Float32Array(runtime.api.memory.buffer, ptr, 24);
    const ranks = [];
    for (let i = 0; i < 8; i++) ranks.push(raw[11 + i] | 0);
    return {
        points: raw[0] | 0,
        pending: raw[1] > 0.5,
        lastEarned: raw[2] | 0,
        lastFlawless: raw[3] > 0.5,
        lastWave: raw[4] | 0,
        draft: [raw[5] | 0, raw[6] | 0, raw[7] | 0],
        bought: [raw[8] > 0.5, raw[9] > 0.5, raw[10] > 0.5],
        ranks,
        extraLivesBought: raw[19] | 0,
        wingmen: raw[20] | 0,
        anchor: raw[21] | 0,
        shieldReserve: raw[22] | 0,
        piercing: raw[23] | 0,
    };
}

export function modRank(state, modId) {
    if (modId < 8) return state.ranks[modId] ?? 0;
    if (modId === 8) return state.extraLivesBought;
    if (modId === 9) return state.wingmen;
    if (modId === 10) return state.anchor;
    if (modId === 11) return state.shieldReserve;
    if (modId === 12) return state.piercing;
    return 0;
}

export function modCost(state, modId) {
    const rank = modRank(state, modId);
    if (modId < 8) return rank + 1;
    if (modId === 8) return 3 + rank * 2;
    if (modId === 9) return 4;
    if (modId === 10) return 3;
    if (modId === 11) return 2;
    if (modId === 12) return 4;
    return 99;
}

export function formatUpgradeBuild(state, { includePoints = true } = {}) {
    if (!state) return '';
    const parts = [];
    for (const mod of UPGRADE_MODS) {
        const rank = modRank(state, mod.id);
        if (!rank) continue;
        parts.push(
            mod.max > 1 ? `${mod.name} ${ROMAN[Math.min(rank - 1, ROMAN.length - 1)]}` : mod.name,
        );
    }
    if (includePoints && state.points > 0) parts.push(`${state.points} pts`);
    return parts.join(' · ');
}

// Concept 1 (Steredenn / Downwell 3-card arcade draft) controller for Endless mode.
export class UpgradeBay {
    constructor(app) {
        this.app = app;
        this.open = false;
        this.stage = 'reward'; // 'reward' -> 'shop'
        this.activeOwner = 0;
        this.root = element('upgradeBay');
        this.titleEl = element('upgradeBayTitle');
        this.rewardEl = document.getElementById('upgradeReward');
        this.rewardBadgeEl = document.getElementById('upgradeRewardBadge');
        this.rewardPtsEl = document.getElementById('upgradeRewardPts');
        this.rewardDetailEl = document.getElementById('upgradeRewardDetail');
        this.openShopBtn = document.getElementById('upgradeOpenShop');
        this.cardsEl = element('upgradeCards');
        this.footEl = document.getElementById('upgradeBayFoot');
        this.ptsEl = element('upgradeBayPts');
        this.subEl = element('upgradeBaySub');
        this.rerollBtn = element('upgradeReroll');
        this.launchBtn = element('upgradeLaunch');
        this.hudPts = document.getElementById('upgradePtsHud');

        this.openShopBtn?.addEventListener('click', () => this.openShop());
        this.rerollBtn?.addEventListener('click', () => this.reroll());
        this.launchBtn?.addEventListener('click', () => this.advance());
        this.root?.addEventListener('keydown', (event) => this.#onKey(event));
    }

    sync() {
        const { app } = this;
        const { navigation, runtime } = app;
        if (!runtime || navigation?.screen !== 'play' || runtime.state !== 'playing') {
            if (this.open) this.#hide();
            if (this.hudPts) setHidden(this.hudPts, true);
            return false;
        }
        const owners = runtime.coop ? (runtime.isNet ? [runtime.localSeat ?? 0] : [0, 1]) : [0];
        const states = new Map(owners.map((o) => [o, readUpgradeState(runtime, o)]));
        const primaryState = states.get(owners[0]);
        if (!primaryState) return false;
        const totalPts = [...states.values()].reduce((sum, s) => sum + (s?.points || 0), 0);
        if (this.hudPts) {
            setHidden(this.hudPts, totalPts <= 0);
            if (totalPts > 0) this.hudPts.textContent = `${totalPts} pts`;
        }
        const pendingOwner = owners.find((o) => {
            const st = states.get(o);
            return st?.pending && (st.points > 0 || (runtime.isNet && this.open));
        });
        // Let the boss death play out first: opening the bay freezes the sim, and the death with it.
        if (!this.open && app.renderer?.observer?.finale) return false;
        if (this.open || pendingOwner !== undefined) {
            if (runtime.isNet && this.open && pendingOwner === undefined) {
                this.#hide();
                return false;
            }
            if (!this.open) {
                this.activeOwner = pendingOwner ?? owners[0];
                this.stage = this.rewardEl ? 'reward' : 'shop';
                this.open = true;
                setHidden(this.root, false);
                const activeState = states.get(this.activeOwner);
                this.lastNetSig = JSON.stringify([
                    activeState,
                    !!runtime.upgradeReady?.[this.activeOwner],
                ]);
                this.render(activeState);
                const first =
                    this.stage === 'reward'
                        ? this.openShopBtn
                        : (this.cardsEl.querySelector('button:not(:disabled)') ?? this.launchBtn);
                first?.focus?.();
            } else if (runtime.isNet) {
                const activeState = states.get(this.activeOwner);
                const sig = JSON.stringify([
                    activeState,
                    !!runtime.upgradeReady?.[this.activeOwner],
                ]);
                if (sig !== this.lastNetSig) {
                    this.lastNetSig = sig;
                    this.render(activeState);
                }
            }
            return true;
        }
        if (this.open) this.#hide();
        return false;
    }

    openShop() {
        this.stage = 'shop';
        this.render(readUpgradeState(this.app.runtime, this.activeOwner));
        const first = this.cardsEl.querySelector('button:not(:disabled)') ?? this.launchBtn;
        first?.focus?.();
    }

    #hasNextPilot() {
        const { runtime } = this.app;
        if (!runtime?.coop || runtime.isNet || this.activeOwner !== 0) return false;
        const p2 = readUpgradeState(runtime, 1);
        return !!(p2?.pending && p2.points > 0);
    }

    advance() {
        if (this.#hasNextPilot()) {
            this.activeOwner = 1;
            this.render(readUpgradeState(this.app.runtime, 1));
            const first = this.cardsEl.querySelector('button:not(:disabled)') ?? this.launchBtn;
            first?.focus?.();
            return;
        }
        this.close();
    }

    render(state = readUpgradeState(this.app.runtime, this.activeOwner)) {
        if (!state || !this.root) return;
        const coop = !!this.app.runtime?.coop;
        const showReward = this.stage === 'reward' && !!this.rewardEl;
        if (this.rewardEl) setHidden(this.rewardEl, !showReward);
        setHidden(this.cardsEl, showReward);
        if (this.footEl) setHidden(this.footEl, showReward);
        if (this.titleEl)
            this.titleEl.textContent = showReward
                ? 'REWARD EARNED'
                : coop
                  ? `UPGRADE SHOP · P${this.activeOwner + 1}`
                  : 'UPGRADE SHOP';
        this.ptsEl.textContent = `${state.points} pts`;
        const flawless = state.lastFlawless ? ' · flawless +1' : '';
        this.subEl.textContent = `Wave ${state.lastWave || 1} clear · +${state.lastEarned} pts${flawless}`;
        if (showReward) {
            const isBoss = (state.lastWave || 0) % 5 === 0;
            const basePts = isBoss ? 2 : 1;
            if (this.rewardBadgeEl)
                this.rewardBadgeEl.textContent = `Wave ${state.lastWave || 1} ${isBoss ? 'Boss' : 'Mini-boss'} cleared`;
            if (this.rewardPtsEl) this.rewardPtsEl.textContent = `+${state.lastEarned} PTS`;
            if (this.rewardDetailEl)
                this.rewardDetailEl.textContent = `${isBoss ? 'Boss' : 'Mini-boss'} +${basePts}${flawless} · ${state.points} pts banked`;
            return;
        }

        const nextWave = (state.lastWave || 1) + 1;
        const localReady = !!this.app.runtime?.upgradeReady?.[this.activeOwner];
        this.launchBtn.textContent = localReady
            ? 'Waiting for teammate…'
            : this.#hasNextPilot()
              ? 'Next: Player 2'
              : `Launch Wave ${nextWave}`;
        this.launchBtn.disabled = localReady;

        const canReroll = state.points >= 1;
        this.rerollBtn.disabled = !canReroll;
        this.rerollBtn.textContent = canReroll ? 'Reroll · 1 pts' : 'Insufficient points';

        const cards = state.draft.map((modId, slot) => {
            const mod = UPGRADE_MODS[modId];
            if (!mod) return null;
            const rank = modRank(state, modId);
            const cost = modCost(state, modId);
            const bought = state.bought[slot];
            const affordable = !bought && state.points >= cost && rank < mod.max;

            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'upgrade-card';
            if (bought) card.dataset.state = 'bought';
            else if (!affordable) card.dataset.state = 'locked';
            card.style.setProperty('--tone', mod.tone);
            card.disabled = bought || !affordable;

            const rankLabel =
                mod.max > 1
                    ? `${mod.category} · RANK ${ROMAN[Math.min(rank, ROMAN.length - 1)]}`
                    : `${mod.category} · SPECIAL`;

            const pips = Array.from({ length: mod.max }, (_, i) => {
                const cls = i < rank ? 'on' : i === rank && !bought ? 'next' : '';
                return `<i class="${cls}"></i>`;
            }).join('');

            const art = `<span class="upgrade-icon-sprite" style="--icon-i:${mod.id}" aria-hidden="true"></span>`;

            const actionText = bought
                ? 'Installed'
                : affordable
                  ? `Install · ${cost} pts`
                  : 'Insufficient points';

            card.innerHTML =
                `<span class="upgrade-cat">${rankLabel}</span>` +
                `<span class="upgrade-art">${art}</span>` +
                `<strong>${mod.name}</strong>` +
                `<span class="upgrade-pips" aria-hidden="true">${pips}</span>` +
                `<span class="upgrade-desc">${mod.effect}</span>` +
                `<span class="upgrade-cta">${actionText}</span>`;

            card.addEventListener('click', () => this.buy(slot));
            return card;
        });

        this.cardsEl.replaceChildren(...cards.filter(Boolean));
    }

    buy(slot) {
        const { runtime } = this.app;
        const applied =
            typeof runtime?.upgradeBuy === 'function'
                ? runtime.upgradeBuy(this.activeOwner, slot)
                : runtime?.api?.web_upgrade_buy?.(this.activeOwner, slot);
        if (applied) {
            const state = readUpgradeState(runtime, this.activeOwner);
            this.render(state);
            if (this.root) {
                this.root.dataset.levelup = 'false';
                void this.root.offsetWidth;
                this.root.dataset.levelup = 'true';
                clearTimeout(this.levelupTimer);
                this.levelupTimer = setTimeout(() => {
                    if (this.root) this.root.dataset.levelup = 'false';
                }, 440);
            }
            if (!state || state.points <= 0) {
                this.launchBtn?.focus?.();
            }
        }
    }

    reroll() {
        const { runtime } = this.app;
        const applied =
            typeof runtime?.upgradeReroll === 'function'
                ? runtime.upgradeReroll(this.activeOwner)
                : runtime?.api?.web_upgrade_reroll?.(this.activeOwner);
        if (applied) {
            this.render();
            const first = this.cardsEl.querySelector('button:not(:disabled)') ?? this.launchBtn;
            first?.focus?.();
        }
    }

    close() {
        const { runtime } = this.app;
        if (typeof runtime?.upgradeClose === 'function') runtime.upgradeClose();
        else runtime?.api?.web_upgrade_close?.();
        if (!runtime?.isNet) {
            this.#hide();
            this.app.canvas?.focus?.();
        } else {
            this.render();
        }
    }

    #hide() {
        this.open = false;
        setHidden(this.root, true);
    }

    #onKey(event) {
        if (!this.open) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.close();
        }
    }
}
