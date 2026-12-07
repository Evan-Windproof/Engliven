import { address, alex, folders, initialMail, legacyDomain, migrateMailAddresses, usernamePattern, type MailState, type Account } from '../mail/model'
import { events, initialStory, type StoryState } from './story'
import { initialHome, isRoom, type HomeState } from '../world/home'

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
  version: 3
  scene: SceneId
  settings: { wallpaper: Wallpaper; appearance: Appearance; sound: boolean }
  files: Record<string, VirtualFile[]>
  notes: Note[]
  mail: MailState
  story: StoryState
  home: HomeState
}

export function initialState(): GameState {
  return {
    version: 3,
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
    mail: initialMail(),
    story: initialStory(),
    home: initialHome(),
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
  if (!record(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3)) throw new Error('Unsupported save version.')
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
    version: 3, scene,
    settings: { wallpaper: settings.wallpaper, appearance: settings.appearance, sound: settings.sound },
    files: files as GameState["files"],
    notes,
    mail: value.version === 1 ? initialMail() : parseMail(value.mail, value.version === 2),
    story: value.version === 1 ? initialStory() : parseStory(value.story),
    home: value.version === 3 ? parseHome(value.home) : initialHome(),
  }
}


function validDate(value: unknown) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function parseMail(value: unknown, migrate: boolean): MailState {
  const invalid = () => new Error('This save contains invalid Mail data.')
  if (!record(value) || typeof value.onboardingSeen !== 'boolean' ||
      typeof value.signedIn !== 'boolean' || !Array.isArray(value.messages)) throw invalid()

  const rawAccount = value.account
  let account: Account | null = null
  if (rawAccount === null) {
    if (value.signedIn || value.messages.length) throw invalid()
  } else {
    if (!record(rawAccount)) throw invalid()
    const { username, displayName, salt, verifier } = rawAccount
    if (typeof username !== 'string' || !usernamePattern.test(username) || username === 'alex' ||
        typeof displayName !== 'string' || !displayName.trim() || displayName.length > 60 ||
        typeof salt !== 'string' || !/^[0-9a-f]{32}$/.test(salt) ||
        typeof verifier !== 'string' || !/^[0-9a-f]{64}$/.test(verifier)) throw invalid()
    account = { displayName, username, salt, verifier }
  }

  const ownAddress = account ? address(account.username) : null
  const allowedFrom = [alex, ownAddress]
  if (migrate && account) allowedFrom.push('alex@' + legacyDomain, account.username + '@' + legacyDomain)
  const update = (text: string) => migrate ? migrateMailAddresses(text) : text
  const ids = new Set<string>()
  for (const message of value.messages) {
    if (!record(message) || typeof message.id !== 'string' || !message.id || ids.has(message.id) ||
        typeof message.from !== 'string' || !allowedFrom.includes(message.from) ||
        typeof message.to !== 'string' || typeof message.subject !== 'string' || typeof message.body !== 'string' ||
        !validDate(message.date) || typeof message.read !== 'boolean' ||
        !folders.some(folder => folder === message.folder) ||
        (message.folder === 'Trash'
          ? !folders.some(folder => folder !== 'Trash' && folder === message.originalFolder)
          : message.originalFolder !== undefined) ||
        (message.replyTo !== undefined && typeof message.replyTo !== 'string')) throw invalid()
    ids.add(message.id)
  }
  return {
    account,
    signedIn: value.signedIn, onboardingSeen: value.onboardingSeen,
    messages: value.messages.map(message => ({
      id: message.id, from: update(message.from), to: update(message.to), subject: update(message.subject),
      body: update(message.body), date: message.date, read: message.read, folder: message.folder,
      ...(message.originalFolder ? { originalFolder: message.originalFolder } : {}),
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    })),
  }
}

function parseStory(value: unknown): StoryState {
  if (!record(value) || value.chapter !== 'a-new-beginning' || !Array.isArray(value.events) ||
      !value.events.every(event => record(event) && events.some(type => type === event.type) &&
        validDate(event.date) && (event.messageId === undefined || typeof event.messageId === 'string'))) {
    throw new Error('This save contains invalid story data.')
  }
  return {
    chapter: value.chapter,
    events: value.events.map(({ type, date, messageId }) => ({ type, date, ...(messageId ? { messageId } : {}) })),
  }
}


function parseHome(value: unknown): HomeState {
  const invalid = () => new Error('This save contains invalid home data.')
  if (!record(value) || !isRoom(value.room) || !Array.isArray(value.visited) ||
      !value.visited.every(isRoom) || !record(value.view) || !record(value.objects)) throw invalid()
  const view: HomeState['view'] = {}
  const validLook = (coordinate: unknown): coordinate is number =>
    typeof coordinate === 'number' && Number.isFinite(coordinate) && Math.abs(coordinate) <= 1
  for (const [room, point] of Object.entries(value.view)) {
    if (!isRoom(room) || !record(point) || !validLook(point.x) || !validLook(point.y)) throw invalid()
    view[room] = { x: point.x, y: point.y }
  }
  const entries = Object.entries(value.objects)
  if (entries.some(([key, active]) => !/^[a-z]+:[a-z][a-z-]*$/.test(key) || typeof active !== 'boolean')) throw invalid()
  return {
    room: value.room, view, visited: [...new Set([...value.visited, value.room])],
    objects: Object.fromEntries(entries) as HomeState['objects'],
  }
}
