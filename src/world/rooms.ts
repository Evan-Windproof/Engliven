import wardrobeOpen from '../assets/states/wardrobe.webp'
import drawerOpen from '../assets/states/drawer.webp'
import curtainsClosed from '../assets/states/curtains.webp'
import fridgeOpen from '../assets/states/fridge.webp'
import cabinetOpen from '../assets/states/cabinet.webp'
import doorOpen from '../assets/states/door.webp'
import study from '../assets/room.webp'
import hall from '../assets/hall.webp'
import bedroom from '../assets/bedroom.webp'
import living from '../assets/living.webp'
import kitchen from '../assets/kitchen.webp'
import bathroom from '../assets/bathroom.webp'
import entrance from '../assets/entrance.webp'
import { roomNames, type Bounds, type Hotspot, type RoomId } from './home'

function object(id: string, name: string, bounds: Bounds, inspect: Hotspot['inspect']): Hotspot {
  return { id, name, bounds, inspect }
}

function control(id: string, name: string, bounds: Bounds, config: NonNullable<Hotspot['control']>): Hotspot {
  return { id, name, bounds, inspect: '', control: config }
}

function passage(destination: RoomId, bounds: Bounds): Hotspot {
  return { id: 'to-' + destination, name: roomNames[destination], bounds, inspect: '', destination }
}

function stateArt(image: string, bounds: Bounds, when = true): NonNullable<Hotspot['control']> {
  return { type: 'open', initial: !when, visual: { image, bounds, when } }
}

function powered(effect: 'light' | 'screen' | 'water', bounds: Bounds): NonNullable<Hotspot['control']> {
  const initial = effect === 'light'
  return { type: 'power', initial, visual: { effect, bounds, when: !initial } }
}

