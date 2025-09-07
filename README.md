## embed-scene

Vite + TypeScript template for building CDN-hosted HTML embeds with dynamic scene loading.

### Features

- Dynamic scene discovery via `import.meta.glob` in `src/scenes` (no registry)
- Dev: pick scene with `?scene=name` (or hash `#scene=name`)
- Build: `dist/` outputs `index.html`, `main.js`, `scenes/*.js`, `assets/*`
- Asset URLs: dev uses `./`, prod uses dynamic resolution via `import.meta.url`

### Quickstart

```bash
npm i
npm run setup
npm run dev
```

Open the dev server URL. Switch scenes with `?scene=demo`.

Add more scenes by creating `src/scenes/your-scene.ts` exporting default `(container, assets) => {}`.

### Build

```bash
npm run build
```

Deploy `dist/` at any domain. Asset URLs are automatically resolved based on the deployment location.


