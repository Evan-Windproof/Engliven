import { button, element } from '../ui'
import { actionLabel, describe, roomNames, type Bounds, type HomeState, type RoomId } from './home'
import { rooms } from './rooms'

interface RoomContext {
  home: HomeState
  save: () => Promise<boolean>
  useComputer: () => void
}

function place(node: HTMLElement, [x, y, width, height]: Bounds) {
  Object.assign(node.style, { left: x + '%', top: y + '%', width: width + '%', height: height + '%' })
}

export function renderRoom(host: HTMLElement, { home, save, useComputer }: RoomContext) {
  const room = element('section', 'room')
  const header = element('header', 'room-header')
  const location = element('span', 'room-location')
  header.append(element('span', 'room-brand', 'Engliven'), location)
  const stage = element('div', 'home-stage')
  const picture = element('div', 'home-picture')
  const panel = element('div', 'home-inspect')
  panel.hidden = true
  const feedback = element('p', 'home-feedback')
  feedback.setAttribute('role', 'status')
  const controls = element('div', 'home-controls')
  const footer = element('div', 'room-footer', 'Look around and select an object.')
  panel.append(feedback, controls)
  stage.append(picture)
  room.append(header, stage, panel, footer)
  room.tabIndex = -1
  host.append(room)

  let lookTimer = 0
  let selected: HTMLButtonElement | undefined
  function look(x: number, y: number) {
    home.view[home.room] = { x, y }
    syncLook()
    clearTimeout(lookTimer)
    lookTimer = window.setTimeout(() => void save(), 240)
  }

  function syncLook() {
    const point = home.view[home.room]
    picture.style.setProperty('--look-x', (point?.x ?? 0) * -1.25 + '%')
    picture.style.setProperty('--look-y', (point?.y ?? 0) * -1.25 + '%')
  }

  function dismiss() {
    panel.hidden = true
    selected?.focus({ preventScroll: true })
  }

  function travel(destination: RoomId) {
    if (!home.visited.includes(destination)) home.visited.push(destination)
    clearTimeout(lookTimer)
    home.room = destination
    drawRoom()
    room.focus({ preventScroll: true })
    void save()
  }

  function drawRoom() {
    const current = home.room
    const scene = rooms[current]
    location.textContent = 'Home / ' + roomNames[current]
    room.setAttribute('aria-label', roomNames[current] + ', first-person view')
    room.dataset.room = current
    panel.hidden = true
    picture.replaceChildren()
    picture.style.setProperty('--room-art', 'url("' + scene.art + '")')
    syncLook()

    const effects = element('div', 'home-effects')
    effects.setAttribute('aria-hidden', 'true')
    const hotspots = element('div', 'home-hotspots')
    for (const object of scene.hotspots) {
      const key = current + ':' + object.id
      const active = () => home.objects[key] ?? object.control?.initial ?? false
      const visual = object.control?.visual
      let layer: HTMLElement | undefined
      if (visual) {
        if ('image' in visual) {
          const art = element('img', 'home-effect')
          art.src = visual.image
          art.alt = ''
          art.draggable = false
          art.dataset.stateArt = object.id
          layer = art
        } else {
          layer = element('span', 'home-effect effect-' + visual.effect)
        }
        layer.dataset.objectEffect = object.id
        place(layer, visual.bounds)
        effects.append(layer)
      }
      const update = () => {
        if (!layer || !visual) return
        layer.dataset.active = String(active())
        layer.hidden = active() !== visual.when
      }
      update()
      function inspect(origin: HTMLButtonElement) {
        selected = origin
        panel.hidden = false
        feedback.textContent = describe(object, active(), home)
        controls.replaceChildren()
        if (object.control) {
          const change = button(actionLabel(object, active()), () => {
            home.objects[key] = !active()
            update()
            feedback.textContent = describe(object, active(), home)
            change.textContent = actionLabel(object, active())
            void save()
          }, 'home-action')
          controls.append(change)
        }
        controls.append(button('Done', dismiss, 'home-action'))
        controls.querySelector('button')?.focus({ preventScroll: true })
      }
      function interact() {
        if (object.destination) travel(object.destination)
        else if (object.use === 'computer') useComputer()
        else inspect(target)
      }
      const label = object.destination ? 'Go to ' + roomNames[object.destination] : object.use ? 'Use computer' : object.name
      const classes = ['hotspot']
      if (object.destination) classes.push('passage')
      if (object.use) classes.push('computer-hotspot')
      const target = button('', interact, classes.join(' '))
      target.setAttribute('aria-label', label)
      target.dataset.object = object.id
      if (object.destination) target.dataset.destination = object.destination
      place(target, object.bounds)
      const caption = element('span', 'hotspot-label', object.destination ? '→ ' + roomNames[object.destination] : label)
      caption.setAttribute('aria-hidden', 'true')
      target.append(caption)
      hotspots.append(target)
    }
    picture.append(effects, hotspots)
  }

  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return
    const bounds = stage.getBoundingClientRect()
    look(2 * (event.clientX - bounds.left) / bounds.width - 1,
      2 * (event.clientY - bounds.top) / bounds.height - 1)
  })

  room.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) dismiss()
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const point = home.view[home.room] ?? { x: 0, y: 0 }
    const clamp = (value: number) => Math.max(-1, Math.min(1, value))
    look(clamp(point.x + (event.key === 'ArrowRight' ? .25 : event.key === 'ArrowLeft' ? -.25 : 0)),
      clamp(point.y + (event.key === 'ArrowDown' ? .25 : event.key === 'ArrowUp' ? -.25 : 0)))
  })

  drawRoom()
  return () => clearTimeout(lookTimer)
}
