import { element } from '../../app/ui/dom.mjs';
import { SHIPS } from '../../ship/catalogue.mjs';

// Each stat as a five-step bar, ranked against the whole fleet (more bars is always better:
// faster top speed, quicker acceleration and braking), with the real number beside it.
const STATS = [
    { label: 'Speed', key: 'speed', better: 1, text: (v) => `${v.toFixed(2)}×` },
    { label: 'Thrust', key: 'acceleration', better: -1, text: (v) => `${v} ms` },
    { label: 'Brakes', key: 'braking', better: -1, text: (v) => `${v} ms` },
];

export function statSteps(stat, value) {
    const values = SHIPS.map((ship) => ship[stat.key]);
    const min = Math.min(...values),
        max = Math.max(...values);
    const t = max === min ? 1 : (value - min) / (max - min);
    return 1 + Math.round((stat.better > 0 ? t : 1 - t) * 4);
}

export function renderHangarStats(ship) {
    element('loadoutDetails').replaceChildren(
        ...STATS.map((stat) => {
            const row = document.createElement('div'),
                label = document.createElement('dt'),
                value = document.createElement('dd'),
                bar = document.createElement('span'),
                number = document.createElement('b');
            const steps = statSteps(stat, ship[stat.key]);
            label.textContent = stat.label;
            bar.className = 'hangar-bar';
            bar.setAttribute('aria-hidden', 'true');
            for (let i = 0; i < 5; i++) {
                const pip = document.createElement('i');
                if (i < steps) pip.dataset.on = 'true';
                bar.append(pip);
            }
            number.textContent = stat.text(ship[stat.key]);
            value.append(bar, number);
            row.append(label, value);
            return row;
        }),
    );
}
