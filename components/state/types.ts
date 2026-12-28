import type { Model, Observation } from '../../lib/market';

export type LoadState = 'loading' | 'ready' | 'failed';
export type BrandFacet = { brand: string; count: number };
/** A model line in the menu, shown with the photo of its best-covered watch. */
export type ModelLine = { family: string; count: number; model: Model };
export type LiveListing = Observation & {
  title: string;
  collectedAt: string;
  match: 'exact' | 'reference' | 'similar';
  matchDetails?: string;
  history?: { date: string; price: number }[];
  priceChanges?: { date: string; price: number }[];
  identity?: import('../../lib/collectors/core/listing').ListingIdentity;
  canonicalUrl?: string;
  image?: string;
  listedAt?: string;
  archived?: boolean;
  firstSeenAt?: string;
  lastSeenAt?: string;
  originalPrice?: number;
  originalCurrency?: string;
};
export type SourceStatus = {
  id: string;
  name: string;
  status: 'ok' | 'error' | 'credentials_required' | 'blocked';
  count: number;
  message?: string;
  searchUrl?: string;
};
export type LiveResult = {
  modelId: string;
  fetchedAt: string;
  listings: LiveListing[];
  retailOffers?: LiveListing[];
  sources: SourceStatus[];
  threads?: { title: string; url: string; date: string; source: string }[];
  refreshing?: boolean;
  otherSimilar?: number;
};
