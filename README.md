# rk9-site

Public marketing site for **RK9 AI OY** — [rk9.fi](https://rk9.fi).

A single-page site: the "Elävä graafi" homepage — a 14 000-particle WebGL
organism that morphs through ten scroll-driven scenes (sphere → four
vendors → one disc → ring cycle → the four products → "4" → a dotted line) —
plus the 30 s explainer (`/selitys`) and a static privacy page. Bilingual (FI default / EN
toggle). Raw WebGL, no frameworks, no build step: fonts and scripts are
inlined, so the whole site is three HTML files and one image.

## Stack

- **Static files** in `site/` — committed ready-to-serve.
  - `site/index.html` — the homepage (self-contained, ~175 kB).
  - `site/tietosuoja.html` — privacy policy (served at `/tietosuoja`).
  - `site/raami/index.html` — the Raami product page (`/raami`, fi + en), with the
    app's Google Play texts and screenshots; `privacy.html` / `tietosuoja.html`
    beside it are linked from Play, so their URLs must not change.
  - `site/selitys.html` — the 30 s explainer (Canvas 2D, served at `/selitys`).
    The homepage "Katso 30 s" dialog loads the same file in an iframe
    (`/selitys.html?embed=1&lang=fi|en`) only when opened — one source.
  - `site/uusivuosi.html` + `site/uusivuosi/` — New Year greeting (`/uusivuosi`): three.js
    fireworks over a frozen lake and a tin-casting toy. The bundle is built from
    `src/uusivuosi/` (`npm ci && npm run build`); bump `?v=` in the HTML after a rebuild.
    `video.mjs` renders the LinkedIn video frame by frame.
    `kuusi-paisto.js` grows the snowy spruces from scanned twigs and bakes them to
    `kuusi*.webp`. Materials are CC0: Poly Haven `fir_tree_01` (twigs), ambientCG
    `Ice003` and `Snow006`. Font: Familjen Grotesk (OFL).
  - `site/og.jpg` — social share image (1200×630).
  - `site/fonts/` — Geist and Geist Mono as woff2 files, decoded from the homepage's
    inlined fonts. Subpages (`/sivustot`) load them so they match the homepage.
  - `site/<32 hex>.txt` — IndexNow key (Bing and other IndexNow engines).
    After a deploy that adds or changes a page, POST the URLs to
    `https://api.indexnow.org/indexnow` with `key` and `keyLocation`.
- **nginx:alpine** container serves them (`Dockerfile` + `deploy/nginx/container.conf`).
- No backend, no database, no node_modules.

## Develop

```bash
cd site && python3 -m http.server 8080   # http://localhost:8080
```

The homepage is generated from a template that inlines the brand fonts
(Instrument Serif, Geist, Geist Mono — Google Fonts latin subsets as base64
`@font-face` data URIs). Edit `site/index.html` directly for small changes;
regenerate from the template for structural ones.

## Accessibility

All content is real HTML (the canvas is `aria-hidden`); `prefers-reduced-motion`
freezes the particle animation; sound is opt-in behind a button; the page works
as a plain text page without JavaScript or WebGL.

## Deploy

`gh workflow run deploy.yml` (manual `workflow_dispatch`, self-hosted runner).
Builds the image on the deploy host, pushes to GHCR, `docker compose up -d`,
health + smoke checks (`/`, `/tietosuoja`, `/selitys`, `/og.jpg`, `/classic` → 301).

Rollback: the deploy host keeps `previous-tag`; the pre-2026-08 React SPA
lives in git history and as image `ghcr.io/rk9-ai/rk9-site:sha-cb6913e`.
