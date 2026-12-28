import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../site/js/palette.js', import.meta.url), 'utf8');
const CONFIG = {
    palette: {
        configUrl: 'https://example.test/config.nix',
        schemesBaseUrl: 'https://example.test/base16/'
    }
};
const SCHEME_YAML = [
    'palette:',
    ...'0123456789ABCDEF'.split('').map((c, i) => `  base0${c}: "#${String(i).padStart(2, '0')}2233"`)
].join('\n');
const LEGACY_SCHEME_YAML = [
    'scheme: "caroline"',
    ...'0123456789ABCDEF'.split('').map((c, i) => `base0${c}: "${String(i).padStart(2, '0')}2233"`)
].join('\n');

const response = (text, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => text
});

const createContext = ({ fetch, storage = {} }) => {
    const css = {};
    const attrs = { meta: {}, icon: {}, fallback: {} };
    const document = {
        documentElement: {
            style: { setProperty: (key, value) => { css[key] = value; } },
            dataset: {}
        },
        querySelector(selector) {
            if (selector === 'meta[name="theme-color"]') {
                return { setAttribute: (key, value) => { attrs.meta[key] = value; } };
            }
            if (selector === 'link[rel~="icon"]') {
                return { setAttribute: (key, value) => { attrs.icon[key] = value; } };
            }
            if (selector === 'img.logo-fallback') {
                return { set src(value) { attrs.fallback.src = value; } };
            }
            return null;
        }
    };
    const store = { ...storage };
    const localStorage = {
        getItem: (key) => (key in store ? store[key] : null),
        setItem: (key, value) => { store[key] = String(value); }
    };
    const warnings = [];
    const sandbox = {
        window: { CONFIG },
        document,
        localStorage,
        fetch,
        AbortSignal: { timeout: () => undefined },
        console: { warn: (...args) => warnings.push(args.join(' ')) }
    };
    vm.runInNewContext(source, sandbox);
    return { palette: sandbox.window.HeliumPalette, css, store, attrs, warnings };
};

test('refresh uses the active scheme assignment and ignores a commented one', async () => {
    const configText = `
{
  options = { scheme = mkOption { type = types.path; }; };
  config = {
    # scheme = "commented-out";
    scheme = "\${pkgs.base16-schemes}/share/themes/caroline.yaml";
  };
}`;
    const requests = [];
    const { palette, css, store, attrs } = createContext({
        fetch: async (url) => {
            requests.push(url);
            if (url === CONFIG.palette.configUrl) return response(configText);
            if (url.endsWith('/caroline.yaml')) return response(SCHEME_YAML);
            return response('', 404);
        }
    });

    const tokens = await palette.refresh();

    assert.equal(tokens.name, 'caroline');
    assert.ok(requests.some((url) => url.endsWith('/caroline.yaml')));
    assert.ok(!requests.some((url) => url.includes('commented-out')));
    assert.equal(css['--accent'], '#002233');
    assert.equal(tokens.palette.base0F, '#152233');
    assert.ok(attrs.icon.href.startsWith('data:image/svg+xml'));
    assert.ok(store.helium_palette_v1.includes('caroline'));
});

test('refresh ignores a scheme assignment inside a block comment', async () => {
    const configText = `
{
  /* scheme = "commented-out";
     scheme = "also-commented"; */
  scheme = "\${pkgs.base16-schemes}/share/themes/caroline.yaml";
}`;
    const requests = [];
    const { palette } = createContext({
        fetch: async (url) => {
            requests.push(url);
            if (url === CONFIG.palette.configUrl) return response(configText);
            if (url.endsWith('/caroline.yaml')) return response(SCHEME_YAML);
            return response('', 404);
        }
    });

    const tokens = await palette.refresh();

    assert.equal(tokens.name, 'caroline');
    assert.ok(!requests.some((url) => url.includes('commented-out')));
    assert.ok(!requests.some((url) => url.includes('also-commented')));
});

test('refresh falls back to the legacy mirror only on HTTP 404', async () => {
    const configText = 'scheme = "${pkgs.base16-schemes}/share/themes/caroline.yaml";';
    const requests = [];
    const { palette } = createContext({
        fetch: async (url) => {
            requests.push(url);
            if (url === CONFIG.palette.configUrl) return response(configText);
            if (url.startsWith(CONFIG.palette.schemesBaseUrl)) return response('', 404);
            return response(LEGACY_SCHEME_YAML);
        }
    });

    const tokens = await palette.refresh();

    assert.equal(tokens.name, 'caroline');
    assert.equal(tokens.palette.base00, '#002233');
    assert.equal(requests.length, 3);
});

test('refresh does not retry the legacy mirror on a network error', async () => {
    const configText = 'scheme = "${pkgs.base16-schemes}/share/themes/caroline.yaml";';
    const requests = [];
    const { palette, warnings } = createContext({
        fetch: async (url) => {
            requests.push(url);
            if (url === CONFIG.palette.configUrl) return response(configText);
            throw new Error('offline');
        }
    });

    const tokens = await palette.refresh();

    assert.equal(tokens, null);
    assert.equal(requests.length, 2);
    assert.ok(warnings.length > 0);
});

test('cache is used when valid and ignored when malformed', () => {
    const palette = Object.fromEntries(
        '0123456789ABCDEF'.split('').map((c) => [`base0${c}`, '#123456'])
    );
    const valid = JSON.stringify({ name: 'cached', palette });
    const fromCache = createContext({
        storage: { helium_palette_v1: valid },
        fetch: () => { throw new Error('should not fetch'); }
    });
    assert.equal(fromCache.palette.getCurrentTokens().name, 'cached');
    assert.equal(fromCache.css['--accent'], '#123456');

    const malformed = JSON.stringify({ name: 'cached', palette: { ...palette, base00: 'oops' } });
    const fallback = createContext({
        storage: { helium_palette_v1: malformed },
        fetch: () => { throw new Error('should not fetch'); }
    });
    assert.equal(fallback.palette.getCurrentTokens().name, 'caroline');
    assert.equal(fallback.css['--accent'], '#1c1213');
});
