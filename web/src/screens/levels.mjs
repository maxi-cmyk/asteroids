import { element, setAttr, setData, setText } from '../app/ui/dom.mjs';
import { Backgrounds, WIDTH, HEIGHT } from '../render/backgrounds.mjs';
import { ALL_BOSS_SHEETS, KINDS } from '../boss/scene.mjs';
import {
    ACT1_LEVELS,
    LEVELS,
    LEVEL_COUNT,
    STAR_BITS,
    STAR_NAMES,
    clock,
    starCount,
} from '../state/campaign-data.mjs';

const ACT_COPY = Object.freeze({
    1: 'Act 1 · Inner Sectors: six levels, one per region, each ending with its region boss.',
    2: 'Act 2 · Deep Nebulae: six Hubble-nebula sectors with new rock types and six new bosses.',
});

const star = (on) => {
    const node = document.createElement('i');
    node.className = 'star';
    node.dataset.on = String(on);
    node.setAttribute('aria-hidden', 'true');
    return node;
};
export const starsLabel = (mask) => `${starCount(mask)} of 3 stars`;

// The level select (nextSteps.md C1 & C3): Act 1 (levels 1–6) and Act 2 (levels 7–12) as two
// separate tabbed pages of six cards each. Each card shows its region's sky, the silhouettes of
// its mini-boss and boss (in colour once beaten), stars earned, and best time and score.
export function createLevelsScreen({ getArt, getBossArt, getRuntime, activeProfile, pick }) {
    let built = false,
        sky = null,
        skyDone = false,
        selectedAct = 1,
        userChoseAct = false;
    const cards = [];
    let tabs = [];

    function selectAct(act, { byUser = false, focus = false } = {}) {
        selectedAct = act === 2 ? 2 : 1;
        if (byUser) userChoseAct = true;
        if (built) {
            renderActState();
            if (focus) tabs[selectedAct - 1]?.focus();
        }
    }

    function renderActState() {
        const list = element('levelList');
        setData(list, 'act', String(selectedAct));
        for (const tab of tabs) {
            const on = Number(tab.dataset.act) === selectedAct;
            setAttr(tab, 'aria-selected', String(on));
            tab.tabIndex = on ? 0 : -1;
        }
        for (const { info, button } of cards) {
            button.hidden = info.act !== selectedAct;
        }
        const summary = document.getElementById('levelsActSummary');
        if (summary) setText(summary, ACT_COPY[selectedAct]);
        const actLevels = LEVELS.filter((l) => l.act === selectedAct);
        setText(
            element('levelsNote'),
            `${STAR_NAMES.join(' · ')}. Act ${selectedAct} par times: ${actLevels.map((l) => clock(l.parMs)).join(', ')}.`,
        );
    }

    function build() {
        if (built) return;
        built = true;
        const list = element('levelList');
        tabs = [element('actTab1'), element('actTab2')];
        for (const tab of tabs) {
            tab.addEventListener('click', () =>
                selectAct(Number(tab.dataset.act), { byUser: true }),
            );
            tab.addEventListener('keydown', (event) => {
                if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                    event.preventDefault();
                    selectAct(selectedAct === 1 ? 2 : 1, { byUser: true, focus: true });
                }
            });
        }
        for (const info of LEVELS) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'level-card';
            button.dataset.level = String(info.level);
            button.dataset.act = String(info.act);
            button.setAttribute('role', 'listitem');
            const art = document.createElement('canvas');
            art.className = 'level-sky';
            art.width = WIDTH;
            art.height = HEIGHT;
            art.setAttribute('aria-hidden', 'true');
            const tag = document.createElement('em');
            tag.textContent = `ACT ${info.act} · LEVEL ${info.level}`;
            const name = document.createElement('strong');
            name.textContent = info.region.name;
            const foes = document.createElement('span');
            foes.className = 'level-foes';
            const icons = [info.miniKind, info.bossKind].map((kind) => {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = KINDS[kind].mini ? 48 : 64;
                canvas.dataset.kind = String(kind);
                canvas.setAttribute('aria-hidden', 'true');
                return canvas;
            });
            const names = document.createElement('b');
            names.textContent = `${info.mini} · ${info.boss}`;
            foes.append(...icons, names);
            const stars = document.createElement('span');
            stars.className = 'level-stars';
            stars.append(star(false), star(false), star(false));
            const best = document.createElement('span');
            best.className = 'level-best';
            button.append(art, tag, name, foes, stars, best);
            button.addEventListener('click', () => {
                if (button.getAttribute('aria-disabled') === 'true') {
                    setText(
                        element('levelsNote'),
                        `Clear level ${info.level - 1} to open level ${info.level}.`,
                    );
                    return;
                }
                pick(info.level);
            });
            list.append(button);
            cards.push({ info, button, art, icons, stars, best });
        }
        const bossArt = getBossArt();
        for (const sheet of ALL_BOSS_SHEETS) bossArt?.load(sheet);
    }
    return {
        install: build,
        render() {
            build();
            const runtime = getRuntime(),
                profile = activeProfile();
            const progress = runtime?.campaign;
            const defeated = runtime?.bossRecords.profiles[profile] ?? {};
            for (const { info, button, icons, stars, best } of cards) {
                const open = progress?.isOpen(profile, info.level) ?? info.level === 1;
                const mask = progress?.stars(profile, info.level) ?? 0;
                const record = progress?.best(profile, info.level);
                setAttr(button, 'aria-disabled', String(!open));
                setData(button, 'state', !open ? 'locked' : mask ? 'cleared' : 'open');
                stars.querySelectorAll('.star').forEach((node, i) => {
                    const on = String(!!(mask & STAR_BITS[i]));
                    if (node.dataset.on !== on) node.dataset.on = on;
                });
                setAttr(stars, 'aria-label', starsLabel(mask));
                setText(
                    best,
                    !open
                        ? `Clear level ${info.level - 1} first`
                        : record
                          ? `Best ${clock(record.bestMs)} · ${record.bestScore.toLocaleString('en-US')}`
                          : 'Not cleared yet',
                );
                for (const canvas of icons) {
                    const kind = Number(canvas.dataset.kind);
                    setData(canvas, 'state', defeated[KINDS[kind].id] ? 'beaten' : 'unseen');
                }
                button.setAttribute(
                    'aria-label',
                    `Level ${info.level}, ${info.region.name}. ${info.mini} then ${info.boss}. ${open ? starsLabel(mask) : 'Locked'}.`,
                );
            }
            const total = progress?.totalStars(profile) ?? 0;
            const act1Stars = LEVELS.slice(0, ACT1_LEVELS).reduce(
                (n, l) => n + starCount(progress?.stars(profile, l.level) ?? 0),
                0,
            );
            const act2Stars = LEVELS.slice(ACT1_LEVELS).reduce(
                (n, l) => n + starCount(progress?.stars(profile, l.level) ?? 0),
                0,
            );
            const act2Open = progress?.isOpen(profile, ACT1_LEVELS + 1) ?? false;
            if (!userChoseAct) selectedAct = act2Open ? 2 : 1;
            setText(element('levelsStars'), `${total} / ${LEVEL_COUNT * 3}`);
            setText(element('act1Stars'), `${act1Stars} / ${ACT1_LEVELS * 3} ★`);
            setText(
                element('act2Stars'),
                act2Open
                    ? `${act2Stars} / ${(LEVEL_COUNT - ACT1_LEVELS) * 3} ★`
                    : 'Locked · Clear Act 1',
            );
            setData(element('actTab2'), 'locked', String(!act2Open));
            renderActState();
        },
        selectAct,
        // Paints the skies and boss icons once their art has loaded (a few frames after start).
        draw() {
            if (!built) return;
            const art = getArt();
            if (art?.worlds && !skyDone) {
                sky ??= new Backgrounds({ reduced: true });
                if (!sky.worlds) sky.setWorlds(art.worlds);
                for (const { info, art: canvas } of cards)
                    sky.paintRegion(canvas.getContext('2d'), info.backdropIndex, 0);
                skyDone = true;
            }
            const bossArt = getBossArt();
            for (const { icons } of cards)
                for (const canvas of icons)
                    if (
                        canvas.dataset.drawn !== 'yes' &&
                        bossArt?.icon(Number(canvas.dataset.kind), canvas)
                    )
                        canvas.dataset.drawn = 'yes';
        },
    };
}
