import { button, element } from '../ui'
import { applications, type AppContext, type Application } from './apps'
import { WindowManager } from './windows'

const glyphs: Record<string, string> = {
  folder: '▰', note: '≡', settings: '⚙', mail: '✉', chat: '▤', browser: '◎',
  photos: '▧', calendar: '▦', dictionary: 'A', music: '♫', terminal: '>_',
}

function icon(name: string) {
  const mark = element('span', 'app-icon icon-' + name, glyphs[name])
  mark.setAttribute('aria-hidden', 'true')
  return mark
}

class ApplicationManager {
  constructor(private windows: WindowManager, private context: AppContext, private play: () => void) {}

  launch(app: Application) {
    this.play()
    this.windows.open(app.id, app.name, () => icon(app.icon), host => {
      if (app.render) app.render(host, this.context)
      else host.append(element('div', 'placeholder', app.name + ' is not available yet.'))
    })
  }
}

type DesktopContext = Omit<AppContext, 'applySettings'>

export function renderDesktop(host: HTMLElement, context: DesktopContext, exit: () => void, play: () => void) {
  const desktop = element('section', 'desktop')
  desktop.setAttribute('aria-label', 'Virtual desktop')
  const area = element('div', 'workspace')
  const icons = element('div', 'desktop-icons')
  const taskbar = element('footer', 'taskbar')
  const tasks = element('div', 'task-list')
  const tray = element('div', 'system-tray')
  const clock = element('time', 'clock')
  const launcher = element('section', 'launcher')
  launcher.id = 'applications'
  launcher.setAttribute('aria-label', 'Application launcher')
  launcher.hidden = true
  const toggleLauncher = (open: boolean, restoreFocus = false) => {
    launcher.hidden = !open
    menu.setAttribute('aria-expanded', String(open))
    if (open) launcher.querySelector('button')?.focus()
    else if (restoreFocus) menu.focus()
  }
  const menu = button('', () => toggleLauncher(launcher.hidden), 'launcher-toggle')
  menu.setAttribute('aria-controls', launcher.id)
  menu.setAttribute('aria-expanded', 'false')
  menu.append(element('span', 'menu-symbol', '▦'), element('span', '', 'Apps'))
  const exitButton = button('Return to room', exit, 'leave-desktop')
  const sound = button('', () => {
    context.state.settings.sound = !context.state.settings.sound
    applySettings()
    // Keep the open Settings window in sync with the tray.
    const checkbox = desktop.querySelector<HTMLInputElement>('.settings-content input[type=checkbox]')
    if (checkbox) checkbox.checked = context.state.settings.sound
    if (context.state.settings.sound) play()
    void context.save()
  }, 'tray-sound')
  tray.append(sound, clock, exitButton)
  function applySettings() {
    const { wallpaper, appearance, sound: enabled } = context.state.settings
    desktop.dataset.wallpaper = wallpaper
    desktop.dataset.appearance = appearance
    sound.textContent = enabled ? '♪' : '♩'
    sound.setAttribute('aria-label', 'Sound effects')
    sound.setAttribute('aria-pressed', String(enabled))
    sound.title = enabled ? 'Sound on' : 'Sound off'
  }

  const windows = new WindowManager(area, tasks)
  const badge = element('span', 'mail-badge')
  badge.setAttribute('aria-hidden', 'true')
  const welcome = element('aside', 'computer-welcome')
  welcome.setAttribute('aria-label', 'Welcome to your new computer')
  const mail = applications.find(app => app.id === 'mail')!
  function refreshMail() {
    const state = context.state.mail
    const unread = state.signedIn ? state.messages.filter(message => message.folder === 'Inbox' && !message.read).length : 0
    badge.textContent = String(unread)
    badge.hidden = unread === 0
    badge.parentElement?.setAttribute('aria-label', unread ? 'Mail, ' + unread + ' unread' : 'Mail')
    welcome.hidden = state.onboardingSeen
  }
  const apps = new ApplicationManager(windows, {
    ...context, applySettings, save: () => { refreshMail(); return context.save() },
  }, play)
  function dismissWelcome() {
    context.state.mail.onboardingSeen = true
    refreshMail()
    void context.save()
  }
  const welcomeActions = element('div', 'mail-actions')
  welcomeActions.append(button('Set up Mail', () => {
    dismissWelcome()
    apps.launch(mail)
  }, 'standard'), button('Later', dismissWelcome, 'standard'))
  welcome.append(element('h2', '', 'Welcome to your new computer.'),
    element('p', '', 'Create a virtual email account to get started.'), welcomeActions)
  const shortcuts = element('div', 'launcher-items')
  launcher.append(element('h2', '', 'Applications'), shortcuts)
  for (const app of applications) {
    if (app.render) {
      const shortcut = button('', () => apps.launch(app), 'desktop-icon')
      shortcut.append(icon(app.icon), element('span', '', app.name))
      if (app.id === 'mail') shortcut.append(badge)
      icons.append(shortcut)
    }
    const entry = button('', () => {
      toggleLauncher(false)
      apps.launch(app)
    }, 'launcher-item')
    entry.append(icon(app.icon), element('span', '', app.name))
    if (!app.render) entry.append(element('small', '', 'Unavailable'))
    shortcuts.append(entry)
  }

  const formatter = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' })
  const date = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' })
  function tick() {
    const now = new Date()
    clock.dateTime = now.toISOString()
    clock.replaceChildren(element('span', '', formatter.format(now)), element('span', '', date.format(now)))
  }
  tick()
  const timer = window.setInterval(tick, 1000)
  desktop.addEventListener('pointerdown', event => {
    if (!launcher.hidden && !launcher.contains(event.target as Node) && !menu.contains(event.target as Node)) {
      toggleLauncher(false)
    }
  }, { capture: true })
  desktop.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !launcher.hidden) toggleLauncher(false, true)
  })
  area.append(icons, welcome)
  taskbar.append(menu, tasks, tray)
  desktop.append(area, launcher, taskbar)
  host.append(desktop)
  applySettings()
  refreshMail()
  return () => {
    clearInterval(timer)
    windows.destroy()
  }
}
