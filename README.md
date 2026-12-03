# NVieTech

Software & AI digitalization partner — marketing site built with Vite + React + TypeScript.

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Output goes to `dist/`.

## Deployment status

### Figma Make hosting (`.figma/make/`)

This repo was imported from Figma Make, which ships its own build/deploy scripts under `.figma/make/`:

- `install` — runs `npm ci` (or `npm install`)
- `dev` — runs `npm run dev`
- `deploy` / `deploy-preview` — run `npm run build`, verify `dist/` exists, then publish via `figma make deploy --build-dir dist` (Figma's own hosting CLI)

This pathway is self-contained and ready to use as-is (requires the `figma` CLI to be authenticated).

### GitHub Pages (`nvietech.github.io/nvietech/`)
