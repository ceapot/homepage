import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');

const makeElement = (tag) => ({
    tagName: tag.toUpperCase(),
    children: [],
    className: '',
    textContent: '',
    style: {},
    append(...nodes) {
        this.children.push(...nodes);
        this.textContent += nodes.map((node) => typeof node === 'string' ? node : node.textContent).join('');
    },
    replaceChildren(...nodes) {
        this.children = [];
        this.textContent = '';
        this.append(...nodes);
    }
});

const createContext = (startTime, links) => {
    let now = startTime.getTime();
    const timers = [];
    const clock = makeElement('h1');
    const date = makeElement('p');
    const linkContainer = makeElement('nav');
    const elements = { clock, date, 'link-container': linkContainer };
    let readyHandler = null;

    const document = {
        readyState: 'loading',
        getElementById: (id) => elements[id] || null,
        createElement: (tag) => makeElement(tag),
        createTextNode: (text) => ({ textContent: String(text) }),
        addEventListener: (type, handler) => {
            if (type === 'DOMContentLoaded') readyHandler = handler;
        },
        removeEventListener: () => {}
    };
    const FakeDate = class extends Date {
        constructor(...args) {
            if (args.length === 0) super(now);
            else super(...args);
        }
    };
    FakeDate.now = () => now;

    const window = { CONFIG: { links } };
    vm.runInNewContext(source, {
        window,
        document,
        Date: FakeDate,
        setTimeout: (handler, delay) => {
            timers.push({ handler, delay });
            return timers.length;
        }
    });
    if (readyHandler) readyHandler();

    return {
        clock,
        date,
        linkContainer,
        timers,
        setNow: (time) => { now = time.getTime(); }
    };
};

test('clock renders the starting minute and updates on minute boundaries', () => {
    const start = new Date(2026, 11, 28, 14, 7, 45, 500);
    const ctx = createContext(start, []);

    assert.equal(ctx.clock.textContent, '2:07');
    assert.equal(ctx.date.textContent, start.toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric'
    }));
    assert.equal(ctx.timers.length, 1);
    assert.equal(ctx.timers[0].delay, 14500);

    const nextMinute = new Date(2026, 11, 28, 14, 8, 0, 0);
    ctx.setNow(nextMinute);
    ctx.timers.shift().handler();
    assert.equal(ctx.clock.textContent, '2:08');
    assert.equal(ctx.timers.length, 1);
    assert.equal(ctx.timers[0].delay, 60000);

    const followingMinute = new Date(2026, 11, 28, 14, 9, 0, 0);
    ctx.setNow(followingMinute);
    ctx.timers.shift().handler();
    assert.equal(ctx.clock.textContent, '2:09');
});

test('links keep only entries with both name and url', () => {
    const ctx = createContext(new Date(2026, 11, 28, 14, 7, 0, 0), [
        { name: 'Good', url: 'https://example.test/' },
        { name: 'No url' },
        { url: 'https://example.test/no-name' },
        null,
        { name: 'Second', url: 'https://two.test/' }
    ]);

    assert.equal(ctx.linkContainer.children.length, 2);
    const first = ctx.linkContainer.children[0].children[0];
    const second = ctx.linkContainer.children[1].children[0];
    assert.equal(first.href, 'https://example.test/');
    assert.equal(first.children[0].textContent, 'Good');
    assert.equal(second.href, 'https://two.test/');
    assert.equal(second.children[0].textContent, 'Second');
});
