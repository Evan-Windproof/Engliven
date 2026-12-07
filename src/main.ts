import './style.css'
import { DesktopAudio } from './core/events'
import { StoryEngine } from './core/story'
import { SaveSystem } from './core/save'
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

  function notify(message: string) {
    clearTimeout(timer)
    status.textContent = message
    timer = window.setTimeout(() => { status.textContent = '' }, 6500)
  }

  let writes = Promise.resolve()
  function persist(snapshot: GameState) {
    const copy = structuredClone(snapshot)
    const next = writes.then(() => saves.write(copy))
    writes = next.catch(() => {})
    return next
  }

  async function save() {
    if (!canAutosave) {
      notify('Local autosave is unavailable. You can export this session from Settings.')
      return false
    }
    try {
      await persist(state)
      return true
    } catch {
      notify('Could not save this game locally.')
      return false
    }
  }

  async function importSave(file: File) {
    host.inert = true
    try {
      const imported = await saves.readFile(file)
      await persist(imported)
      canAutosave = true
      state = imported
      story = new StoryEngine(state.story, state.mail)
      scenes.show(state.scene)
      notify('Game save imported.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not import the game save.')
    } finally {
      host.inert = false
    }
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
    room: target => renderRoom(target, { home: state.home, save, useComputer: () => enter('desktop') }),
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
}

void start()
registerPwa()
