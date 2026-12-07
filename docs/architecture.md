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
  world/room.ts     First-person concept scene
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

## Save format

Version 2 extends the game record with local Mail state and a chapter event history. Both IndexedDB loads and JSON imports use the same parser. The parser validates the original scene, settings, files, and notes before migrating version 1 with an empty mailbox and fresh chapter state. Version 2 data is validated before it replaces the existing record. The IndexedDB database version and store are unchanged.

The game core serializes complete snapshots into single IndexedDB transactions. A Mail action saves its account, message, and story changes together. Loading an invalid record disables autosave for that session to protect the stored record. Importing a valid file can replace it. Each deployment directory and origin has its own save slot.

## Virtual Mail

The app uses the desktop registry and window manager. It works offline with one account per save and routes only to Alex or the current player's virtual address. Sending to yourself creates a separate unread Inbox copy. Trash retains each message's previous folder for restoration. Drafts preserve reply context and can be edited until sent.

The password verifier is derived with PBKDF2-SHA-256 and a per-account random salt. The save includes the verifier and whether the player is signed in. Export files can contain message text and a restorable session. The app uses no external authentication or mail services.

## Story and audio

The core emits events when the game starts and the player enters or exits the computer. Mail reports account creation, sign-in, delivery, first read, sending, and replies through the same story engine. The engine handles *A New Beginning* and delivers Alex's welcome message on account creation. Account creation, game start, and events keyed to the same message are idempotent. Revisiting the computer or signing in again reflects a new player action. Later chapters can register more event-driven triggers here.

The desktop displays local notices and an unread Mail badge. The audio interface plays synthesized interaction cues.

## Offline and updates

The production build hashes the static output and generates a service worker with a versioned precache. The worker caches the same deployment paths used by the live site and serves the cached shell for navigations within its scope. Updated workers prefetch their own assets before offering a reload. Activation removes older caches for that deployment scope. IndexedDB game saves remain independent of the resource cache.
