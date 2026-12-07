import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CustomSelects, nativeSelectOf, triggerOf } from '../src/app/ui/custom-selects.mjs';
import { adjustField } from '../src/input/menu-fields.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Minimal DOM shim for testing CustomSelects behaviour in Node without a browser.
class FakeElement {
    constructor(tag, doc) {
        this.tagName = tag.toUpperCase();
        this.doc = doc;
        this.children = [];
        this.parentElement = null;
        this.attributes = new Map();
        this.dataset = {};
        this.classList = {
            _set: new Set(),
            add: (...cls) => cls.forEach((c) => this.classList._set.add(c)),
            contains: (c) => this.classList._set.has(c),
        };
        this.style = {};
        this.listeners = new Map();
        this.hidden = false;
        this.disabled = false;
        this.tabIndex = 0;
        this.id = '';
        this._text = '';
        this.focused = false;
    }
    set className(val) {
        this.classList._set = new Set(String(val).split(/\s+/).filter(Boolean));
    }
    get className() {
        return [...this.classList._set].join(' ');
    }
    set textContent(v) {
        this._text = String(v);
    }
    get textContent() {
        return this._text;
    }
    setAttribute(k, v) {
        this.attributes.set(k, String(v));
        if (k === 'id') this.id = String(v);
    }
    getAttribute(k) {
        return this.attributes.get(k) ?? null;
    }
    removeAttribute(k) {
        this.attributes.delete(k);
    }
    append(...nodes) {
        for (const n of nodes) {
            n.parentElement = this;
            this.children.push(n);
        }
    }
    replaceChildren(...nodes) {
        this.children = [];
        this.append(...nodes);
    }
    insertAdjacentElement(pos, node) {
        if (pos === 'afterend' && this.parentElement) {
            const idx = this.parentElement.children.indexOf(this);
            node.parentElement = this.parentElement;
            this.parentElement.children.splice(idx + 1, 0, node);
        }
    }
    addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, []);
        this.listeners.get(type).push(fn);
    }
    dispatchEvent(event) {
        for (const fn of this.listeners.get(event.type) ?? []) fn(event);
        return true;
    }
    closest(selector) {
        let cur = this;
        while (cur) {
            if (cur.matches(selector)) return cur;
            cur = cur.parentElement;
        }
        return null;
    }
    matches(selector) {
        return selector.split(',').some((part) => {
            const s = part.trim();
            if (s === '[data-view]') return 'view' in this.dataset;
            if (s === '.practice-drawer') return this.classList.contains('practice-drawer');
            if (s === '[role="option"]') return this.getAttribute('role') === 'option';
            if (s === 'label') return this.tagName === 'LABEL';
            if (s === 'select') return this.tagName === 'SELECT';
            return false;
        });
    }
    contains(node) {
        if (node === this) return true;
        return this.children.some((c) => c.contains(node));
    }
    focus() {
        this.focused = true;
    }
    getBoundingClientRect() {
        return { left: 40, top: 100, width: 160, height: 36, bottom: 136, right: 200 };
    }
}

class FakeSelect extends FakeElement {
    constructor(doc, id, items) {
        super('select', doc);
        this.id = id;
        this._selectedIndex = 0;
        for (const item of items) {
            if (item.group) {
                const og = new FakeElement('optgroup', doc);
                og.label = item.group;
                for (const optSpec of item.options) {
                    const opt = new FakeElement('option', doc);
                    opt.value = optSpec.value;
                    opt.textContent = optSpec.text;
                    opt.disabled = !!optSpec.disabled;
                    og.append(opt);
                }
                this.append(og);
            } else {
                const opt = new FakeElement('option', doc);
                opt.value = item.value;
                opt.textContent = item.text;
                opt.disabled = !!item.disabled;
                this.append(opt);
            }
        }
    }
    get options() {
        const out = [];
        for (const c of this.children) {
            if (c.tagName === 'OPTION') out.push(c);
            else if (c.tagName === 'OPTGROUP') out.push(...c.children);
        }
        return out;
    }
    get selectedIndex() {
        return this._selectedIndex;
    }
    set selectedIndex(i) {
        this._selectedIndex = i;
    }
    get value() {
        return this.options[this._selectedIndex]?.value ?? '';
    }
    set value(v) {
        const idx = this.options.findIndex((o) => o.value === String(v));
        if (idx >= 0) this._selectedIndex = idx;
    }
}

function makeFakeDoc(selects, chipIds = []) {
    const body = new FakeElement('body', null);
    const view = new FakeElement('section', null);
    view.dataset.view = 'mode';
    body.append(view);
    for (const s of selects) view.append(s);
    const doc = {
        body,
        createElement: (tag) => new FakeElement(tag, doc),
        addEventListener: () => {},
        querySelectorAll: (sel) => (sel === 'select' ? selects : []),
        querySelector: (sel) => {
            for (const id of chipIds) {
                if (sel === `.chips[data-for="${id}"]`) return { id };
            }
            return null;
        },
    };
    return doc;
}

test('CustomSelects enhances visible selects, skips chip-backed selects, and supports optgroups', () => {
    const visible = new FakeSelect(null, 'bossPick', [
        {
            group: 'Bosses',
            options: [
                { value: '0', text: 'Sentinel · wave 5' },
                { value: '1', text: 'Ringwarden · wave 10' },
            ],
        },
        {
            group: 'Mini-bosses',
            options: [{ value: '6', text: 'Picket · wave 3' }],
        },
    ]);
    const chipBacked = new FakeSelect(null, 'recordsMode', [{ value: 'solo', text: 'Endless' }]);
    const doc = makeFakeDoc([visible, chipBacked], ['recordsMode']);

    const cs = new CustomSelects(doc);
    cs.install();

    const trigger = triggerOf(visible);
    assert.ok(trigger, 'visible select gets a custom trigger button');
    assert.equal(triggerOf(chipBacked), null, 'chip-backed hidden select is skipped');
    assert.equal(nativeSelectOf(trigger), visible);
    assert.equal(trigger.getAttribute('role'), 'combobox');
    assert.equal(trigger.children[0].textContent, 'Sentinel · wave 5');
    assert.equal(visible.tabIndex, -1);

    // Open menu, navigate with moveActive, confirm selection -> fires change on native select.
    let changes = 0;
    visible.addEventListener('change', () => changes++);
    cs.open(visible);
    assert.equal(cs.isOpen, true);
    assert.equal(cs.menu.hidden, false);
    assert.equal(cs.menu.children.length, 2, 'renders both optgroup sections');
    cs.moveActive(1);
    cs.confirmActive();
    assert.equal(cs.isOpen, false);
    assert.equal(visible.value, '1');
    assert.equal(changes, 1);
    assert.equal(trigger.children[0].textContent, 'Ringwarden · wave 10');

    // adjustField works directly on the custom trigger (keyboard Left/Right & controller).
    assert.equal(adjustField(trigger, 1), true);
    assert.equal(visible.value, '6');
    assert.equal(changes, 2);
    assert.equal(trigger.children[0].textContent, 'Picket · wave 3');
});

test('theme.css imports selects.css with square pixel-art dropdown styling', () => {
    const theme = readFileSync(resolve(root, 'theme.css'), 'utf8');
    const css = readFileSync(resolve(root, 'styles/theme/selects.css'), 'utf8');
    assert.match(theme, /styles\/theme\/selects\.css/);
    assert.match(css, /\.px-select-trigger\s*\{/);
    assert.match(css, /\.px-select-menu\s*\{/);
    assert.match(css, /border-radius:\s*0/);
    assert.match(css, /font-family:\s*var\(--font-body\)/);
});
