# Engliven

**Live in English.**

Engliven is an open-source, first-person English-language life simulator for the web. You use English to do ordinary things, such as exploring a room, using a computer, reading files, and writing notes. The game runs locally, without accounts, ads, or telemetry.

## Phase 2 — A New Beginning

Enter the study and use the computer. The desktop offers to set up Mail the first time you use it. You can choose **Later** and open Mail from the desktop whenever you like.

Create a fictional account to receive Alex's welcome email. Mail supports Inbox, Sent, Drafts, and Trash, with composing, replies, forwarding, draft editing, deletion, restoration, and read status. You can write to Alex at `alex@engliven.example` or send a message to your own in-game address. The current chapter delivers the welcome email once. Alex can receive your reply, and the game records it without requiring specific wording.

Files, Notes, and Settings remain available. The study is a first-person concept scene with pointer-controlled looking. The town, NPC visits, and the other launcher applications are planned for later phases.

### Virtual account and save data

Mail is entirely inside the game. Use a fictional display name and password. One virtual Mail account belongs to each save. Its local password verifier uses Web Crypto with a random salt and PBKDF2-SHA-256. The saved session and verifier are included in JSON exports, so keep those files private. The virtual account does not secure the game save against someone with access to the device or export.

Phase 2 reads Phase 1 IndexedDB records and JSON exports. Existing scenes, settings, files, and notes are preserved. The game writes version 2 snapshots that include the virtual account, session, mailbox, onboarding, and story events. Phase 1 cannot load version 2 exports.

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
