# Agent Instructions

Static browser start page (plain HTML/CSS/JS) deployed to GitHub Pages from `site/`. Pushing to `main` is a production change.

## Layout

- `site/` — deployed root (`index.html`, `config.js`, `CNAME`).
- `site/css/` — styles.
- `site/js/` — app logic and the dotfiles palette loader.
- `site/assets/` — fonts and the NixOS favicon.
- `.github/workflows/ci-main.yaml` — uploads `site/` as the Pages artifact.

## Rules

- No build step or package manager. Keep it plain static files with relative asset paths.
- Links and palette URLs live in `site/config.js`.
- The layout and visual defaults are hardcoded in `site/css/style.css` and `site/js/app.js`; there is no settings UI or persisted layout state.
- Colors come from the base16 scheme configured in the public dotfiles repo. `site/js/palette.js` fetches `palette.configUrl`, resolves the scheme name from `palette.schemesBaseUrl`, derives all CSS tokens, in-page logo colors, and the favicon, and caches the last good palette under `helium_palette_v1`. Do not hardcode palette values in CSS or JS; the fallback is only for unreachable/offline cases.
- The NixOS snowflake favicon lives in `site/assets/icons/favicon.svg` and should match the in-page logo.

## Verification

```sh
for f in site/config.js site/js/palette.js site/js/app.js; do
  nix shell nixpkgs#nodejs --command node --check "$f"
done
```

Local paths in `site/index.html` and `site/css/style.css` must resolve under `site/`.

## Done

JS syntax checks pass, local asset paths resolve, and the Pages workflow uploads `site/`.
