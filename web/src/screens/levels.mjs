import { element, setAttr, setData, setText } from '../app/ui/dom.mjs';
import { actLevel } from '../state/act-level.mjs';
import { Backgrounds, WIDTH, HEIGHT } from '../render/backgrounds.mjs';
import { ALL_BOSS_SHEETS } from '../boss/scene.mjs';
import {
    ACT1_LEVELS,
    LEVELS,
    LEVEL_COUNT,
    STAR_BITS,
    clock,
    starCount,
} from '../state/campaign-data.mjs';

const ACT_COPY = Object.freeze({
    1: 'Act 1 · Inner Sectors: six regions, each ending with its boss.',
    2: 'Act 2 · Deep Nebulae: six nebula sectors with new rocks and six new bosses.',
});

// Where each stop sits on the route, as fractions of the map field: a winding path, left to
// right, alternating low and high.
const STOPS = Object.freeze([
    [0, 0.82],
    [0.2, 0.14],
    [0.4, 0.76],
    [0.6, 0.1],
    [0.8, 0.7],
    [1, 0.16],
]);

// The world each Act 1 region paints, and where (in the region's 480×270 sky). The roadmap
// crops a round window around it. Act 2 has no worlds, so its window is the nebula's middle.
const WORLDS = Object.freeze([
    { name: 'storm-giant', x: 398, y: 222 },
    { name: 'ice-giant', x: 352, y: 168 },
    { name: 'lava-world', x: 122, y: 100 },
    { name: 'moon-large', x: 338, y: 104 },
    { name: 'ocean-world', x: 128, y: 98 },
    { name: 'sgr-a', x: 318, y: 132 },
]);
const PLANET = 96;

const star = (on) => {
    const node = document.createElement('i');
    node.className = 'star';
    node.dataset.on = String(on);
    node.setAttribute('aria-hidden', 'true');
    return node;
};
export const starsLabel = (mask) => `${starCount(mask)} of 3 stars`;

// Route from stop to stop as smooth S-bends, in the SVG's 0–100 box.
function routePath(count) {
    const point = ([x, y]) => [x * 100, y * 100];
    let d = '';
    for (let i = 0; i < count; i++) {
        const [x, y] = point(STOPS[i]);
        if (i === 0) {
            d = `M ${x} ${y}`;
            continue;
        }
        const [px, py] = point(STOPS[i - 1]);
        const mid = (x - px) / 2;
        d += ` C ${px + mid} ${py}, ${x - mid} ${y}, ${x} ${y}`;
    }
    return d;
}

