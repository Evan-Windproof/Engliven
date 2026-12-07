import { renderMail } from '../mail/app'
import type { StoryEngine } from '../core/story'
import type { GameState } from '../core/state'
import { button, element } from '../ui'

export interface AppContext {
  state: GameState
  story: StoryEngine
  save: () => Promise<boolean>
  applySettings: () => void
  notify: (message: string) => void
  exportSave: () => void
  importSave: (file: File) => Promise<void>
}

export interface Application {
  id: string
  name: string
  icon: string
  render?: (host: HTMLElement, context: AppContext) => void
}

function files(host: HTMLElement, { state }: AppContext) {
  const shell = element('div', 'app-layout')
  const sidebar = element('nav', 'app-sidebar')
  sidebar.setAttribute('aria-label', 'Folders')
  const content = element('div', 'app-content')
  function openFolder(folder: string) {
    for (const entry of sidebar.querySelectorAll('button')) {
      entry.setAttribute('aria-pressed', String(entry.textContent === folder))
    }
    content.replaceChildren(element('h2', '', folder))
    const list = element('div', 'file-list')
    for (const file of state.files[folder]) {
      const open = button('▤  ' + file.name, () => {
        content.replaceChildren(
          button('‹  ' + folder, () => openFolder(folder), 'standard'),
          element('h2', '', file.name),
          element('pre', 'file-text', file.content),
        )
      }, 'file-row')
      list.append(open)
    }
    if (!list.childElementCount) list.append(element('p', '', 'This folder is empty.'))
    content.append(list)
  }
  const folders = Object.keys(state.files)
  for (const folder of folders) sidebar.append(button(folder, () => openFolder(folder)))
  shell.append(sidebar, content)
  host.append(shell)
  if (folders.length) openFolder(folders[0])
  else content.append(element('p', '', 'No folders.'))
}

function notes(host: HTMLElement, context: AppContext) {
  const { state, save, notify } = context
  const shell = element('div', 'app-layout notes-app')
  const sidebar = element('nav', 'app-sidebar')
  sidebar.setAttribute('aria-label', 'Notes list')
  const content = element('div', 'app-content note-editor')
  let selected = state.notes[0]?.id
  function render() {
    sidebar.replaceChildren(button('+ New note', () => {
      const note = { id: crypto.randomUUID(), title: '', body: '' }
      state.notes.unshift(note)
      selected = note.id
      void save()
      render()
      content.querySelector('input')?.focus()
    }, 'new-note'))
    const editor = state.notes.find(note => note.id === selected)
    const entries = state.notes.map(note => {
      const entry = button(note.title || 'Untitled note', () => {
        selected = note.id
        render()
      })
      entry.setAttribute('aria-pressed', String(note.id === selected))
      sidebar.append(entry)
      return entry
    })
    content.replaceChildren()
    if (!editor) {
      content.append(element('h2', '', 'Notes'), element('p', '', 'Create a note to start writing.'))
      return
    }
    const title = element('input', 'note-title')
    title.setAttribute('aria-label', 'Note title')
    title.placeholder = 'Untitled note'
    title.value = editor.title
    const body = element('textarea', 'note-body')
    body.setAttribute('aria-label', 'Note text')
    body.placeholder = 'Write something…'
    body.value = editor.body
    title.addEventListener('input', () => {
      editor.title = title.value
      entries[state.notes.indexOf(editor)].textContent = editor.title || 'Untitled note'
      void save()
    })
    body.addEventListener('input', () => {
      editor.body = body.value
      void save()
    })
    const footer = element('div', 'editor-footer')
    footer.append(element('span', '', 'Changes save automatically'), button('Save note', async () => {
      if (await save()) notify('Note saved.')
    }, 'standard'))
    content.append(title, body, footer)
  }
  shell.append(sidebar, content)
  host.append(shell)
  render()
}

function settings(host: HTMLElement, context: AppContext) {
  const { state, applySettings, save, notify } = context
  const content = element('div', 'settings-content')
  function setting<K extends 'wallpaper' | 'appearance'>(key: K, label: string, options: Record<GameState['settings'][K], string>) {
    const row = element('label', 'setting-row', label)
    const select = element('select')
    for (const [value, name] of Object.entries(options)) {
      const option = element('option', '', String(name))
      option.value = value
      select.append(option)
    }
    select.value = state.settings[key]
    select.addEventListener('change', () => {
      state.settings[key] = select.value as GameState['settings'][K]
      applySettings()
      void save()
    })
    row.append(select)
    return row
  }
  const sound = element('label', 'setting-row', 'Sound effects')
  const checkbox = element('input')
  checkbox.type = 'checkbox'
  checkbox.checked = state.settings.sound
  checkbox.addEventListener('change', () => {
    state.settings.sound = checkbox.checked
    void save()
  })
  sound.append(checkbox)
  const display = element('div', 'setting-row', 'Display mode')
  display.append(button('Toggle fullscreen', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('Fullscreen is unavailable.')
    }
  }, 'standard'))
  const importInput = element('input')
  importInput.type = 'file'
  importInput.accept = '.json,application/json'
  importInput.hidden = true
  importInput.addEventListener('change', () => {
    const file = importInput.files?.[0]
    if (file) void context.importSave(file)
    importInput.value = ''
  })
  const saveActions = element('div', 'save-actions')
  saveActions.append(button('Export save', context.exportSave, 'standard'),
    button('Import save', () => importInput.click(), 'standard'), importInput)
  content.append(element('h2', '', 'Personalization'),
    setting('wallpaper', 'Wallpaper', { lake: 'Alpine Lake', forest: 'Pine Green', slate: 'Blue Slate' }),
    setting('appearance', 'Appearance', { light: 'Light', dark: 'Dark' }),
    sound, display, element('h2', '', 'Game save'),
    element('p', '', 'Importing replaces your current local save.'), saveActions)
  host.append(content)
}

export const applications: Application[] = [
  { id: 'files', name: 'Files', icon: 'folder', render: files },
  { id: 'notes', name: 'Notes', icon: 'note', render: notes },
  { id: 'settings', name: 'Settings', icon: 'settings', render: settings },
  { id: 'mail', name: 'Mail', icon: 'mail', render: renderMail },
  ...[
    ['Chat', 'chat'], ['Browser', 'browser'], ['Photos', 'photos'],
    ['Calendar', 'calendar'], ['Dictionary', 'dictionary'], ['Music', 'music'], ['Terminal', 'terminal'],
  ].map(([name, icon]) => ({ id: name.toLowerCase(), name, icon })),
]
