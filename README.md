# Engliven

**Live in English.**

Engliven is an open-source, first-person English-language life simulator for the web. You use English to do ordinary things, such as exploring a room, using a computer, reading files, and writing notes. The game runs locally, without accounts, ads, or telemetry.

## Phase 1

Enter the study and use the computer to open its virtual desktop. Open several windows, browse the included files, write notes, and personalize the desktop. Use **Return to room** to step away from the computer.

The study is a first-person concept scene with pointer-controlled looking. Files, Notes, and Settings work locally. The other applications appear in the launcher with an **Unavailable** label. The town, NPCs, story content, and virtual mail accounts are planned for later phases.

## Develop and build

Use Node.js 20.19+ or 22.12+. The project uses TypeScript, HTML, CSS, Vite, and browser APIs. Node and npm are used for development only.

```sh
npm ci
npm run dev
```

```sh
npm run build
npm run preview
```

The build writes a self-contained site to `dist/`. Deploy that directory to GitHub Pages, Cloudflare Pages, or another static host. The build uses relative URLs and can be hosted at the domain root or beneath a directory such as `/Engliven/`. Serve directory URLs with a trailing slash and use HTTPS in production. The development server skips service worker registration. Use the production preview on localhost to test offline behavior.

Browsers that support PWA installation expose it through their browser controls. After the first successful service worker cache load, the game can reopen offline. When a new build is ready, Engliven offers to reload into it.

Notes and settings are saved in IndexedDB. **Settings → Game save** exports the current game as JSON and imports a compatible save. Import replaces the current local save. Keep an export before clearing browser data or moving to a different browser or site address. Fullscreen uses the browser’s current display mode and can be toggled during play.

## Test

```sh
npx playwright install chromium
npm test
```

Set `CHROMIUM_PATH` to use a compatible installed Chromium. The tests build the production bundle and serve it under `/Engliven/` before running browser checks.

See [Architecture](docs/architecture.md) for module boundaries, save format, and extension points.

## License

GPL-3.0. See [LICENSE](LICENSE). The room and lake artwork were generated for Engliven. The game icons were drawn for this project. The interface uses system fonts and ships no externally hosted assets.