// The level select as a roadmap (nextSteps.md C1 & C3): each act is a route through six regions,
// one planet per stop. Flown legs of the route are solid, the rest dotted. The bar underneath
// names the stop under focus (or the next one to fly), its bosses and times, with Launch.
export function createLevelsScreen({ getArt, getBossArt, getRuntime, activeProfile, pick }) {
    let built = false,
        sky = null,
        skyDone = false,
        selectedAct = 1,
        userChoseAct = false,
        shown = null,
        detailDrawn = -1;
    const stops = [];
    const state = new Map(); // level -> { open, mask, record }
    let tabs = [];

    const isOpen = (level) => state.get(level)?.open ?? level === 1;
    const actStops = () => stops.filter(({ info }) => info.act === selectedAct);
    // The first open, unflown stop in the act on screen (or its last open one).
    const nextStop = () => {
        const list = actStops();
        return (
            list.find(({ info }) => isOpen(info.level) && !state.get(info.level)?.mask) ??
            list.filter(({ info }) => isOpen(info.level)).pop() ??
            list[0]
        );
    };

    function selectAct(act, { byUser = false, focus = false } = {}) {
        selectedAct = act === 2 ? 2 : 1;
        if (byUser) userChoseAct = true;
        if (built) {
            renderActState();
            if (focus) tabs[selectedAct - 1]?.focus();
        }
    }

    function showDetail(stop) {
        if (!stop) return;
        shown = stop;
        const { info } = stop;
        const open = isOpen(info.level),
            record = state.get(info.level)?.record;
        setText(element('levelDetailName'), info.region.name);
        const facts = open
            ? [
                  actLevel(info.level),
                  `Boss: ${info.boss}`,
                  `Par ${clock(info.parMs)}`,
                  `Best ${record ? clock(record.bestMs) : '—'}`,
              ]
            : [actLevel(info.level), `Clear ${actLevel(info.level - 1)} to open`];
        element('levelDetailInfo').replaceChildren(
            ...facts.map((fact) => {
                const node = document.createElement('span');
                node.textContent = fact;
                return node;
            }),
        );
        const launch = element('levelLaunch');
        launch.disabled = !open;
        setAttr(launch, 'aria-label', `Launch ${actLevel(info.level)}, ${info.region.name}`);
        drawDetailBoss();
    }

    function drawDetailBoss() {
        if (!shown || detailDrawn === shown.info.level) return;
        const canvas = element('levelDetailBoss');
        if (getBossArt()?.icon(shown.info.bossKind, canvas)) detailDrawn = shown.info.level;
        else canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
        setData(canvas, 'state', isOpen(shown.info.level) ? 'open' : 'locked');
    }

    function renderActState() {
        const list = element('levelList');
        setData(list, 'act', String(selectedAct));
        for (const tab of tabs) {
            const on = Number(tab.dataset.act) === selectedAct;
            setAttr(tab, 'aria-selected', String(on));
            tab.tabIndex = on ? 0 : -1;
        }
        for (const { info, button } of stops) button.hidden = info.act !== selectedAct;
        const summary = document.getElementById('levelsActSummary');
        if (summary) setText(summary, ACT_COPY[selectedAct]);
        setText(element('levelsNote'), '');
        // Route: dotted all the way, solid up to the next stop to fly.
        const next = nextStop();
        for (const stop of stops) setData(stop.button, 'next', String(stop === next));
        const reached = actStops().indexOf(next) + 1;
        const map = list.closest('.level-field');
        map.querySelector('.level-route-all').setAttribute('d', routePath(STOPS.length));
        map.querySelector('.level-route-done').setAttribute('d', routePath(Math.max(reached, 1)));
        detailDrawn = -1;
        showDetail(next);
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
            const index = (info.level - 1) % ACT1_LEVELS;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'level-stop';
            button.dataset.level = String(info.level);
            button.dataset.act = String(info.act);
            button.setAttribute('role', 'listitem');
            button.style.setProperty('--x', String(STOPS[index][0]));
            button.style.setProperty('--y', String(STOPS[index][1]));
            const planet = document.createElement('canvas');
            planet.className = 'level-planet';
            planet.width = planet.height = PLANET;
            planet.setAttribute('aria-hidden', 'true');
            const number = document.createElement('i');
            number.className = 'level-num';
            number.textContent = String(index + 1);
            number.setAttribute('aria-hidden', 'true');
            const next = document.createElement('em');
            next.className = 'level-next';
            next.textContent = 'Next!';
            next.setAttribute('aria-hidden', 'true');
            const name = document.createElement('strong');
            name.textContent = info.region.name;
            const stars = document.createElement('span');
            stars.className = 'level-stars';
            stars.append(star(false), star(false), star(false));
            const lock = document.createElement('span');
            lock.className = 'level-lock';
            lock.textContent = index > 0 ? `Clear ${index} first` : 'Clear Act 1 first';
            button.append(planet, number, next, name, stars, lock);
            const stop = { info, button, planet, stars };
            button.addEventListener('pointerenter', () => showDetail(stop));
            button.addEventListener('focus', () => showDetail(stop));
            button.addEventListener('click', () => {
                if (!isOpen(info.level)) {
                    setText(
                        element('levelsNote'),
                        `Clear ${actLevel(info.level - 1)} to open ${actLevel(info.level)}.`,
                    );
                    return;
                }
                pick(info.level);
            });
            list.append(button);
            stops.push(stop);
        }
        element('levelLaunch').addEventListener('click', () => {
            if (shown && isOpen(shown.info.level)) pick(shown.info.level);
        });
        // Leaving the map puts the next stop back in the bar.
        list.addEventListener('pointerleave', () => {
            if (!list.contains(document.activeElement)) showDetail(nextStop());
        });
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
            for (const { info, button, stars } of stops) {
                const open = progress?.isOpen(profile, info.level) ?? info.level === 1;
                const mask = progress?.stars(profile, info.level) ?? 0;
                const record = progress?.best(profile, info.level);
                state.set(info.level, { open, mask, record });
                setAttr(button, 'aria-disabled', String(!open));
                setData(button, 'state', !open ? 'locked' : mask ? 'cleared' : 'open');
                stars.querySelectorAll('.star').forEach((node, i) => {
                    const on = String(!!(mask & STAR_BITS[i]));
                    if (node.dataset.on !== on) node.dataset.on = on;
                });
                setAttr(stars, 'aria-label', starsLabel(mask));
                const best = record
                    ? ` Best ${clock(record.bestMs)}, ${record.bestScore.toLocaleString('en-US')} points.`
                    : '';
                button.setAttribute(
                    'aria-label',
                    `${actLevel(info.level)}, ${info.region.name}. ${info.mini} then ${info.boss}. ${open ? starsLabel(mask) + '.' + best : 'Locked.'}`,
                );
            }
            const total = progress?.totalStars(profile) ?? 0;
            const actStars = (from, to) =>
                LEVELS.slice(from, to).reduce(
                    (n, l) => n + starCount(progress?.stars(profile, l.level) ?? 0),
                    0,
                );
            const act2Open = progress?.isOpen(profile, ACT1_LEVELS + 1) ?? false;
            if (!userChoseAct) selectedAct = act2Open ? 2 : 1;
            setText(element('levelsStars'), `${total} / ${LEVEL_COUNT * 3}`);
            setText(element('act1Stars'), `${actStars(0, ACT1_LEVELS)} / ${ACT1_LEVELS * 3} ★`);
            setText(
                element('act2Stars'),
                act2Open
                    ? `${actStars(ACT1_LEVELS)} / ${(LEVEL_COUNT - ACT1_LEVELS) * 3} ★`
                    : 'Clear Act 1',
            );
            setData(element('actTab2'), 'locked', String(!act2Open));
            renderActState();
        },
        selectAct,
        // Paints the planets and the boss in the bar once their art has loaded.
        draw() {
            if (!built) return;
            const art = getArt();
            if (art?.worlds && !skyDone) {
                sky ??= new Backgrounds({ reduced: true });
                if (!sky.worlds) sky.setWorlds(art.worlds);
                const scratch = document.createElement('canvas');
                scratch.width = WIDTH;
                scratch.height = HEIGHT;
                const sctx = scratch.getContext('2d');
                for (const { info, planet } of stops) {
                    sky.paintRegion(sctx, info.backdropIndex, 0);
                    const world = info.act === 1 ? WORLDS[info.regionIndex] : null;
                    const frame = world && art.worlds.frames?.[world.name];
                    const side = frame
                        ? Math.min(HEIGHT, Math.round(Math.max(frame.w, frame.h) * 1.25))
                        : 150;
                    const cx = world ? world.x : WIDTH / 2,
                        cy = world ? world.y : HEIGHT / 2;
                    const x = Math.max(0, Math.min(WIDTH - side, Math.round(cx - side / 2))),
                        y = Math.max(0, Math.min(HEIGHT - side, Math.round(cy - side / 2)));
                    const ctx = planet.getContext('2d');
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(scratch, x, y, side, side, 0, 0, PLANET, PLANET);
                }
                skyDone = true;
            }
            drawDetailBoss();
        },
    };
}