export const rooms: Record<RoomId, { art: string; hotspots: Hotspot[] }> = {
  study: {
    art: study,
    hotspots: [
      { ...object('computer', 'Computer', [40, 58, 20, 6], 'The computer is on the desk.'), use: 'computer' },
      object('monitor', 'Monitor', [40, 30, 20, 28], 'The monitor sits on top of the computer.'),
      object('keyboard', 'Keyboard', [38, 64, 24, 7], 'The keyboard is in front of the computer.'),
      object('desk', 'Desk', [15, 72, 71, 5], 'The computer and keyboard are on the desk.'),
      object('chair', 'Chair', [30, 81, 40, 16], 'The chair faces the desk.'),
      object('bookshelf', 'Bookshelf', [67, 9, 16, 20], 'Books line the shelves behind the desk.'),
      control('lamp', 'Lamp', [70, 32, 10, 12], powered('light', [67, 28, 17, 24])),
      passage('hall', [89, 15, 10, 61]),
    ],
  },
  hall: {
    art: hall,
    hotspots: [
      passage('study', [3, 20, 17, 69]),
      passage('kitchen', [39, 28, 8, 51]),
      passage('entrance', [47, 27, 16, 50]),
      passage('bathroom', [65, 27, 6, 58]),
      passage('bedroom', [76, 19, 12, 64]),
    ],
  },
  bedroom: {
    art: bedroom,
    hotspots: [
      object('bed', 'Bed', [1, 83, 44, 15], 'The bed is against the wall.'),
      object('pillow', 'Pillow', [11, 56, 28, 13], 'The pillows are at the head of the bed.'),
      object('blanket', 'Blanket', [1, 70, 44, 13], 'The blanket covers the foot of the bed.'),
      control('wardrobe', 'Wardrobe', [85, 13, 14, 83], stateArt(wardrobeOpen, [80, 0, 20, 100])),
      control('drawer', 'Drawer', [62, 59, 16, 12], stateArt(drawerOpen, [59, 57, 21, 22])),
      object('window', 'Window', [33, 10, 25, 34], home =>
        home.objects['bedroom:curtains'] === false ? 'The curtains cover the window.' : 'You can see the trees through the window.'),
      {
        ...control('curtains', 'Curtains', [22, 6, 9, 44], stateArt(curtainsClosed, [20, 0, 52, 57], false)),
        plural: true,
      },
      control('lamp', 'Lamp', [64, 38, 7, 13], powered('light', [61, 35, 12, 20])),
      passage('hall', [67, 86, 15, 12]),
    ],
  },
  living: {
    art: living,
    hotspots: [
      object('sofa', 'Sofa', [2, 44, 36, 50], 'The sofa faces the television.'),
      control('television', 'Television', [74, 30, 16, 21], powered('screen', [76, 33, 11.5, 16])),
      object('coffee-table', 'Coffee Table', [36, 65, 29, 29], 'The remote control is on the coffee table.'),
      object('remote', 'Remote Control', [49, 68, 9, 8], 'The remote control is within reach of the sofa.'),
      object('carpet', 'Carpet', [67, 85, 24, 13], 'The edge of the carpet is beside the coffee table.'),
      object('clock', 'Clock', [81, 5, 8, 15], 'The clock hangs on the wall above the television.'),
      control('lamp', 'Lamp', [91, 15, 8, 19], powered('light', [88, 10, 12, 25])),
      passage('kitchen', [47, 6, 18, 54]),
    ],
  },
  kitchen: {
    art: kitchen,
    hotspots: [
      control('refrigerator', 'Refrigerator', [11, 45, 19, 49], stateArt(fridgeOpen, [7, 42, 26, 56])),
      object('sink', 'Sink', [42, 58, 15, 4], 'The sink is below the wall cabinet.'),
      control('tap', 'Tap', [49, 47, 3, 11], powered('water', [50.3, 51, .8, 9])),
      object('stove', 'Stove', [74, 61, 20, 19], 'The kettle is on the stove.'),
      object('cup', 'Cup', [58, 54, 3.5, 6], 'The cup is beside the sink.'),
      object('plate', 'Plate', [62, 57, 7.4, 4], 'The plate is on the counter next to the utensils.'),
      object('spoon', 'Wooden Spoon', [65, 44, 2.4, 10], 'The wooden spoon stands in the utensil holder.'),
      object('fork', 'Serving Fork', [69, 44, 3, 9], 'The serving fork is beside the wooden spoon.'),
      control('cabinet', 'Cabinet', [40, 3, 16, 32], stateArt(cabinetOpen, [38, 1, 20, 36])),
      object('kettle', 'Kettle', [83, 47, 5, 12], 'The kettle is on the back of the stove.'),
      passage('living', [2, 10, 6, 69]),
      passage('hall', [3, 82, 14, 13]),
    ],
  },
  bathroom: {
    art: bathroom,
    hotspots: [
      object('mirror', 'Mirror', [28, 10, 20, 32], 'The mirror hangs above the sink.'),
      object('sink', 'Sink', [26, 57, 23, 36], 'The sink is below the mirror.'),
      control('tap', 'Tap', [37, 45, 3.5, 11], powered('water', [37.7, 52, .8, 7])),
      object('shower', 'Shower', [2, 12, 17, 71], 'The shower is behind the glass screen.'),
      object('toilet', 'Toilet', [70, 53, 19, 42], 'The toilet is next to the towel rail.'),
      object('towel', 'Towel', [55, 30, 11, 33], 'The towel hangs on the rail.'),
      object('soap', 'Soap', [28, 46, 3.5, 9], 'The soap is on the edge of the sink.'),
      object('toothbrush', 'Toothbrush', [45, 43, 3.5, 10], 'The toothbrush is beside the mirror.'),
      passage('hall', [6, 87, 16, 10]),
    ],
  },
  entrance: {
    art: entrance,
    hotspots: [
      control('front-door', 'Front Door', [42, 6, 22, 76], stateArt(doorOpen, [38, 0, 30, 94])),
      object('shoes', 'Shoes', [23, 78, 7, 10], 'The shoes are under the bench.'),
      object('coat', 'Coat', [21, 20, 12, 38], 'The coat hangs above the bench.'),
      object('keys', 'Keys', [84, 68, 9, 7], 'The keys are on the table by the front door.'),
      object('doormat', 'Doormat', [42, 83, 29, 10], 'The doormat lies in front of the door.'),
      passage('hall', [3, 8, 12, 79]),
    ],
  },
}
