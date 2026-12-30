import type { Model } from '../../lib/market';
import { splitName } from '../../lib/watch-name';
import { findExhibit } from '../museum/exhibits';
import type { Route } from './route';

const SITE = 'DuckWatch';
export const HOME_TITLE = `${SITE}: what is a watch worth today?`;

/** "Rolex Datejust 41, ref. 126334-0001" */
export const watchTitle = (m: Pick<Model, 'brand' | 'name' | 'reference'>) =>
  `${m.brand} ${splitName(m).title}, ref. ${m.reference}`;

function nameOf({ view, id, q, brand, family }: Route, model?: Model) {
  if (view === 'watch') return model && `${watchTitle(model)}: market price`;
  if (view === 'museum') return id ? (findExhibit(id)?.name ?? 'Page not found') : 'Museum';
  if (view === 'movement') return 'Inside the calibre 3235';
  if (view === 'favorites') return 'Favourites';
  if (view === 'brands') return 'All brands';
  if (view === 'missing') return 'Page not found';
  if (q) return `“${q}”`;
  return brand && `${[brand, family].filter(Boolean).join(' ')} prices`;
}

/** What the browser tab and search engines call a page. The server and the browser both use it, so they agree. */
export function pageTitle(route: Route, model?: Model) {
  const name = nameOf(route, model);
  return name ? `${name} · ${SITE}` : HOME_TITLE;
}
