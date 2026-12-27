type Price = { price: number; currency: string };

const currencyBySymbol: Record<string, string> = {
  us$: 'USD',
  usd: 'USD',
  '€': 'EUR',
  e: 'EUR',
  eur: 'EUR',
  euro: 'EUR',
  euros: 'EUR',
  euroa: 'EUR',
  '£': 'GBP',
  gbp: 'GBP',
  chf: 'CHF',
  sek: 'SEK',
  nok: 'NOK',
  dkk: 'DKK',
  pln: 'PLN',
  zł: 'PLN',
  zl: 'PLN',
  złotych: 'PLN',
};

/** Whole words in any alphabet: `\b` treats ł, ö or é as the end of a word. */
const words = (...patterns: string[]) => `(?<!\\p{L})(?:${patterns.join('|')})(?!\\p{L})`;
const NUMBER =
  '(?<!\\d|\\d[.,]|\\d\\s[.,]\\s?)(\\d{1,3}(?:[,.\\u00a0\\u202f ]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?!\\d)';
const THOUSANDS = '(\\s?(?:k|tys\\.?)(?!\\p{L}))?';
const LABEL =
  'price|asking|hinta|hintapyynt[öi]|hintatoive|hp|h\\.p|pyyntö|myydään|pris|prisidé|precio|pido|prix|cena|preis|festpreis|vb|vhb';

const AMOUNTS = new RegExp(
  [
    // "$8,500", "EUR 7900"
    `(?<![\\p{L}\\d])(us\\$|[€£]|(?:usd|euro?|gbp|chf|sek|nok|dkk|pln|kr)(?!\\p{L})\\.?)\\s?${NUMBER}${THOUSANDS}`,
    `(\\$)\\s?${NUMBER}${THOUSANDS}`,
    // "7.900€", "7 500 €", "7500e", "45 000 kr", "5000:-"
    `${NUMBER}${THOUSANDS}\\s?(€|£|(?:e|eur|euros?|euroa|usd|gbp|chf|sek|nok|dkk|pln|zł|zl|złotych|kr)(?!\\p{L})\\.?|:-|,-)(?!\\d)`,
    // "hinta 7500", "cena: 44 tys": the forum's own currency
    `(?<=(?<!\\p{L})(?:${LABEL})\\.?\\s*[:=-]?\\s*)${NUMBER}${THOUSANDS}`,
  ].join('|'),
  'giu',
);

const SHIPPING =
  'shipping|postage|env[ií]os?|gastos|port(?:es)?|livraison|envoi|fdpi?n?|frais|versand|wysy[lł]k\\p{L}*|przesy[lł]k\\p{L}*|frakt|toimitus|postitus';
