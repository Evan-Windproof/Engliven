# Engliven

**Live in English.**

Engliven is an open-source, first-person English-language life simulator for the web. You use English to do ordinary things, such as exploring a room, using a computer, reading files, and writing notes. The game runs locally, without accounts, ads, or telemetry.

## Phase 3 — Your Home

Explore the study, bedroom, living room, kitchen, bathroom, and entrance from first-person viewpoints. Follow the doors or return arrows through the hallway. Move the pointer or use the arrow keys to look around, then select a household object to inspect or operate it. The house remembers which rooms you have visited, where you were looking, and whether objects were open or devices were on.

Use the study computer to open the desktop, Mail, Files, Notes, or Settings. A first-use prompt offers to set up a fictional account. Alex's welcome email arrives once. You can reply to `alex@mail.com` or send a message to your own in-game address. Mail includes Inbox, Sent, Drafts, and Trash with local compose, reply, forward, drafts, deletion, restoration, and read status.

### Virtual Mail and saves

Engliven uses `@mail.com` as an in-game address suffix. Engliven is independent of the real mail.com service and never connects to its servers. Use a fictional display name and password. One Mail account belongs to each save. Password verification uses Web Crypto with a random salt and PBKDF2-SHA-256. JSON exports contain the local verifier, restorable session, and message text.

Phase 3 writes version 3 saves and reads version 1 and 2 IndexedDB records and JSON exports. The game adds fresh house state to older saves and migrates old `@engliven.example` mailbox addresses and references. Existing credentials, messages, notes, files, settings, and story history carry forward.

### Current scope

Rooms use fixed, illustrated viewpoints with limited parallax and layered visual state changes. The front door can be opened from inside. Outdoor exploration, immersive locomotion, cooking, inventory, and additional chapters are planned for later phases.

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

Browsers that support PWA installation expose it through their browser controls. After the first successful service worker cache load, the game can reopen offline. When a verified build is ready, choose **Update and reload** or **Later**. A tab that stays open can keep using its current build after another tab updates.

If the game cannot load, try **Retry** once your connection is back. To rebuild the offline files, open `recover.html` under the game's installation URL, close other Engliven tabs and app windows, and choose **Repair and reopen**. An older service worker may intercept that first visit. Use the browser's hard reload on the repair URL to load it from the network. Repair keeps the IndexedDB game save.

Notes and settings are saved in IndexedDB. **Settings → Game save** exports the current game as JSON and imports a compatible save. Import replaces the current local save. Keep an export before clearing browser data or moving to a different browser or site address. Fullscreen uses the browser’s current display mode and can be toggled during play.

## Test

```sh
npx playwright install chromium
npm test
```

Set `CHROMIUM_PATH` to use a compatible installed Chromium. The tests build the production bundle and verify both root and `/Engliven/` deployments. To run just the cross-version tests, use `npx playwright test tests/pwa-deployment.spec.ts`. These tests switch between real Vite builds at one URL without resetting the browser context or its storage.

See [Architecture](docs/architecture.md) for module boundaries, save format, and the PWA deployment and recovery design.

## License

GPL-3.0. See [LICENSE](LICENSE). The house scenes and lake wallpaper were generated for Engliven. The game icons were drawn for this project. The interface uses system fonts and ships no externally hosted assets.
