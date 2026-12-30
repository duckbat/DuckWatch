import type { Route } from '../state/route';

/** Leads to a search of the catalogue. Without a brand the catalogue has none of them. */
type Watch = { name: string; brand?: string; q?: string };
type Watches = { title: string; watches: Watch[] };

const rolex = (name: string, q: string): Watch => ({ name, brand: 'Rolex', q });
const omega = (name: string, q: string): Watch => ({ name, brand: 'Omega', q });
const vacheron = (name: string, q: string): Watch => ({ name, brand: 'Vacheron Constantin', q });

// The numbers in a search leave out older generations, which have other movements.
const CALIBRE_3235: Watches = {
  title: 'Used in',
  watches: [
    rolex('Datejust 36', 'datejust 1262'),
    rolex('Datejust 41', 'datejust 1263'),
    rolex('Submariner Date', 'submariner 1266'),
    rolex('Sea-Dweller', 'sea-dweller 12660'),
    rolex('Deepsea', 'deepsea 1366'),
    rolex('Yacht-Master 40', 'yacht-master 40 1266'),
    rolex('Yacht-Master 42', 'yacht-master 42 2266'),
    rolex('Pearlmaster 39', 'pearlmaster 86'),
  ],
};
const CALIBRE_7135: Watches = {
  title: 'Used in',
  watches: [rolex('Land-Dweller 36', 'land-dweller 36'), rolex('Land-Dweller 40', 'land-dweller 40')],
};

/** The watches every exhibit is found in, by its id. */
export const WATCHES: Record<string, Watches> = {
  'calibre-3235': CALIBRE_3235,
  'calibre-4130': { title: 'Used in', watches: [rolex('Cosmograph Daytona, 2000 to 2023', 'daytona 1165')] },
  'calibre-7135': CALIBRE_7135,
  'calibre-8900': {
    title: 'Used in',
    watches: [
      omega('Aqua Terra 41', 'aqua terra 41.21'),
      omega('Planet Ocean 43.5', 'planet ocean 215 44.21'),
      omega('Globemaster', 'globemaster 39.21'),
      omega('Constellation 41', 'constellation 131 41.21'),
    ],
  },
  'gold-tourbillon': {
    title: 'Modelled on the one in',
    watches: [
      vacheron('Overseas Tourbillon', 'overseas 6000v'),
      vacheron('Traditionnelle Tourbillon', 'traditionnelle 6000t'),
      vacheron('FiftySix Tourbillon', 'fiftysix tourbillon'),
    ],
  },
  'blue-tourbillon': {
    title: 'Modelled on the one in',
    watches: [{ name: 'MB&F LM Thunderdome', brand: 'MB&F', q: 'thunderdome' }],
  },
  'silver-tourbillon': { title: 'Modelled on the one in', watches: [{ name: 'Peacock Tai Chi' }] },
};

export const watchRoute = ({ brand, q }: Watch): Route | null => (brand ? { view: 'home', brand, q } : null);
