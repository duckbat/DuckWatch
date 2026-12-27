import references from '../data/catalog/rolex-photos.json';
import type { Model } from './market';

/** Rolex's own photos, cut out, trimmed to the watch and as tall as the watch page shows it on a sharp screen. */
export const ROLEX_PHOTOS =
  'https://media.rolex.com/image/upload/e_trim/q_auto:good/f_webp/c_limit,h_960/v1/catalogue/';

/** Which references have one, by the year of the Rolex catalogue it is in. */
const years = new Map(
  Object.entries<string[]>(references).flatMap(([year, refs]) => refs.map((ref) => [ref, year] as const)),
);

/** The watch with Rolex's photo in place of the small catalog one, when there is one. */
export function withRolexPhoto<T extends Model>(model: T): T {
  const reference = model.reference.toLowerCase();
  const year = model.brand === 'Rolex' && years.get(reference);
  if (!year) return model;
  return { ...model, imageUrl: `${ROLEX_PHOTOS}${year}/upright-c/m${reference}`, imageSource: 'Rolex' };
}
