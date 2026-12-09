import { element, setText } from '../app/ui/dom.mjs';

const sectorsFor = (prestige) =>
    prestige === 0 ? 'Act 1 sectors' : prestige === 1 ? 'Act 2 nebulae' : 'Act 1 and Act 2 mixed';

// The Endless starting-prestige picker: a small dialog over Game mode selection, opened by the Endless
// card. One slider from Prestige 0 to the highest unlocked (for two pilots, the lower of the
// two), what that start gives, the best score on its board, and Launch. With nothing above
// Prestige 0 unlocked there is nothing to pick, so Endless launches straight away.
export function createEndlessPicker({ getRuntime, activeProfile, getPilots, getMax, pick }) {
    const dialog = element('endlessPicker'),
        range = element('prestigeRange');

    function show(prestige) {
        const runtime = getRuntime(),
            board = getPilots() === 2 ? 'coop' : 'solo';
        setText(element('prestigeValue'), String(prestige));
        setText(element('prestigeScore'), `Score ×${prestige + 1}, up to ×${prestige + 5}`);
        setText(element('prestigeSectors'), sectorsFor(prestige));
        const top = prestige > 0 ? runtime?.prestigeBoards?.entries(board, prestige)?.[0] : null;
        setText(
            element('prestigeBest'),
            top ? `Best ${top.score.toLocaleString('en-US')}` : 'No best yet',
        );
        range.setAttribute('aria-valuetext', `Prestige ${prestige}`);
        range.style.setProperty('--fill', `${(prestige / Math.max(1, Number(range.max))) * 100}%`);
    }

    function launch() {
        const prestige = Number(range.value) || 0;
        if (getPilots() !== 2)
            getRuntime()?.campaign?.setLastStartPrestige(activeProfile(), prestige);
        picker.close(false);
        pick(prestige);
    }

    range.addEventListener('input', () => show(Number(range.value) || 0));
    element('prestigeBack').addEventListener('click', () => picker.close());
    element('prestigeStart').addEventListener('click', launch);
    dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        picker.close();
    });

    const picker = {
        get isOpen() {
            return dialog.open;
        },
        open() {
            const max = getMax();
            if (max <= 0) {
                pick(0);
                return;
            }
            const last =
                getPilots() === 2
                    ? max
                    : (getRuntime()?.campaign?.lastStartPrestige(activeProfile()) ?? max);
            range.max = String(max);
            range.value = String(Math.min(max, Math.max(0, last)));
            show(Number(range.value));
            if (!dialog.open) dialog.showModal();
            range.focus();
        },
        // Closing without launching hands focus back to the Endless card.
        close(restore = true) {
            if (dialog.open) dialog.close();
            if (restore) element('endlessPlay').focus();
        },
    };
    return picker;
}
