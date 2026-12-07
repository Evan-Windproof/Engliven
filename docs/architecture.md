# Architecture

```text
src/
  main.ts           Game composition, state updates, and scene transitions
  core/
    state.ts        State schema, defaults, and save validation
    save.ts         IndexedDB and JSON import/export
    scene.ts        Renderer registration and scene lifecycle
    events.ts       Story event interface and Web Audio cues
  world/room.ts     First-person concept scene
  desktop/
    desktop.ts      Wallpaper, launcher, taskbar, tray, and application launching
    windows.ts      Window lifecycle, geometry, stacking, and taskbar integration
    apps.ts         Application registry and Files, Notes, Settings views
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

The version 1 record includes the current scene, desktop preferences, virtual file contents, and notes. A single IndexedDB transaction stores each complete snapshot. The game core serializes writes so successive changes and imports are committed in order. Imports validate the version and shape before replacing the stored record. A different deployment directory or origin has its own save slot. Export and import let players move between those environments.

Extend the state with a new version and add migration in the save parser when introducing incompatible changes. Mail, world inventory, NPC relationships, in-game time, and story progression can be added as separate state fields.

## Story and audio

The game core exposes scene transitions to an optional story engine. Phase 2 can add typed events for virtual account creation, message delivery, and opening a story message. The audio interface plays local synthesized interaction cues and can later accommodate locally bundled sound or pronunciation assets.

## Offline and updates

The production build hashes the static output and generates a service worker with a versioned precache. The worker caches the same deployment paths used by the live site and serves the cached shell for navigations within its scope. Updated workers prefetch their own assets before offering a reload. Activation removes older caches for that deployment scope. IndexedDB game saves remain independent of the resource cache.
