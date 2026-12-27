# Agent Instructions

Static browser start page (plain HTML/CSS/JS) deployed to GitHub Pages from `site/`. Pushing to `main` is a production change.

## Layout

- `site/` — deployed root (`index.html`, `config.js`, `manifest.json`, `CNAME`).
- `site/css/` — styles.
- `site/js/` — startup rendering, app logic, and the dotfiles palette loader.
- `site/assets/` — fonts, NixOS icons, and vendored libraries.
- `.github/workflows/ci-main.yaml` — uploads `site/` as the Pages artifact.

## Rules

- No build step or package manager. Keep it plain static files with relative asset paths.
- Layout defaults live in `site/config.js`: icons off, `12h-noam` time.
- Colors come from the base16 scheme configured in the public dotfiles repo. `site/js/palette.js` fetches `palette.configUrl`, resolves the scheme name from `palette.schemesBaseUrl`, derives all CSS tokens, in-page logo colors, and the favicon, and caches the last good palette under `helium_palette_v1`. Do not hardcode palette values in CSS or JS; the fallback is only for unreachable/first-load offline cases.
- Settings persist in localStorage under `helium_settings_v3` in `site/js/critical.js` and `site/js/app.js`. Bump that key when changing layout defaults so returning browsers pick them up.
- NixOS snowflake icons live in `site/assets/icons/` and should match the in-page logo.

## Verification

```sh
for f in site/config.js site/js/palette.js site/js/critical.js site/js/app.js; do
  nix shell nixpkgs#nodejs --command node --check "$f"
done
```

Local paths in `site/index.html`, `site/css/style.css`, and `site/manifest.json` must resolve under `site/`.

## Done

JS syntax checks pass, local asset paths resolve, and the Pages workflow uploads `site/`.
