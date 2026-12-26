import type { Model } from '../../../market';
import { collectedPrice, type LiveListing } from '../../core/listing';
import { baseReference, compact } from '../../matching/reference';
import { classifyIdentity } from '../../matching/structured';

export type Dealer = { sourceId: string; country: string; currency: string };
export type DealerItem = { title: string; brand: string; price: number; url: string; image?: string };
export type DealerStock = { listings: LiveListing[]; retailOffers: LiveListing[] };

/** Asian dealers state the condition in the title. "Excellent/Mint Condition" describes a worn watch. */
const condition = (title: string) =>
  /\b(brand new|unused|unworn)\b/i.test(title)
    ? 'new'
    : /\b(pre-?owned|used|condition)\b/i.test(title)
      ? 'used'
      : 'unknown';

/**
 * A dealer's in-stock watches that name the model's reference in their title. Unworn watches are new-watch offers and
 * stay out of the used-market price.
 */
export function dealerStock(items: DealerItem[], model: Model, dealer: Dealer, now: Date): DealerStock {
  const out: DealerStock = { listings: [], retailOffers: [] };
  const base = compact(baseReference(model.reference));
  for (const { title, brand, price, url, image } of items) {
    const reference = (title.replace(/\bref\./gi, ' ').match(/[a-z0-9]+(?:[./-][a-z0-9]+)*/gi) || []).find(
      (t) => compact(baseReference(t)) === base,
    );
    if (!reference) continue;
    const identity = { brand, reference };
    const match = classifyIdentity(title, model, identity);
    if (!match) continue;
    const candidate = collectedPrice.safeParse({
      ...dealer,
      modelId: model.id,
      price,
      status: 'asking',
      observedAt: now.toISOString().slice(0, 10),
      condition: condition(title),
      sellerType: 'dealer',
      contents: 'unknown',
      url,
      title: title.slice(0, 500),
      collectedAt: now.toISOString(),
    });
    if (candidate.success)
      (candidate.data.condition === 'new' ? out.retailOffers : out.listings).push({
        ...candidate.data,
        match,
        identity,
        image,
      });
  }
  return out;
}
