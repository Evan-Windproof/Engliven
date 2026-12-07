import './style.css'
import { DesktopAudio } from './core/events'
import { StoryEngine } from './core/story'
import { SaveConflictError, SaveSystem } from './core/save'
import { SceneManager } from './core/scene'
import { initialState, type GameState, type SceneId } from './core/state'
import { renderDesktop } from './desktop/desktop'
import { renderRoom } from './world/room'
import { registerPwa } from './pwa'
import { button, element } from './ui'

async function start() {
  const host = document.querySelector<HTMLElement>('#game')!
  const status = document.querySelector<HTMLElement>('#status')!
  const saves = new SaveSystem()
  const audio = new DesktopAudio()
  let state: GameState
  let story: StoryEngine
  let timer = 0
  let canAutosave = true
  let saveTimer = 0
  let saveFailed = false
  let importing = false

  function notify(message: string) {
    clearTimeout(timer)
    status.textContent = message
    timer = window.setTimeout(() => { status.textContent = '' }, 6500)
  }

  let writes = Promise.resolve()
  function persist(snapshot: GameState) {
    const copy = structuredClone(snapshot)
    const next = writes.then(() => saves.write(copy))
    writes = next.then(
      () => { saveFailed = false },
      () => { saveFailed = true },
    )
    return next
  }

  function scheduleSave() {
    clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => void save(), 240)
  }

  async function save() {
    clearTimeout(saveTimer)
    saveTimer = 0
    if (!canAutosave) {
      saveFailed = true
      notify('Local autosave is unavailable. You can export this session from Settings.')
      return false
    }
    try {
      await persist(state)
      return true
    } catch (error) {
      notify(error instanceof SaveConflictError
        ? 'Another Engliven tab saved newer progress. Export this session or reload to use that save.'
        : 'Could not save this game locally.')
      return false
    }
  }

  async function importSave(file: File) {
    importing = true
    host.inert = true
    try {
      const imported = await saves.readFile(file)
      clearTimeout(saveTimer)
      saveTimer = 0
      await persist(imported)
      canAutosave = true
      state = imported
      story = new StoryEngine(state.story, state.mail)
      scenes.show(state.scene)
      notify('Game save imported.')
    } catch (error) {
      notify(error instanceof SaveConflictError
        ? 'Another Engliven tab changed the save. Reload before importing.'
        : error instanceof Error ? error.message : 'Could not import the game save.')
    } finally {
      importing = false
      host.inert = false
    }
  }

  async function prepareReload() {
    if (importing) return false
    host.inert = true
    if (saveTimer) await save()
    // Include any writes queued while an earlier transaction was finishing.
    let pending: Promise<void>
    do {
      pending = writes
      await pending
    } while (pending !== writes)
    if (saveFailed) {
      host.inert = false
      return false
    }
    return true
  }

  function enter(scene: SceneId) {
    if (state.settings.sound) audio.play('computer')
    const previous = state.scene
    if (scene === 'desktop') story.handle('computer-opened')
    else if (previous === 'desktop') story.handle('computer-exited')
    state.scene = scene
    scenes.show(scene)
    void save()

    host.querySelector('button')?.focus({ preventScroll: true })
  }

  const scenes = new SceneManager(host, {
    room: target => renderRoom(target, { home: state.home, save, scheduleSave, useComputer: () => enter('desktop') }),
    desktop: target => renderDesktop(target, {
      state, story, save, notify, exportSave: () => saves.export(state), importSave,
    }, () => enter('room'), () => {
      if (state.settings.sound) audio.play('window')
    }),
  })
  try {
    state = await saves.load()
  } catch {
    canAutosave = false
    state = initialState()
    notify('Could not load the local save.')
  }
  story = new StoryEngine(state.story, state.mail)
  const boot = element('section', 'boot')
  const plate = element('div', 'boot-content')
  plate.append(element('h1', '', 'Engliven'), element('p', '', 'Live in English.'),
    button(state.scene === 'desktop' ? 'Continue' : 'Enter room', () => {
      story.handle('game-started')
      enter(state.scene)
    }, 'boot-button'))
  boot.append(plate)
  host.append(boot)
  registerPwa(prepareReload)
}

void start()
