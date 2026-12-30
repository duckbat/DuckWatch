import type { Arrival } from '../movement/movement-run';

/** Filters of a results page; min and max are in the chosen currency. */
export type ResultFilters = { dial?: string; material?: string; min?: string; max?: string };

export const filterKeys = ['dial', 'material', 'min', 'max'] as const;
export type View = 'home' | 'watch' | 'favorites' | 'brands' | 'museum' | 'movement' | 'missing';
/** family: a model line of the brand, such as Submariner. */
export type Route = {
  view: View;
  /** Of a watch, or of an exhibit of the museum. */
  id?: string;
  q?: string;
  brand?: string;
  family?: string;
  /** What was pressed to open the movement. Not in the address: a reload or a link starts it afresh. */
  from?: Arrival;
} & ResultFilters;

export function parseRoute({ pathname, search }: Pick<Location, 'pathname' | 'search'>): Route {
  const p = new URLSearchParams(search);
  // /?watch= was the address before watches had pages of their own; shared links still use it.
  const watch = pathname.startsWith('/watch/') ? decodeURIComponent(pathname.split('/')[2]) : p.get('watch');
  if (watch) return { view: 'watch', id: watch };
  if (pathname === '/museum') return { view: 'museum' };
  if (pathname.startsWith('/museum/')) return { view: 'museum', id: decodeURIComponent(pathname.split('/')[2]) };
  if (pathname === '/movement') return { view: 'movement' };
  if (pathname !== '/') return { view: 'missing' };
  const view = p.get('view') as View | null;
  if (view && ['favorites', 'brands'].includes(view)) return { view };
  const filters = Object.fromEntries(filterKeys.map((k) => [k, p.get(k) || undefined]));
  return { view: 'home', q: p.get('q') || '', brand: p.get('brand') || '', family: p.get('model') || '', ...filters };
}

export function routeUrl(r: Route) {
  if (r.view === 'watch' && r.id) return `/watch/${encodeURIComponent(r.id)}`;
  if (r.view === 'museum') return r.id ? `/museum/${encodeURIComponent(r.id)}` : '/museum';
  if (r.view === 'movement') return '/movement';
  const p = new URLSearchParams();
  if (r.view !== 'home') p.set('view', r.view);
  else {
    if (r.q) p.set('q', r.q);
    if (r.brand) p.set('brand', r.brand);
    if (r.brand && r.family) p.set('model', r.family);
    for (const k of filterKeys) if (r[k]) p.set(k, r[k]);
  }
  const s = p.toString();
  return s ? `/?${s}` : '/';
}

type Click = Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

/** Whether a click on a link is meant for the browser, such as "open in a new tab". */
export const forBrowser = (e: Click) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
