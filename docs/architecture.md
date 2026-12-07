# Architecture

```text
src/
  main.ts           Game composition, state updates, and scene transitions
  core/
    state.ts        State schema, defaults, and save validation
    save.ts         IndexedDB and JSON import/export
    scene.ts        Renderer registration and scene lifecycle
    events.ts       Web Audio cues
    story.ts        Typed story events and chapter triggers
  world/
    home.ts         House state and shared object action types
    rooms.ts        Room artwork, passage graph and hotspot definitions
    room.ts         First-person view, input, object state and visual overlays
  desktop/
    desktop.ts      Wallpaper, launcher, taskbar, tray, and application launching
    windows.ts      Window lifecycle, geometry, stacking, and taskbar integration
    apps.ts         Application registry and Files, Notes, Settings views
  mail/             Virtual identity, mailbox data, and Mail application
  assets/           Local scene and wallpaper artwork
  pwa.ts            Service worker registration and update prompt
  style.css         Game and desktop styling
public/             Manifest and install icons
scripts/            Build-specific precache generation and service worker source
tests/              Chromium acceptance tests
```

## Scene lifecycle

The game core owns navigation and the shared game state. The room renderer reports computer interaction through a callback. The desktop reports a return to the room through a separate callback. Both are mounted by the scene manager, which invokes the previous renderer's cleanup when a scene changes. Future first-person renderers can attach their input and rendering loops there and dispose of them on exit.

Applications receive a state and persistence context through the application registry. The window manager owns window controls and receives a renderer for the window body. Windows are transient and recreate from application state when reopened.

## House views and interaction

The house renderer owns the indoor camera and the room-to-room transition. The hallway connects the study, bedroom, bathroom, kitchen, and entrance. The living room opens off the kitchen. Passage hotspots display a door or return arrow within the view; the front door has an open state and no destination yet.

Room definitions pair bundled WebP backgrounds with hotspot rectangles in percentages of a 16:9 frame. The pointer and arrow keys shift the same frame for the art, hotspots, and overlays. Inspection presents one contextual caption. A shared action handler updates open or powered state and its visual layer. The wardrobe, drawer, curtains, refrigerator, cabinet, and front door use registered, alpha-edged WebP patches from `src/assets/states/`. Each patch has its own room-relative bounds and visibility state. Closing an object reveals the original background. Separate CSS effects handle light, screen, and water. Art, effects, and hit targets share the same transformed frame so they stay aligned during parallax and resizing. Initial state can be defined per object because some appliances are already pictured on. Room and object IDs stay stable in saves. Navigating preserves each room's viewing direction. The computer callback still switches through the game-level scene manager, so exiting it uses the same study view.

## Save format

Version 3 adds the current room, per-room viewing angles, visited rooms, and room-scoped object states. IndexedDB and JSON share a parser. Version 1 gains fresh house, mailbox, and chapter state. Version 2 gains fresh house state and migrates `@engliven.example` addresses in message headers, drafts, quoted text, and subjects. Contacts and the player's address are derived from the new suffix. Account usernames, salts, password verifiers, message IDs, reply links, folder state, and story events are preserved. Signing in accepts the previous full virtual address as a compatibility alias. Phase 3 validates new house state before admitting a version 3 save. The IndexedDB database version and store stay the same.

The game core serializes complete snapshots into single IndexedDB transactions. A transaction compares the stored snapshot with the last one that this tab read or committed. If another tab saved first, this tab retains its local state in memory and offers an export before any reload. The database name, key and save format are unchanged. A Mail action saves its account, message, and story changes together. Loading an invalid record disables autosave for that session to protect the stored record. Importing a valid file can replace it. Each deployment directory and origin has its own save slot.

## Virtual Mail

The app uses the desktop registry and window manager. It works offline with one account per save and routes only to Alex or the current player's virtual address. Sending to yourself creates a separate unread Inbox copy. Trash retains each message's previous folder for restoration. Drafts preserve reply context and can be edited until sent.

The password verifier is derived with PBKDF2-SHA-256 and a per-account random salt. The save includes the verifier and whether the player is signed in. Export files can contain message text and a restorable session. The app uses no external authentication or mail services.

## Story and audio

The core emits events when the game starts and the player enters or exits the computer. Mail reports account creation, sign-in, delivery, first read, sending, and replies through the same story engine. The engine handles *A New Beginning* and delivers Alex's welcome message on account creation. Account creation, game start, and events keyed to the same message are idempotent. Revisiting the computer or signing in again reflects a new player action. Later chapters can register more event-driven triggers here.

The desktop displays local notices and an unread Mail badge. The audio interface plays synthesized interaction cues.

## Offline and updates

### Confirmed failure modes

In a same-origin Chromium reproduction of Phase 3.1, accepting an update in one tab deleted the cache needed by a second tab. A request for the old script changed from HTTP 200 to 404 after the activation. Reloading offline after removing that site's resource cache produced `net::ERR_FAILED`. These are local reproductions. The development environment's network proxy rejected the HTTPS tunnel to the production domain, so the original incident and production CDN response headers remain unverified.

### Installation and activation

The worker build records a SHA-256 digest for every game file and produces a release-specific Cache Storage name. Installation fetches directly from the network, bypassing the browser HTTP cache, and verifies both the response bytes and expected content type before publishing a complete cache. An incomplete candidate is discarded. The current release continues to serve the game while the next worker waits. The UI checks again when the connection returns or the game comes back into view.

**Update and reload** requests activation and reloads that tab once it has the new controller and its local save queue settles. A failed or conflicting write leaves the tab open. **Later** keeps the current tab running and leaves an **Update available** button. Other open tabs can choose when to reload. A newly activated worker links open pages to their existing cache and pins each new navigation to the cache that served its HTML. Immutable Vite assets can be served by exact path from retained caches. Scope-specific cleanup keeps the active release, one prior release, and releases still used by open pages. Stale client records are removed on activation. IndexedDB is independent of this lifecycle.

### Requests and recovery

An app navigation uses a single complete release. The worker checks for missing files and can restore them online if the deployed bytes match its build. If repair is unavailable, it can boot from a complete retained release. With neither usable cache nor matching network resources, it returns an English recovery page with HTTP 503 and a Retry link. Static asset failures return errors without substituting the HTML shell.

`recover.html` is network-only. The repair button checks network connectivity, unregisters the worker for this installation path, and deletes only that scope's Engliven resource caches. Loading the game registers the deployment again. If the Phase 3.1 worker intercepts the repair URL, hard reload that URL first. Chromium's network-bypassing reload was exercised against a worker that intercepted every navigation. The repair page requires a connection. A first-ever offline visit still depends on normal browser behavior because no game worker is installed yet.

### Cloudflare Pages and testing

Cloudflare Pages serves `dist/` from `main`. The built `_headers` asks browsers to revalidate HTML, the worker, the manifest, and the recovery UI, and allows immutable caching for Vite's content-hashed assets. The precache verifies the canonical directory URL for the shell, including a trailing slash, so an extensionless HTML redirect is unnecessary. HTTP cache limits are distinct from the worker's scoped resource caches. An overriding Cloudflare cache rule or HTML/JS rewrite should be checked if the origin serves bytes that differ from the release manifest.

`tests/pwa-deployment.spec.ts` builds multiple releases and serves them at the same origin. The browser context, worker registrations, resource caches, and saves stay in place when the test server deploys a new build. The existing Phase 1–3 suites exercise standalone installation, offline game features, and legacy save migration.
