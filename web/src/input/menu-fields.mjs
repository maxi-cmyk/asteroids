import { nativeSelectOf } from '../app/ui/custom-selects.mjs';

// Shared field behavior for controller menus. Uses ordinary input/change events
// so draft validation and accessibility follow the same path as pointer input.
export function adjustField(field, direction) {
    if (!field || field.disabled) return false;
    if (field.matches?.('input[type="range"]')) {
        const step = Number(field.step) || 1;
        const minimum = Number(field.min) || 0;
        const maximum = Number(field.max) || 100;
        const value = Math.min(maximum, Math.max(minimum, Number(field.value) + direction * step));
        field.value = String(Number(value.toFixed(4)));
        field.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    }
    const select = nativeSelectOf(field);
    if (select && !select.disabled && select.options?.length) {
        let next = select.selectedIndex;
        let cursor = next;
        for (let step = 0; step < select.options.length; step++) {
            const candidate = Math.min(select.options.length - 1, Math.max(0, cursor + direction));
            if (candidate === cursor) break;
            cursor = candidate;
            if (!select.options[cursor]?.disabled) {
                next = cursor;
                break;
            }
        }
        select.selectedIndex = next;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }
    return false;
}
