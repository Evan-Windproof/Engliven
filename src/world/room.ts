import { button, element } from '../ui'

export function renderRoom(host: HTMLElement, useComputer: () => void) {
  const room = element('section', 'room')
  room.setAttribute('aria-label', 'Study, first-person view')
  const header = element('header', 'room-header')
  header.append(element('span', 'room-brand', 'Engliven'), element('span', 'room-location', 'Home / Study'))
  const computer = button('Use computer', useComputer, 'room-computer')
  const footer = element('div', 'room-footer', 'Move your pointer to look around')
  room.append(header, computer, footer)
  room.addEventListener('pointermove', event => {
    const bounds = room.getBoundingClientRect()
    room.style.setProperty('--look-x', ((event.clientX - bounds.left) / bounds.width - 0.5) * -22 + 'px')
    room.style.setProperty('--look-y', ((event.clientY - bounds.top) / bounds.height - 0.5) * -14 + 'px')
  })
  room.addEventListener('pointerleave', () => {
    room.style.removeProperty('--look-x')
    room.style.removeProperty('--look-y')
  })
  host.append(room)
}
