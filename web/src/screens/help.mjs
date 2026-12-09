import { element } from '../app/ui/dom.mjs';
import { KEY_ACTIONS, PAD_ACTIONS, PAD_BUTTONS, keyLabel } from '../state/settings.mjs';

export function createHelpScreen(settings) {
    let lastHelpDevice = '';
    let slideIndex = 0;
    let wired = false;

    const tabs = () => Array.from(document.querySelectorAll('[data-help-slide]'));
    const panels = () => Array.from(document.querySelectorAll('[data-slide-panel]'));

    function showSlide(next) {
        const list = panels();
        if (!list.length) return;
        slideIndex = Math.max(0, Math.min(list.length - 1, next));
        for (const tab of tabs()) {
            const on = Number(tab.dataset.helpSlide) === slideIndex;
            tab.setAttribute('aria-selected', String(on));
            tab.tabIndex = on ? 0 : -1;
        }
        for (const panel of list) {
            panel.hidden = Number(panel.dataset.slidePanel) !== slideIndex;
        }
        const prev = document.getElementById('helpPrev');
        const nextBtn = document.getElementById('helpNext');
        const step = document.getElementById('helpStep');
        if (prev) prev.disabled = slideIndex === 0;
        if (nextBtn) nextBtn.disabled = slideIndex === list.length - 1;
        if (step) step.textContent = `${slideIndex + 1} / ${list.length}`;
    }

    function wireSlides() {
        if (wired) return;
        wired = true;
        for (const tab of tabs()) {
            tab.addEventListener('click', () => showSlide(Number(tab.dataset.helpSlide)));
        }
        document
            .getElementById('helpPrev')
            ?.addEventListener('click', () => showSlide(slideIndex - 1));
        document
            .getElementById('helpNext')
            ?.addEventListener('click', () => showSlide(slideIndex + 1));
        document.querySelector('[data-view="help"]')?.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowRight') {
                event.preventDefault();
                showSlide(slideIndex + 1);
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                showSlide(slideIndex - 1);
            }
        });
        showSlide(0);
    }

    function render(controller) {
        wireSlides();
        const signature = JSON.stringify([controller, settings]);
        if (lastHelpDevice === signature) return;
        lastHelpDevice = signature;
        element('helpDevice').textContent = controller
            ? 'Connected controller · current profile bindings'
            : 'Keyboard + mouse · current profile bindings';
        const rows = controller
            ? [
                  ['Move / Aim', 'Left stick / Right stick'],
                  ...Object.entries(PAD_ACTIONS).map(([key, [label]]) => [
                      label,
                      PAD_BUTTONS[settings.buttons[key]],
                  ]),
                  [
                      'Precision movement',
                      `${PAD_BUTTONS[settings.buttons.shield]} + ${PAD_BUTTONS[settings.buttons.precision]}`,
                  ],
              ]
            : [
                  [
                      'Move',
                      ['up', 'left', 'down', 'right']
                          .map((k) => keyLabel(settings.keys[k]))
                          .join(' / ') + ' or arrows',
                  ],
                  [
                      'Aim',
                      'Mouse or ' +
                          ['aimUp', 'aimLeft', 'aimDown', 'aimRight']
                              .map((k) => keyLabel(settings.keys[k]))
                              .join(' / '),
                  ],
                  ...['fire', 'laser', 'shield', 'precision', 'pause'].map((key) => [
                      KEY_ACTIONS[key][0],
                      keyLabel(settings.keys[key]) +
                          (key === 'fire'
                              ? ' / left click / Enter'
                              : key === 'laser'
                                ? ' / right click'
                                : key === 'pause'
                                  ? ' / Esc'
                                  : ''),
                  ]),
              ];
        const list = element('helpBindings');
        list.replaceChildren();
        for (const [label, value] of rows) {
            const dt = document.createElement('dt'),
                dd = document.createElement('dd');
            dt.textContent = label;
            dd.textContent = value;
            list.append(dt, dd);
        }
    }
    return { render, showSlide };
}
