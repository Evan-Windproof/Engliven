import study from '../assets/room.webp'
import hall from '../assets/hall.webp'
import bedroom from '../assets/bedroom.webp'
import living from '../assets/living.webp'
import kitchen from '../assets/kitchen.webp'
import bathroom from '../assets/bathroom.webp'
import entrance from '../assets/entrance.webp'
import { roomNames, type Bounds, type Hotspot, type RoomId } from './home'

function object(id: string, name: string, bounds: Bounds, inspect: string): Hotspot {
  return { id, name, bounds, inspect }
}

function control(id: string, name: string, bounds: Bounds, config: NonNullable<Hotspot['control']>): Hotspot {
  return { id, name, bounds, inspect: '', control: config }
}

function passage(destination: RoomId, bounds: Bounds): Hotspot {
  return { id: 'to-' + destination, name: roomNames[destination], bounds, inspect: '', destination }
}

const shelves = { type: 'open', effect: 'shelves' } as const
const lamp = { type: 'power', effect: 'light', initial: true } as const
const tap = { type: 'power', effect: 'water' } as const

export const rooms: Record<RoomId, { art: string; hotspots: Hotspot[] }> = {
  study: {
    art: study,
    hotspots: [
      { ...object('computer', 'Computer', [37, 59, 25, 8], 'The computer is on the desk.'), use: 'computer' },
      object('monitor', 'Monitor', [39, 29, 21, 30], 'The monitor sits on top of the computer.'),
      object('keyboard', 'Keyboard', [36, 67, 27, 12], 'The keyboard is in front of the computer.'),
      { ...object('mouse', 'Mouse', [65, 66, 5, 8], 'The mouse is to the right of the keyboard.'), prop: 'mouse' },
      object('desk', 'Desk', [12, 77, 49, 11], 'The computer and keyboard are on the desk.'),
      object('chair', 'Chair', [24, 88, 46, 9], 'The chair faces the desk.'),
      object('bookshelf', 'Bookshelf', [81, 12, 12, 23], 'Books line the shelves behind the desk.'),
      control('lamp', 'Lamp', [71, 34, 14, 18], lamp),
      passage('hall', [90, 22, 9, 65]),
    ],
  },
  hall: {
    art: hall,
    hotspots: [
      passage('study', [3, 20, 17, 69]),
      passage('kitchen', [30, 23, 15, 58]),
      passage('entrance', [47, 27, 16, 50]),
      passage('bathroom', [64, 22, 9, 61]),
      passage('bedroom', [76, 19, 12, 64]),
    ],
  },
  bedroom: {
    art: bedroom,
    hotspots: [
      object('bed', 'Bed', [1, 83, 44, 15], 'The bed is against the wall.'),
      object('pillow', 'Pillow', [11, 56, 28, 13], 'The pillows are at the head of the bed.'),
      object('blanket', 'Blanket', [1, 70, 44, 13], 'The blanket covers the foot of the bed.'),
      control('wardrobe', 'Wardrobe', [84, 19, 14, 73], shelves),
      control('drawer', 'Drawer', [62, 61, 15, 10], shelves),
      object('window', 'Window', [32, 11, 28, 32], 'The window is behind the curtains.'),
      {
        ...control('curtains', 'Curtains', [22, 5, 9, 45], { type: 'open', effect: 'curtains', initial: true }),
        effectBounds: [23, 5, 46, 46],
        plural: true,
      },
      control('lamp', 'Lamp', [63, 38, 8, 13], lamp),
      passage('hall', [67, 86, 15, 12]),
    ],
  },
  living: {
    art: living,
    hotspots: [
      object('sofa', 'Sofa', [2, 44, 36, 50], 'The sofa faces the television.'),
      control('television', 'Television', [75, 34, 15, 16], { type: 'power', effect: 'screen' }),
      object('coffee-table', 'Coffee Table', [36, 65, 29, 29], 'The remote control is on the coffee table.'),
      object('remote', 'Remote Control', [49, 68, 9, 8], 'The remote control is within reach of the sofa.'),
      object('carpet', 'Carpet', [67, 85, 24, 13], 'The edge of the carpet is beside the coffee table.'),
      object('clock', 'Clock', [80, 5, 10, 17], 'The clock hangs on the wall above the television.'),
      control('lamp', 'Lamp', [91, 14, 8, 22], lamp),
      passage('kitchen', [47, 6, 18, 54]),
    ],
  },
  kitchen: {
    art: kitchen,
    hotspots: [
      control('refrigerator', 'Refrigerator', [14, 22, 16, 70], shelves),
      object('sink', 'Sink', [42, 54, 15, 7], 'The sink is below the wall cabinet.'),
      control('tap', 'Tap', [49, 48, 3.5, 10], tap),
      object('stove', 'Stove', [75, 64, 18, 22], 'The kettle is on the stove.'),
      object('cup', 'Cup', [57, 53, 5, 8], 'The cup is beside the sink.'),
      object('plate', 'Plate', [62, 57, 11, 5], 'The plate is on the counter next to the utensils.'),
      { ...object('spoon', 'Spoon', [59, 62, 5, 5], 'The spoon rests near the plate.'), prop: 'spoon' },
      { ...object('fork', 'Fork', [64, 62, 5, 5], 'The fork is beside the spoon.'), prop: 'fork' },
      { ...object('knife', 'Knife', [69, 62, 5, 5], 'The knife is beside the fork.'), prop: 'knife' },
      control('cabinet', 'Cabinet', [31, 6, 43, 29], shelves),
      object('kettle', 'Kettle', [82, 47, 8, 12], 'The kettle is on the back of the stove.'),
      passage('living', [2, 10, 9, 69]),
      passage('hall', [3, 82, 14, 13]),
    ],
  },
  bathroom: {
    art: bathroom,
    hotspots: [
      object('mirror', 'Mirror', [28, 10, 20, 32], 'The mirror hangs above the sink.'),
      object('sink', 'Sink', [27, 56, 22, 28], 'The sink is below the mirror.'),
      control('tap', 'Tap', [37, 49, 4, 13], tap),
      object('shower', 'Shower', [2, 12, 17, 71], 'The shower is behind the glass screen.'),
      object('toilet', 'Toilet', [70, 53, 19, 42], 'The toilet is next to the towel rail.'),
      object('towel', 'Towel', [55, 30, 11, 33], 'The towel hangs on the rail.'),
      object('soap', 'Soap', [29, 47, 5, 10], 'The soap is on the edge of the sink.'),
      object('toothbrush', 'Toothbrush', [45, 43, 3, 10], 'The toothbrush is beside the mirror.'),
      object('toothpaste', 'Toothpaste', [48, 49, 4, 7], 'The toothpaste is beside the toothbrush.'),
      passage('hall', [6, 87, 16, 10]),
    ],
  },
  entrance: {
    art: entrance,
    hotspots: [
      control('front-door', 'Front Door', [40, 5, 27, 76], { type: 'open', effect: 'door' }),
      object('shoes', 'Shoes', [23, 78, 7, 10], 'The shoes are under the bench.'),
      object('coat', 'Coat', [21, 23, 11, 35], 'The coat hangs above the bench.'),
      object('keys', 'Keys', [84, 69, 10, 8], 'The keys are on the table by the front door.'),
      object('doormat', 'Doormat', [42, 83, 29, 10], 'The doormat lies in front of the door.'),
      passage('hall', [3, 8, 12, 79]),
    ],
  },
}
