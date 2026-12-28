import { countries, defaultSources, money } from '../../lib/market';
import type { LiveListing, SourceStatus } from '../state/types';
import type { SourceLine } from '../ui/source-list';

/** Marketplaces where an ad that is still up is still for sale. */
export const classifieds = new Set(['tori', 'finn', 'blocket', 'dba', 'ebay', 'kellotux', 'laatukellot']);

const known = (id: string) => defaultSources.find((s) => s.id === id);
export const sourceName = (id: string) => known(id)?.name || id;

const noAnswer = { blocked: 'Blocked', credentials_required: 'Not connected', error: 'Did not answer' };
/** How many listings a source had for this watch. The link opens its search for the watch, if it has one. */
export function sourceLine({ id, name, status, count, message, searchUrl }: SourceStatus): SourceLine {
  const source = known(id);
  return {
    id,
    name,
    detail: status === 'ok' ? String(count) : noAnswer[status],
    url: searchUrl || source?.url || '',
    title: [source?.country && countries[source.country], message].filter(Boolean).join('. '),
  };
}

/** An offer's item location, or the shop's home country when the offer has none. */
export const offerCountry = (l: LiveListing) =>
  l.country !== 'UNKNOWN' ? l.country : known(l.sourceId)?.country || 'UNKNOWN';

/** The date that counts for a listing, and what happened on it. */
export function listingDate(l: LiveListing) {
  if (l.archived && l.lastSeenAt) return { date: l.lastSeenAt.slice(0, 10), what: 'Last seen' };
  if (l.listedAt) {
    const sold = l.sourceId === 'huuto' || l.status === 'confirmed-sale';
    // Most classifieds only publish when an ad was last changed.
    const updated = classifieds.has(l.sourceId) && l.sourceId !== 'ebay';
    return { date: l.listedAt, what: sold ? 'Ended' : updated ? 'Updated' : 'Listed' };
  }
  // Kellotux marks an ad as sold without a sale date.
  return l.sourceId === 'kellotux' && l.status !== 'asking' ? { date: l.observedAt, what: 'Seen as sold' } : null;
}

/** Its price, marked when it was converted from another currency. */
export const listingPrice = (l: LiveListing | null | undefined) =>
  l ? `${l.originalCurrency ? '≈ ' : ''}${money(l.price, l.currency)}` : '—';
