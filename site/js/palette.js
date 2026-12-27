/* ============================================================
   BASE16 PALETTE
   ------------------------------------------------------------
   Reads the active base16 scheme from the dotfiles repo, turns
   it into the CSS tokens used by the page, and caches the last
   good palette in localStorage for instant first paint.
   ============================================================ */

(function () {
    'use strict';

    const STORAGE_KEY = 'helium_palette_v1';
    const PALETTE_KEYS = [
        'base00', 'base01', 'base02', 'base03',
        'base04', 'base05', 'base06', 'base07',
        'base08', 'base09', 'base0A', 'base0B',
        'base0C', 'base0D', 'base0E', 'base0F'
    ];

    /* Offline/first-load fallback only. The live palette comes from dotfiles. */
    const FALLBACK_PALETTE = {
        base00: '#1c1213', base01: '#3a2425', base02: '#563837', base03: '#6d4745',
        base04: '#8b5d57', base05: '#a87569', base06: '#c58d7b', base07: '#e3a68c',
        base08: '#c24f57', base09: '#a63650', base0A: '#f28171', base0B: '#806c61',
        base0C: '#6b6566', base0D: '#684c59', base0E: '#a63650', base0F: '#893f45'
    };

    const NIXOS_ARM_PATH = 'M29.82,51.12 L55.09,94.89 L43.48,95.00 L36.73,83.24 L29.94,94.94 L24.17,94.94 L21.21,89.83 L30.89,73.18 L24.02,61.23 Z';

    const root = document.documentElement;
    let currentTokens = null;

    const SOURCE = (window.CONFIG && window.CONFIG.palette) || {};
    const CONFIG_URL = SOURCE.configUrl || 'https://raw.githubusercontent.com/ceapot/dotfiles/main/modules/autoload/config.nix';
    const SCHEMES_BASE_URL = SOURCE.schemesBaseUrl || 'https://raw.githubusercontent.com/tinted-theming/schemes/master/base16/';
    const LEGACY_SCHEMES_BASE_URL = 'https://raw.githubusercontent.com/tinted-theming/base16-schemes/main/';

    const hexToRgb = (hex) => {
        const value = parseInt(hex.slice(1), 16);
        return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    };

    const rgbToHex = (r, g, b) => {
        const channel = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
        return '#' + channel(r) + channel(g) + channel(b);
    };

    const mix = (a, b, amount) => {
        const ca = hexToRgb(a);
        const cb = hexToRgb(b);
        return rgbToHex(
            ca[0] + (cb[0] - ca[0]) * amount,
            ca[1] + (cb[1] - ca[1]) * amount,
            ca[2] + (cb[2] - ca[2]) * amount
        );
    };

    const shade = (hex, factor) => {
        const c = hexToRgb(hex);
        return rgbToHex(c[0] * factor, c[1] * factor, c[2] * factor);
    };

    const channels = (hex) => hexToRgb(hex).join(', ');
    const unit = (hex) => hexToRgb(hex).map((v) => Number((v / 255).toFixed(3)));

    const parseBase16 = (text) => {
        const palette = {};
        const re = /^\s*(base0[0-9a-f])\s*:\s*["']?#?([0-9a-f]{6})["']?/gim;
        let match;
        while ((match = re.exec(text)) !== null) {
            palette['base' + match[1].slice(4).toUpperCase()] = '#' + match[2].toLowerCase();
        }
        return PALETTE_KEYS.every((key) => palette[key]) ? palette : null;
    };

    const parseSchemeName = (text) => {
        const match = text.match(/scheme\s*=\s*"([^"]+)"/);
        if (!match) return null;
        const value = match[1];
        const themed = value.match(/(?:^|\/)themes\/([^/"$]+)\.ya?ml$/);
        if (themed) return themed[1];
        const filename = value.split('/').pop();
        if (filename && !filename.includes('$')) return filename.replace(/\.ya?ml$/, '');
        return null;
    };

    const buildFavicon = (color) => {
        let arms = '';
        for (let i = 0; i < 6; i++) {
            const rotate = i ? ` transform="rotate(${i * 60} 50 50)"` : '';
            arms += `<path d="${NIXOS_ARM_PATH}"${rotate}/>`;
        }
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="${color}">${arms}</g></svg>`;
        return 'data:image/svg+xml,' + encodeURIComponent(svg);
    };

    const buildTokens = (name, palette) => {
        const accent = palette.base00;
        const accentMid = palette.base01;
        const accentLight = palette.base02;
        const lightAccent = palette.base0A;
        const highlight = palette.base07;
        const panelBg = mix(palette.base00, palette.base01, 0.45);
        const surface = palette.base00;

        return {
            name,
            palette,
            themeColor: surface,
            logoShadow: unit(lightAccent),
            logoHighlight: unit(mix(highlight, '#ffffff', 0.45)),
            favicon: buildFavicon(lightAccent),
            css: {
                '--accent': accent,
                '--accent-mid': accentMid,
                '--accent-light': accentLight,
                '--el': channels(lightAccent),
                '--ink': channels(shade(palette.base00, 0.5)),
                '--theme-color': surface,
                '--sp-background': shade(palette.base00, 0.72),
                '--sp-panel-bg': panelBg,
                '--sp-dark-accent': panelBg,
                '--sp-surface': surface,
                '--sp-accent': accentLight,
                '--sp-light-accent': lightAccent,
                '--sp-highlight': highlight,
                '--sp-text': highlight,
                '--sp-muted': palette.base06,
                '--danger': palette.base08
            }
        };
    };

    const readCache = () => {
        try {
            const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (!cached || !cached.palette) return null;
            const palette = {};
            for (const key of PALETTE_KEYS) {
                const value = String(cached.palette[key] || '').toLowerCase();
                if (!/^#[0-9a-f]{6}$/.test(value)) return null;
                palette[key] = value;
            }
            return buildTokens(cached.name || 'base16', palette);
        } catch (e) {
            return null;
        }
    };

    const writeCache = (name, palette) => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, palette }));
        } catch (e) { }
    };

    const applyTokens = (tokens) => {
        currentTokens = tokens;
        Object.entries(tokens.css).forEach(([key, value]) => {
            root.style.setProperty(key, value);
        });
        root.dataset.palette = tokens.name;
        root.dataset.theme = tokens.name;

        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', tokens.themeColor);

        const icon = document.querySelector('link[rel~="icon"]');
        if (icon) icon.setAttribute('href', tokens.favicon);
    };

    const init = () => {
        const cached = readCache();
        const tokens = cached || buildTokens('caroline', FALLBACK_PALETTE);
        applyTokens(tokens);
        return tokens;
    };

    const fetchText = async (url) => {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
    };

    const refresh = async () => {
        try {
            const schemeName = parseSchemeName(await fetchText(CONFIG_URL));
            if (!schemeName) return null;

            let schemeText = null;
            for (const base of [SCHEMES_BASE_URL, LEGACY_SCHEMES_BASE_URL]) {
                try {
                    schemeText = await fetchText(base + encodeURIComponent(schemeName) + '.yaml');
                    break;
                } catch (e) { }
            }
            if (!schemeText) return null;

            const palette = parseBase16(schemeText);
            if (!palette) return null;

            const tokens = buildTokens(schemeName, palette);
            writeCache(schemeName, palette);
            applyTokens(tokens);
            return tokens;
        } catch (e) {
            return null;
        }
    };

    window.HeliumPalette = {
        init,
        refresh,
        applyTokens,
        getCurrentTokens: () => currentTokens || init()
    };
})();
