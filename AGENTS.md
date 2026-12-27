# Agent Instructions

Static browser start page (plain HTML/CSS/JS) deployed to GitHub Pages from `site/`. Pushing to `main` is a production change.

## Layout

- `site/` — deployed root (`index.html`, `config.js`, `manifest.json`, `CNAME`).
- `site/css/` — styles.
- `site/js/` — startup rendering and app logic.
- `site/assets/` — fonts, NixOS icons, and vendored libraries.
- `.github/workflows/ci-main.yaml` — uploads `site/` as the Pages artifact.

## Rules

- No build step or package manager. Keep it plain static files with relative asset paths.
- Defaults live in `site/config.js`: `caroline` theme, icons off, `12h-noam` time.
- Settings persist in localStorage under `helium_settings_v3` in `site/js/critical.js` and `site/js/app.js`. Bump that key when changing layout defaults so returning browsers pick them up.
- NixOS snowflake icons live in `site/assets/icons/` and should match the in-page logo.

## Verification

```sh
for f in site/config.js site/js/critical.js site/js/app.js; do
  nix shell nixpkgs#nodejs --command node --check "$f"
done
```

Local paths in `site/index.html`, `site/css/style.css`, and `site/manifest.json` must resolve under `site/`.

## Done

JS syntax checks pass, local asset paths resolve, and the Pages workflow uploads `site/`.
