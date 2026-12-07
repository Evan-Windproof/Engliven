import { button, element } from '../ui'

interface DesktopWindow {
  frame: HTMLElement
  task: HTMLButtonElement
  maximize: HTMLButtonElement
}

export class WindowManager {
  private windows = new Map<string, DesktopWindow>()
  private active?: string
  private stack = 0
  private observer: ResizeObserver

  constructor(private area: HTMLElement, private tasks: HTMLElement) {
    this.observer = new ResizeObserver(() => {
      for (const { frame } of this.windows.values()) {
        if (!frame.hidden && !frame.classList.contains('maximized')) this.fit(frame)
      }
    })
    this.observer.observe(area)
  }

  destroy() {
    this.observer.disconnect()
  }

  private fit(frame: HTMLElement) {
    const width = this.area.clientWidth
    const height = this.area.clientHeight
    frame.style.width = Math.min(width, frame.offsetWidth) + 'px'
    frame.style.height = Math.min(height, frame.offsetHeight) + 'px'
    frame.style.left = Math.max(0, Math.min(frame.offsetLeft, width - frame.offsetWidth)) + 'px'
    frame.style.top = Math.max(0, Math.min(frame.offsetTop, height - frame.offsetHeight)) + 'px'
  }

  private focus(id: string) {
    const next = this.windows.get(id)
    if (!next) return
    this.active = id
    next.frame.hidden = false
    next.frame.style.zIndex = String(++this.stack)
    if (!next.frame.classList.contains('maximized')) this.fit(next.frame)
    this.refresh()
  }

  private refresh() {
    for (const [id, win] of this.windows) {
      win.frame.classList.toggle('active', id === this.active)
      win.task.setAttribute('aria-pressed', String(id === this.active))
    }
  }

  private findTopWindow() {
    this.active = [...this.windows.entries()]
      .filter(([, win]) => !win.frame.hidden)
      .sort(([, a], [, b]) => Number(b.frame.style.zIndex) - Number(a.frame.style.zIndex))[0]?.[0]
    this.refresh()
  }

  private minimize(id: string) {
    const win = this.windows.get(id)
    if (!win) return
    win.frame.hidden = true
    win.task.focus()
    this.findTopWindow()
  }

  private pointerOperation(handle: HTMLElement, frame: HTMLElement, resize: boolean) {
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || (event.target as HTMLElement).closest('button') || frame.classList.contains('maximized')) return
      event.preventDefault()
      const { pointerId, clientX, clientY } = event
      const left = frame.offsetLeft
      const top = frame.offsetTop
      const width = frame.offsetWidth
      const height = frame.offsetHeight
      handle.setPointerCapture(pointerId)
      const move = (next: PointerEvent) => {
        if (next.pointerId !== pointerId) return
        const dx = next.clientX - clientX
        const dy = next.clientY - clientY
        if (resize) {
          frame.style.width = Math.min(this.area.clientWidth - left, Math.max(290, width + dx)) + 'px'
          frame.style.height = Math.min(this.area.clientHeight - top, Math.max(230, height + dy)) + 'px'
        } else {
          frame.style.left = left + dx + 'px'
          frame.style.top = top + dy + 'px'
          this.fit(frame)
        }
      }
      handle.addEventListener('pointermove', move)
      handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true })
    })
  }

  open(id: string, title: string, icon: () => HTMLElement, render: (body: HTMLElement) => void) {
    if (this.windows.has(id)) {
      this.focus(id)
      this.windows.get(id)?.frame.focus()
      return
    }
    const frame = element('section', 'window')
    frame.setAttribute('aria-label', title + ' window')
    frame.tabIndex = -1
    const offset = this.windows.size % 6 * 25
    frame.style.left =  Math.max(0, Math.round(this.area.clientWidth * 0.16) + offset) + 'px'
    frame.style.top = 58 + offset + 'px'
    frame.style.width = Math.min(690, this.area.clientWidth) + 'px'
    frame.style.height = Math.min(470, this.area.clientHeight) + 'px'
    const bar = element('header', 'titlebar')
    const caption = element('div', 'window-caption')
    caption.append(icon(), element('span', '', title))
    const controls = element('div', 'window-controls')
    const minimize = button('–', () => this.minimize(id))
    minimize.setAttribute('aria-label', 'Minimize ' + title)
    const toggleMaximize = () => {
      const maximized = frame.classList.toggle('maximized')
      maximize.textContent = maximized ? '❐' : '□'
      maximize.setAttribute('aria-label', (maximized ? 'Restore ' : 'Maximize ') + title)
      if (!maximized) this.fit(frame)
    }
    const maximize = button('□', toggleMaximize)
    maximize.setAttribute('aria-label', 'Maximize ' + title)
    const close = button('×', () => {
      frame.remove()
      task.remove()
      this.windows.delete(id)
      this.findTopWindow()
      this.windows.get(this.active ?? '')?.frame.focus()
    }, 'close-window')
    close.setAttribute('aria-label', 'Close ' + title)
    controls.append(minimize, maximize, close)
    bar.append(caption, controls)
    const body = element('div', 'window-body')
    const resize = element('div', 'resize-grip')
    frame.append(bar, body, resize)
    const task = button('', () => {
      if (this.active === id) this.minimize(id)
      else {
        this.focus(id)
        frame.focus()
      }
    }, 'task')
    task.append(icon(), element('span', '', title))
    task.setAttribute("aria-label", title + " task")
    this.windows.set(id, { frame, task, maximize })
    this.area.append(frame)
    this.tasks.append(task)
    frame.addEventListener('pointerdown', () => this.focus(id), { capture: true })
    frame.addEventListener('focusin', () => {
      if (this.active !== id) this.focus(id)
    })
    bar.addEventListener('dblclick', event => {
      if (!(event.target as HTMLElement).closest('button')) toggleMaximize()
    })
    this.pointerOperation(bar, frame, false)
    this.pointerOperation(resize, frame, true)
    render(body)
    this.focus(id)
    frame.focus()
  }
}
