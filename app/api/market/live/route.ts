import { z } from 'zod';
import { getDb } from '../../../../db';
import { findCatalogModel } from '../../../../lib/catalog';
import { MARKET_OWNER, similarListings, watchMarket } from '../../../../lib/market-archive/watch-market';
import { takeRateSlot, visitorKey } from '../../../../lib/server/rate-limit';
import { jsonError, RequestError } from '../../../../lib/server/request';

const schema = z.object({
  modelId: z.string().min(1).max(160),
  similar: z.enum(['0', '1']).default('0'),
});
/** Collections one visitor (IP address) can start per minute; stored prices are not limited. */
const COLLECTIONS_PER_MINUTE = 4;
/** And all visitors together, so many addresses at once cannot spend the eBay budget or get us blocked by sources. */
const ALL_COLLECTIONS_PER_MINUTE = 20;
const noStore = { 'Cache-Control': 'no-store' };

export async function GET(req: Request) {
  const input = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!input.success) return jsonError(400, 'Invalid watch.');
  const model = findCatalogModel(input.data.modelId);
  if (!model) return jsonError(404, 'Watch model not found.');
  if (input.data.similar === '1')
    return Response.json({ listings: await similarListings(model, MARKET_OWNER) }, { headers: noStore });
  try {
    const data = await watchMarket(model, MARKET_OWNER, false, {
      revalidateInBackground: true,
      beforeCollect: async () => {
        const db = getDb(),
          visitor = `ip:${visitorKey(req.headers.get('cf-connecting-ip'))}`;
        // The visitor's own limit first: refused requests must not use up everyone's slots.
        const allowed =
          (await takeRateSlot(db, visitor, 'live', COLLECTIONS_PER_MINUTE)) &&
          (await takeRateSlot(db, 'everyone', 'live', ALL_COLLECTIONS_PER_MINUTE));
        if (!allowed) throw new RequestError(429, 'Too many price checks. Wait a minute and try again.');
      },
    });
    return Response.json(data, { headers: noStore });
  } catch (e) {
    if (e instanceof RequestError) return jsonError(e.status, e.message, { 'Retry-After': '60' });
    return jsonError(503, 'Could not refresh listings. Please retry shortly.');
  }
}
