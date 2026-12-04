// Custom pixel-themed dropdowns replacing native OS <select> popups across the app.
// Keeps every underlying <select> intact and synchronized so existing DOM queries,
// .value/.options mutations, change handlers, and tests continue to work seamlessly.

const NATIVE_CLASS = 'px-select-native';
const TRIGGER_CLASS = 'px-select-trigger';

const protoValue =
    typeof HTMLSelectElement !== 'undefined'
        ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
        : null;
const protoIndex =
    typeof HTMLSelectElement !== 'undefined'
        ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex')
        : null;
const protoDisabled =
    typeof HTMLSelectElement !== 'undefined'
        ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'disabled')
        : null;

const triggerToSelect = new WeakMap();
const selectToTrigger = new WeakMap();

export function nativeSelectOf(node) {
    if (!node) return null;
    if (triggerToSelect.has(node)) return triggerToSelect.get(node);
    if (node.tagName === 'SELECT' || node.matches?.('select')) return node;
    return null;
}

export function triggerOf(select) {
    return selectToTrigger.get(select) ?? null;
}

export class CustomSelects {
    constructor(doc = document) {
        this.doc = doc;
        this.openEntry = null; // { select, trigger, activeIndex, items }
        this.typeBuffer = '';
        this.typeTimer = 0;
        this.menu = null;
        this.entries = new Set();
        this.installed = false;
    }

    get isOpen() {
        return !!this.openEntry;
    }