/** "Including shipping", "envío incluido", "no trades": these say nothing about the amount next to them. */
const NEUTRAL = new RegExp(
  `(?:incl\\p{L}*|inkl\\p{L}*|with|free|con|avec|mit|z)\\.?\\s+(?:${SHIPPING})|(?:${SHIPPING})(?:\\s+\\p{L}+)?\\s+(?:in[ck]l\\p{L}*|compris\\p{L}*|w cenie|gratis|free)|(?:no|not? interested in|sin|pas d'|keine?n?)\\s*(?:trades?|cambios?|[ée]changes?|tausch)|\\([^)]*\\)`,
  'giu',
);
/** Names the asking price itself. */
const ASKING = new RegExp(words('price was', LABEL, 'ask', 'reduced to', 'now', 'ahora', 'forum', 'foro'), 'giu');
/** Offers the watch for an amount without calling it the price. */
const OFFERED = new RegExp(
  words(
    'sell(?:ing)?|for sale|offer(?:ed|ing)?|(?:would|i.?d) like',
    'vendo|a la venta|dejo|ofrezco|pongo',
    'vends?|propose|demande|s[ée]pare',
    'h[äa]tte gerne?|f[üu]r|verkaufe',
    'sprzedam|oddam',
    'myyn|hinnaksi|hintaan|pyyd[äa]n|kaupalla|selges|selger|s[äa]ljes|s[äa]ljer|s[æa]lges',
  ),
  'iu',
);
const OFFERED_AFTER = new RegExp(
  `^[\\s,.(-]*(?:shipped|delivered|net(?!\\p{L})|to your door|obo|or best|firm|f2f|nouto|sis\\.|puesto en|n[ée]gociable|do negocjacji|(?:incl|inkl)\\p{L}*|free|(?:\\+|plus|with)\\s*(?:\\p{L}+\\s+)?(?:${SHIPPING}))(?!\\p{L})`,
  'iu',
);
/** Makes the next amount something other than what the seller asks: shipping, service, retail, past or trade value. */
const OTHER_AMOUNT = new RegExp(
  words(
    SHIPPING,
    'insurance|seguro|assurance|ubezpiecz\\p{L}*',
    'certifica\\p{L}*|service|servicing|servis|serwis\\p{L}*|revisi[oó]n\\p{L}*|revisad[oa]|r[ée]vision|overhaul|huol\\p{L}*',
    'factura de|facture de|invoice (?:of|for)|rechnung über',
    'retail|msrp|rrp|list price|listenpreis|neupreis|np|lp|uvp|ovh|svh|ohje?hinta|nypris|pvp|pvr|p\\.v\\.p|tarif\\p{L}*',
    'precio (?:oficial|original|nuevo)|tienda|concesionario|boutique|prix (?:neuf|public|catalogue)|magasin',
    'cena (?:katalogow\\p{L}*|sklepow\\p{L}*|salonow\\p{L}*|nowego)|salon\\p{L}*',
    'paid|bought|purchased|costs?|compr[éo]|compra(?:do|da)?|cost[óo]|pagu[eé]|pay[ée]e?|achet[ée]e?|co[ûu]t\\p{L}*',
    'kupi[łl]\\p{L}*|kosztowa\\p{L}*|gekostet|gekauft|bezahlt|ostettu',
    'worth|valued?|valorad\\p{L}*|valor|valeur|wert|wart\\p{L}*|trades?|swap|cambios?|[ée]changes?|tausch|zamian\\p{L}*|byttepris',
    'discount|descuento|rabais|remise de|rabatt?|zni[żz]k\\p{L}*|save',
    '(?:reduced|down|dropped|drop) (?:by|from|of)|was|fue|era|antes|au lieu d\\p{L}*|instead of|statt|zamiast|originally|previously',
    'from|over|a partir de|desde|encima|m[áa]s de|ab|od|halvin|cheapest',
    'extra|additional|adicional\\p{L}*|suppl[ée]ment\\p{L}*|deposit|fees?|acompte|fianza|adds?|customs|duty|aduana\\p{L}*|douane',
  ),
  'giu',
);
const OTHER_AFTER = new RegExp(
  `^[\\s(]*(?:(?:de|for|of|en|in|za|für)\\s+)?${words(
    SHIPPING,
    'extra|additional|adicional\\p{L}*|off|discount|descuento|de remise|fees?|deposit|more|m[áa]s',
    'retail|msrp|pvp|neupreis|uvp|trade|service|revisi[oó]n|r[ée]vision',
  )}`,
  'iu',
);

function toNumber(raw: string) {
  const [, whole, decimals] = raw.match(/^(.*?)(?:[.,](\d{1,2}))?$/)!;
  return Number(`${whole.replace(/\D/g, '')}.${decimals || 0}`);
}

/** "$" is a US dollar unless another one is named next to it ("AU$900", "$900 CAD"); unsupported ones give nothing. */
function dollar(before: string, after: string): string | undefined {
  const other =
    before.match(/(?<![a-z])(ca?|au?|hk|sg?|nz|(?:cad|aud|hkd|sgd|nzd)\s?)$/i)?.[1] ||
    after.match(/^\s?(cad|aud|hkd|sgd|nzd)\b/i)?.[1];
  return other ? { c: 'CAD', a: 'AUD', h: 'HKD', s: 'SGD' }[other[0].toLowerCase()] : 'USD';
}

