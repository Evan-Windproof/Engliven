export type SceneId = 'room' | 'desktop'
export type Wallpaper = 'lake' | 'forest' | 'slate'
export type Appearance = 'light' | 'dark'

export interface VirtualFile {
  name: string
  content: string
}

export interface Note {
  id: string
  title: string
  body: string
}

export interface GameState {
  version: 1
  scene: SceneId
  settings: { wallpaper: Wallpaper; appearance: Appearance; sound: boolean }
  files: Record<string, VirtualFile[]>
  notes: Note[]
}

export function initialState(): GameState {
  return {
    version: 1,
    scene: 'room',
    settings: { wallpaper: 'lake', appearance: 'light', sound: false },
    files: {
      Documents: [
        { name: 'Welcome.txt', content: 'Welcome home.\n\nThe computer is yours. There is a blank notebook in Notes, and you can change the wallpaper in Settings.\n\nTake your time.' },
        { name: 'Desk checklist.txt', content: 'Water the plants.\nPut the books back on the shelf.\nOpen the window before it gets dark.' },
      ],
      Downloads: [{ name: 'Reading list.txt', content: 'A field guide to local trees\nA collection of short stories\nAn atlas of the coast' }],
    },
    notes: [],
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function validFile(value: unknown): value is VirtualFile {
  return record(value) && typeof value.name === 'string' && typeof value.content === 'string'
}

function validNote(value: unknown): value is Note {
  return record(value) && typeof value.id === 'string' && value.id.length > 0 &&
    typeof value.title === 'string' && typeof value.body === 'string'
}

export function parseSave(value: unknown): GameState {
  if (!record(value) || value.version !== 1) throw new Error('Unsupported save version.')
  const { scene, settings, files, notes } = value
  if ((scene !== 'room' && scene !== 'desktop') ||
      !record(settings) ||
      (settings.wallpaper !== 'lake' && settings.wallpaper !== 'forest' && settings.wallpaper !== 'slate') ||
      (settings.appearance !== 'light' && settings.appearance !== 'dark') ||
      typeof settings.sound !== 'boolean' ||
      !record(files) || !Object.values(files).every(group => Array.isArray(group) && group.every(validFile)) ||
      !Array.isArray(notes) || !notes.every(validNote) ||
      new Set(notes.map(note => note.id)).size !== notes.length) {
    throw new Error('This file is not a valid Engliven save.')
  }
  return {
    version: 1, scene,
    settings: { wallpaper: settings.wallpaper, appearance: settings.appearance, sound: settings.sound },
    files: files as GameState["files"],
    notes,
  }
}
