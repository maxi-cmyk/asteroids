// Boss HUD: the entrance card and the slim health bar under the top HUD. Both are
// DOM so the type stays crisp; they only read the scene.
import { KINDS, TIER_NAMES, bossState } from './scene.mjs';
import { regionForWave } from '../render/regions.mjs';

export function createBossUi(root = document) {
    const intro = root.getElementById('bossIntro');
    const bar = root.getElementById('bossBar');
    if (!intro || !bar) return { render() {} };
    const title = intro.querySelector('b'),
        sub = intro.querySelector('.boss-region'),
        tag = intro.querySelector('.boss-tier');
    const label = bar.querySelector('.boss-name'),
        track = bar.querySelector('.boss-track'),
        fill = track.querySelector('i'),
        pearl = track.querySelector('.boss-pearl');
    let kind = -1,
        stage = 0,
        lastRatio = 1,
        flashTimer = 0,
        hitTimer = 0;
    const setHidden = (node, hidden) => {
        if (node.hidden !== hidden) node.hidden = hidden;
    };
    const triggerHit = (fromRatio, toRatio) => {
        bar.classList.remove('hit');
        void bar.offsetWidth;
        bar.classList.add('hit');
        clearTimeout(hitTimer);
        hitTimer = setTimeout(() => bar.classList.remove('hit'), 160);
        const chip = document.createElement('span');
        chip.className = 'boss-chip';
        chip.style.left = `${(toRatio * 100).toFixed(2)}%`;
        chip.style.width = `${Math.max(1.5, (fromRatio - toRatio) * 100).toFixed(2)}%`;
        track.append(chip);
        setTimeout(() => chip.remove(), 380);
    };
    return {
        // `visible` is false on Pause, Results and the menus.
        render(scene, visible = true) {
            const state = bossState(scene);
            if (!visible || !state.active) {
                setHidden(intro, true);
                setHidden(bar, true);
                if (!state.active) {
                    kind = -1;
                    stage = 0;
                    lastRatio = 1;
                }
                return;
            }
            const info = KINDS[state.kind];
            if (kind !== state.kind) {
                kind = state.kind;
                stage = state.stage;
                lastRatio = 1;
                title.textContent = info.name;
                sub.textContent = state.mini
                    ? `Mini-boss · ${regionForWave(Math.max(1, state.wave || 1)).name}`
                    : regionForWave(Math.max(1, state.wave || 5)).name;
                tag.textContent = state.tier ? `Tier ${TIER_NAMES[Math.min(3, state.tier)]}` : '';
                label.textContent = state.practice ? `${info.name} · practice` : info.name;
                track.querySelectorAll('u').forEach((node) => node.remove());
                for (const at of info.phases) {
                    const notch = document.createElement('u');
                    notch.style.left = `${at * 100}%`;
                    track.append(notch);
                }
            }
            const entering = state.entrance < 1;
            setHidden(intro, !entering || state.mini);
            intro.dataset.beat =
                state.entrance < 0.18 ? 'in' : state.entrance > 0.8 ? 'out' : 'hold';
            setHidden(bar, entering);
            const ratio = state.maximum
                ? Math.max(0, Math.min(1, state.health / state.maximum))
                : 0;
            if (!entering && ratio < lastRatio - 0.002) triggerHit(lastRatio, ratio);
            lastRatio = ratio;
            fill.style.width = `${(ratio * 100).toFixed(1)}%`;
            bar.dataset.mini = String(state.mini);
            bar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
            if (state.stage > stage && stage > 0) {
                bar.classList.remove('crossed');
                void bar.offsetWidth;
                bar.classList.add('crossed');
                clearTimeout(flashTimer);
                flashTimer = setTimeout(() => bar.classList.remove('crossed'), 420);
            }
            stage = state.stage;
            // The Zodiarch's pearl window (nextSteps.md R2): a pearl at the bar's end, lit while
            // the window is open, its ring draining as the timer; it glints during the tell.
            if (pearl) {
                const slot = info.aux?.pearl,
                    value = slot === undefined ? 0 : state.aux[slot];
                setHidden(pearl, slot === undefined);
                const look = value > 0 ? 'open' : value < 0 ? 'tell' : 'shut';
                if (pearl.dataset.state !== look) pearl.dataset.state = look;
                pearl.style.setProperty('--left', value > 0 ? value.toFixed(3) : '0');
            }
        },
    };
}