    install() {
        if (this.installed) return;
        this.installed = true;
        this.#ensureMenu();
        this.enhanceAll();

        // Watch for any dynamically added selects in the document.
        if (typeof MutationObserver !== 'undefined') {
            this.rootObserver = new MutationObserver(() => this.enhanceAll());
            this.rootObserver.observe(this.doc.body, { childList: true, subtree: true });
        }

        // Close on outside click, window resize, or scroll outside the menu.
        this.doc.addEventListener(
            'pointerdown',
            (event) => {
                if (!this.openEntry) return;
                const { trigger, label } = this.openEntry;
                if (
                    this.menu.contains(event.target) ||
                    trigger.contains(event.target) ||
                    label?.contains(event.target)
                )
                    return;
                this.close(false);
            },
            true,
        );
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', () => this.openEntry && this.#position());
            window.addEventListener(
                'scroll',
                (event) => {
                    if (!this.openEntry) return;
                    if (event.target === this.menu || this.menu.contains(event.target)) return;
                    this.close(false);
                },
                true,
            );
        }
    }

    #ensureMenu() {
        if (this.menu) return;
        const menu = this.doc.createElement('div');
        menu.id = 'pxSelectMenu';
        menu.className = 'px-select-menu';
        menu.setAttribute('role', 'listbox');
        menu.hidden = true;
        menu.addEventListener('pointerdown', (event) => {
            // Keep focus from jumping off before click completes.
            event.preventDefault();
        });
        menu.addEventListener('click', (event) => {
            const option = event.target.closest?.('[role="option"]');
            if (!option || option.getAttribute('aria-disabled') === 'true') return;
            const index = Number(option.dataset.optionIndex);
            if (Number.isInteger(index)) this.#commit(index);
        });
        menu.addEventListener('pointermove', (event) => {
            if (!this.openEntry) return;
            const option = event.target.closest?.('[role="option"]');
            if (!option || option.getAttribute('aria-disabled') === 'true') return;
            const index = Number(option.dataset.optionIndex);
            if (Number.isInteger(index) && index !== this.openEntry.activeIndex) {
                this.#setActive(index, false);
            }
        });
        this.doc.body.append(menu);
        this.menu = menu;
    }

    #shouldSkip(select) {
        if (select.dataset.nativeSelect === 'true') return true;
        // Records filter selects are hidden mirrors driven by chip buttons.
        if (select.id && this.doc.querySelector(`.chips[data-for="${select.id}"]`)) return true;
        return false;
    }

    enhanceAll() {
        for (const select of this.doc.querySelectorAll('select')) {
            if (selectToTrigger.has(select) || this.#shouldSkip(select)) continue;
            this.#enhance(select);
        }
    }

    #enhance(select) {
        const trigger = this.doc.createElement('button');
        trigger.type = 'button';
        trigger.className = TRIGGER_CLASS;
        trigger.setAttribute('role', 'combobox');
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.setAttribute('aria-controls', 'pxSelectMenu');
        if (select.id) trigger.dataset.selectFor = select.id;
        const ariaLabel = select.getAttribute('aria-label');
        if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel);
        const describedBy = select.getAttribute('aria-describedby');
        if (describedBy) trigger.setAttribute('aria-describedby', describedBy);

        const valueSpan = this.doc.createElement('span');
        valueSpan.className = 'px-select-value';
        const caret = this.doc.createElement('span');
        caret.className = 'px-select-caret';
        caret.setAttribute('aria-hidden', 'true');
        trigger.append(valueSpan, caret);

        select.classList.add(NATIVE_CLASS);
        select.tabIndex = -1;
        select.setAttribute('aria-hidden', 'true');
        select.insertAdjacentElement('afterend', trigger);

        triggerToSelect.set(trigger, select);
        selectToTrigger.set(select, trigger);
        const entry = { select, trigger, valueSpan };
        this.entries.add(entry);

        const sync = () => this.#syncTrigger(entry);
        this.#hookSelectProperties(select, trigger, sync);
        select.addEventListener('change', sync);
        select.addEventListener('input', sync);

        if (typeof MutationObserver !== 'undefined') {
            const observer = new MutationObserver(() => {
                sync();
                if (this.openEntry?.select === select) this.#renderMenu();
            });
            observer.observe(select, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['disabled', 'selected', 'label', 'aria-label'],
            });
        }

        // Clicking a <label> wraps or points to the native select; redirect click/focus to trigger.
        const label =
            select.closest('label') ||
            (select.id ? this.doc.querySelector(`label[for="${select.id}"]`) : null);
        if (label) {
            label.addEventListener('click', (event) => {
                if (event.target === trigger || trigger.contains(event.target)) return;
                if (event.target.closest('button, a, input') && event.target !== select) return;
                event.preventDefault();
                if (!trigger.disabled) {
                    trigger.focus();
                    this.toggle(select);
                }
            });
        }

        trigger.addEventListener('click', (event) => {
            event.preventDefault();
            if (trigger.disabled) return;
            this.toggle(select);
        });

        trigger.addEventListener('keydown', (event) => this.#onTriggerKeyDown(event, select));
        sync();
    }

    #hookSelectProperties(select, trigger, sync) {
        select.focus = (options) => trigger.focus(options);
        if (protoValue?.get && protoValue?.set) {
            Object.defineProperty(select, 'value', {
                configurable: true,
                get() {
                    return protoValue.get.call(this);
                },
                set(v) {
                    protoValue.set.call(this, v);
                    sync();
                },
            });
        }
        if (protoIndex?.get && protoIndex?.set) {
            Object.defineProperty(select, 'selectedIndex', {
                configurable: true,
                get() {
                    return protoIndex.get.call(this);
                },
                set(v) {
                    protoIndex.set.call(this, v);
                    sync();
                },
            });
        }
        if (protoDisabled?.get && protoDisabled?.set) {
            Object.defineProperty(select, 'disabled', {
                configurable: true,
                get() {
                    return protoDisabled.get.call(this);
                },
                set(v) {
                    protoDisabled.set.call(this, v);
                    sync();
                },
            });
        }
    }

    #syncTrigger({ select, trigger, valueSpan }) {
        const selected = select.options[select.selectedIndex] ?? select.options[0];
        const text = selected ? selected.textContent.trim() : '';
        if (valueSpan.textContent !== text) valueSpan.textContent = text;
        const disabled = !!select.disabled || select.options.length === 0;
        if (trigger.disabled !== disabled) trigger.disabled = disabled;
        if (disabled && this.openEntry?.select === select) this.close(false);
    }

    toggle(select) {
        if (this.openEntry?.select === select) this.close(true);
        else this.open(select);
    }

    open(select) {
        const trigger = triggerOf(select);
        if (!trigger || trigger.disabled || !select.options.length) return;
        if (this.openEntry && this.openEntry.select !== select) this.close(false);

        const label =
            select.closest('label') ||
            (select.id ? this.doc.querySelector(`label[for="${select.id}"]`) : null);
        this.openEntry = {
            select,
            trigger,
            label,
            activeIndex: Math.max(0, select.selectedIndex),
            items: [],
        };
        trigger.setAttribute('aria-expanded', 'true');
        trigger.dataset.open = 'true';
        this.#applyContextTheme(trigger);
        this.#renderMenu();
        this.menu.hidden = false;
        this.#position();
        this.#scrollActiveIntoView();
    }

    close(restoreFocus = false) {
        if (!this.openEntry) return;
        const { trigger } = this.openEntry;
        trigger.setAttribute('aria-expanded', 'false');
        delete trigger.dataset.open;
        trigger.removeAttribute('aria-activedescendant');
        this.menu.hidden = true;
        this.menu.replaceChildren();
        this.openEntry = null;
        if (restoreFocus && !trigger.disabled) trigger.focus({ preventScroll: true });
    }

    #applyContextTheme(trigger) {
        const view = trigger.closest('[data-view]')?.dataset.view || '';
        const inDrawer = !!trigger.closest('.practice-drawer');
        this.menu.dataset.context = inDrawer ? 'drawer' : view || 'default';
    }

    #renderMenu() {
        if (!this.openEntry) return;
        const { select } = this.openEntry;
        this.menu.replaceChildren();
        const items = [];
        let optIndex = 0;

        const appendOption = (opt, container) => {
            const idx = optIndex++;
            const item = this.doc.createElement('div');
            item.className = 'px-select-option';
            item.id = `px-opt-${idx}`;
            item.setAttribute('role', 'option');
            item.dataset.optionIndex = String(idx);
            const selected = idx === select.selectedIndex;
            item.setAttribute('aria-selected', String(selected));
            if (opt.disabled) item.setAttribute('aria-disabled', 'true');

            const mark = this.doc.createElement('span');
            mark.className = 'px-select-mark';
            mark.setAttribute('aria-hidden', 'true');
            mark.textContent = selected ? '▸' : '';
            const label = this.doc.createElement('span');
            label.className = 'px-select-label';
            label.textContent = opt.textContent;
            item.append(mark, label);
            container.append(item);
            items.push({ el: item, opt, index: idx });
        };

        for (const child of select.children) {
            if (child.tagName === 'OPTGROUP') {
                const group = this.doc.createElement('div');
                group.className = 'px-select-group';
                group.setAttribute('role', 'group');
                if (child.label) {
                    const heading = this.doc.createElement('div');
                    heading.className = 'px-select-group-label';
                    heading.setAttribute('role', 'presentation');
                    heading.textContent = child.label;
                    group.append(heading);
                }
                for (const opt of child.children) {
                    if (opt.tagName === 'OPTION') appendOption(opt, group);
                }
                this.menu.append(group);
            } else if (child.tagName === 'OPTION') {
                appendOption(child, this.menu);
            }
        }

        this.openEntry.items = items;
        const initial = Math.max(0, Math.min(items.length - 1, this.openEntry.activeIndex));
        this.#setActive(initial, false);
    }

    #position() {
        if (!this.openEntry || typeof window === 'undefined') return;
        const { trigger } = this.openEntry;
        const rect = trigger.getBoundingClientRect();
        const gap = 4;
        const pad = 8;
        const vw = window.innerWidth || 1024;
        const vh = window.innerHeight || 768;

        const minW = Math.max(rect.width, 130);
        const maxW = Math.min(360, vw - pad * 2);
        this.menu.style.minWidth = `${Math.round(minW)}px`;
        this.menu.style.maxWidth = `${Math.round(maxW)}px`;

        // Measure preferred height after width constraints.
        this.menu.style.maxHeight = `${Math.min(280, vh - pad * 2)}px`;
        const menuRect = this.menu.getBoundingClientRect();
        const spaceBelow = vh - rect.bottom - gap - pad;
        const spaceAbove = rect.top - gap - pad;
        const openUp = spaceBelow < Math.min(menuRect.height, 180) && spaceAbove > spaceBelow;

        const availH = Math.max(96, Math.min(280, openUp ? spaceAbove : spaceBelow));
        this.menu.style.maxHeight = `${Math.floor(availH)}px`;
        const finalH = Math.min(menuRect.height, availH);

        const left = Math.max(pad, Math.min(rect.left, vw - Math.max(minW, menuRect.width) - pad));
        const top = openUp
            ? Math.max(pad, rect.top - gap - finalH)
            : Math.min(vh - finalH - pad, rect.bottom + gap);

        this.menu.style.left = `${Math.round(left)}px`;
        this.menu.style.top = `${Math.round(top)}px`;
        this.menu.dataset.side = openUp ? 'up' : 'down';
    }

    #setActive(index, scroll = true) {
        if (!this.openEntry) return;
        const { items, trigger } = this.openEntry;
        if (!items.length) return;
        const clamped = Math.max(0, Math.min(items.length - 1, index));
        this.openEntry.activeIndex = clamped;
        for (const item of items) {
            const on = item.index === clamped;
            item.el.dataset.active = String(on);
        }
        trigger.setAttribute('aria-activedescendant', items[clamped].el.id);
        if (scroll) this.#scrollActiveIntoView();
    }

    #scrollActiveIntoView() {
        const active = this.openEntry?.items[this.openEntry.activeIndex]?.el;
        active?.scrollIntoView?.({ block: 'nearest' });
    }

    moveActive(direction) {
        if (!this.openEntry) return false;
        const { items } = this.openEntry;
        if (!items.length) return false;
        let next = this.openEntry.activeIndex;
        for (let step = 0; step < items.length; step++) {
            next = (next + direction + items.length) % items.length;
            if (!items[next].opt.disabled) break;
        }
        this.#setActive(next, true);
        return true;
    }

    confirmActive() {
        if (!this.openEntry) return false;
        this.#commit(this.openEntry.activeIndex);
        return true;
    }

    #commit(index) {
        if (!this.openEntry) return;
        const { select } = this.openEntry;
        const opt = select.options[index];
        if (!opt || opt.disabled) return;
        const changed = select.selectedIndex !== index;
        select.selectedIndex = index;
        this.close(true);
        if (changed) {
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    #onTriggerKeyDown(event, select) {
        const openHere = this.openEntry?.select === select;
        if (event.code === 'Space' || event.code === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            if (openHere) this.confirmActive();
            else this.open(select);
            return;
        }
        if (openHere && event.code === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.close(true);
            return;
        }
        if (openHere && (event.code === 'ArrowDown' || event.code === 'ArrowUp')) {
            event.preventDefault();
            event.stopPropagation();
            this.moveActive(event.code === 'ArrowDown' ? 1 : -1);
            return;
        }
        if (openHere && event.code === 'Home') {
            event.preventDefault();
            event.stopPropagation();
            this.#setActive(0, true);
            return;
        }
        if (openHere && event.code === 'End') {
            event.preventDefault();
            event.stopPropagation();
            this.#setActive(this.openEntry.items.length - 1, true);
            return;
        }
        if (openHere && event.code === 'Tab') {
            this.close(false);
            return;
        }
        if (
            openHere &&
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
        ) {
            event.preventDefault();
            this.typeBuffer += event.key.toLowerCase();
            clearTimeout(this.typeTimer);
            this.typeTimer = setTimeout(() => {
                this.typeBuffer = '';
            }, 500);
            const hit = this.openEntry.items.find(
                (item) =>
                    !item.opt.disabled &&
                    item.opt.textContent.trim().toLowerCase().startsWith(this.typeBuffer),
            );
            if (hit) this.#setActive(hit.index, true);
        }
    }
}
