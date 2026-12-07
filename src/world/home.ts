export const roomNames = {
  study: 'Study', hall: 'Hallway', bedroom: 'Bedroom', living: 'Living Room',
  kitchen: 'Kitchen', bathroom: 'Bathroom', entrance: 'Entrance',
} as const

export type RoomId = keyof typeof roomNames
export type Bounds = readonly [left: number, top: number, width: number, height: number]

export interface HomeState {
  room: RoomId
  view: Record<string, { x: number; y: number }>
  visited: RoomId[]
  objects: Record<string, boolean>
}

export interface Hotspot {
  id: string
  name: string
  bounds: Bounds
  inspect: string | ((home: HomeState) => string)
  plural?: boolean
  destination?: RoomId
  use?: 'computer'
  control?: {
    type: 'open' | 'power'
    initial?: boolean
    visual:
      | { image: string; bounds: Bounds; when: boolean }
      | { effect: 'light' | 'screen' | 'water'; bounds: Bounds; when: boolean }
  }
}

export function initialHome(): HomeState {
  return { room: 'study', view: {}, visited: ['study'], objects: {} }
}

export const isRoom = (value: unknown): value is RoomId =>
  typeof value === 'string' && Object.hasOwn(roomNames, value)

export function describe(object: Hotspot, active: boolean, home: HomeState) {
  const states = object.control?.type === 'open' ? ['closed', 'open'] : ['off', 'on']
  return object.control ? 'The ' + object.name.toLowerCase() + (object.plural ? ' are ' : ' is ') + states[Number(active)] + '.' : typeof object.inspect === 'function' ? object.inspect(home) : object.inspect
}

export function actionLabel(object: Hotspot, active: boolean) {
  const verb = object.control?.type === 'open' ? (active ? 'Close' : 'Open') : (active ? 'Turn off' : 'Turn on')
  return verb + ' the ' + object.name.toLowerCase()
}
