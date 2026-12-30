import type { Route } from '../state/route';
import { MOTIONS, type Motion } from './exhibit-motion';

export type Kind = 'movement' | 'tourbillon';
export type Exhibit = {
  id: string;
  kind: Kind;
  name: string;
  /** What it is, in a line. */
  about: string;
  model: string;
  /** The movement has works of its own. */
  motion?: Motion;
  /** How it is first seen, in radians: from how high up over its edge, and how far it is turned about its axis. */
  high: number;
  turned: number;
  /** On its card: the millimetres from side to side, and the point of its axis in the middle. */
  wide: number;
  middle: number;
};

export const EXHIBITS: Exhibit[] = [
  {
    id: 'silver-tourbillon',
    kind: 'tourbillon',
    name: 'Silver triple-axis tourbillon',
    about: 'Three cages, turning about three axes.',
    model: '/tourbillon-silver.bin',
    motion: MOTIONS.silver,
    high: 0.66,
    turned: -0.32,
    wide: 18.2,
    middle: -0.9,
  },
  {
    id: 'gold-tourbillon',
    kind: 'tourbillon',
    name: 'Gold one-minute tourbillon',
    about: 'One cage that shows the seconds.',
    model: '/tourbillon-gold.bin',
    motion: MOTIONS.gold,
    high: 0.98,
    turned: -0.3,
    wide: 15.6,
    middle: 0,
  },
  {
    id: 'blue-tourbillon',
    kind: 'tourbillon',
    name: 'Blue triple-axis tourbillon',
    about: 'A domed balance inside three blue cages.',
    model: '/tourbillon-blue.bin',
    motion: MOTIONS.blue,
    high: 0.66,
    turned: -0.32,
    wide: 21.4,
    middle: 0,
  },
  {
    id: 'calibre-3235',
    kind: 'movement',
    name: 'Calibre 3235',
    about: 'Automatic, with date. 97 parts.',
    model: '/movement-3235.bin',
    high: 1.2,
    turned: -0.2,
    wide: 35,
    middle: -3.2,
  },
  {
    id: 'calibre-4130',
    kind: 'movement',
    name: 'Calibre 4130',
    about: 'Chronograph with column wheel. 100 parts.',
    model: '/movement-4130.bin',
    high: 1.2,
    turned: -0.2,
    wide: 37,
    middle: -3.2,
  },
  {
    id: 'calibre-7135',
    kind: 'movement',
    name: 'Calibre 7135',
    about: 'Ten beats a second, with date. 91 parts.',
    model: '/movement-7135.bin',
    high: 1.2,
    turned: -0.2,
    wide: 37,
    middle: -3.2,
  },
  {
    id: 'calibre-8900',
    kind: 'movement',
    name: 'Calibre 8900',
    about: 'Co-axial escapement, two barrels. 91 parts.',
    model: '/movement-8900.bin',
    high: 1.2,
    turned: -0.2,
    wide: 37,
    middle: -3.2,
  },
];

/** The one on the home page. */
export const MOVEMENT = EXHIBITS.find((e) => e.id === 'calibre-3235')!;
export const findExhibit = (id?: string) => EXHIBITS.find((e) => e.id === id);
/** The movement had its page before there was a museum. */
export const exhibitRoute = ({ id }: Exhibit): Route =>
  id === MOVEMENT.id ? { view: 'movement' } : { view: 'museum', id };