const lastEnd = (text: string, re: RegExp) => {
  const m = [...text.matchAll(re)].at(-1);
  return m ? m.index + m[0].length : -1;
};

type Offer = Price & { labelled: boolean };

/**
 * The asking price, or null when the text gives none or cannot be read safely. Prices next to each other
 * ("2850€ 2650€") are a price drop and the lowest counts; different prices apart from each other are several watches,
 * which are not chosen between. In `prose` an amount only counts when the seller offers the watch for it.
 */
function askingPrice(text: string, fallbackCurrency: string | undefined, prose: boolean): Price | null {
  const offers: Offer[][] = [];
  let previousEnd = 0,
    previousCounted = false;
  for (const m of text.matchAll(AMOUNTS)) {
    const [, sign1, n1, k1, usd, n2, k2, n3, k3, sign3, n4, k4] = m;
    const start = m.index,
      end = start + m[0].length,
      between = text.slice(previousEnd, start);
    // Only words of the same sentence, after the previous amount, describe this one.
    const before = text
      .slice(Math.max(previousEnd, start - 80), start)
      .split(/[\n;|!?]|\.\s/)
      .at(-1)!
      .replace(NEUTRAL, ' ');
    const after = text.slice(end, end + 40).split('\n')[0];
    const dropped = previousCounted && !/[\p{L}\d]/u.test(between.replace(NEUTRAL, ' '));
    previousEnd = end;
    previousCounted = false;

    const sign = (sign1 ?? sign3 ?? '').toLowerCase().replace(/\.$/, '');
    const currency = usd ? dollar(text.slice(Math.max(0, start - 4), start), after) : currencyBySymbol[sign];
    const price = toNumber(n1 ?? n2 ?? n3 ?? n4) * ((k1 ?? k2 ?? k3 ?? k4) ? 1000 : 1);
    const offer = { price, currency: currency ?? (usd ? '' : (fallbackCurrency ?? '')) };
    if (!offer.currency || !Number.isFinite(price) || price < 50 || price > 5_000_000) continue;

    const asking = lastEnd(before, ASKING),
      other = lastEnd(before, OTHER_AMOUNT);
    if (!dropped && (other > asking || OTHER_AFTER.test(after.replace(NEUTRAL, ' ')))) continue;
    const alone = !/[\p{L}\d]/u.test(before + after);
    if (prose && !dropped && asking < 0 && !alone && !OFFERED.test(before) && !OFFERED_AFTER.test(after)) continue;
    previousCounted = true;
    if (dropped) offers.at(-1)!.push({ ...offer, labelled: offers.at(-1)![0].labelled });
    else offers.push([{ ...offer, labelled: asking >= 0 }]);
  }
  const labelled = offers.filter(([first]) => first.labelled),
    pool = labelled.length ? labelled : offers;
  if (!pool.length) return null;
  const { currency } = pool[0][0];
  const prices = pool
    .map((group) => group.filter((o) => o.currency === currency).map((o) => o.price))
    .filter((group) => group.length)
    .map((group) => Math.min(...group));
  return new Set(prices).size === 1 ? { price: prices[0], currency } : null;
}

/**
 * The price in a listing title or a short text: "$8,500", "8.500€", "EUR 7900", "£6k". The fallback currency also
 * reads "45 000 kr", "5000:-" and "hinta 7500".
 */
export const extractPrice = (text: string, fallbackCurrency?: string) => askingPrice(text, fallbackCurrency, false);

/** The asking price of a forum post: the title's, or else the one the seller names in the post. */
export const postPrice = (title: string, body: string, fallbackCurrency?: string) =>
  extractPrice(title, fallbackCurrency) || askingPrice(body, fallbackCurrency, true);
