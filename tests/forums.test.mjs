// Forum sale threads: which amount is the price, which watch is sold, and how threads are archived and opened.
// Titles and texts follow real posts, without names or contact details.
import assert from 'node:assert/strict';
import { testD1 } from './helpers/d1.mjs';
import { lib, workers } from './helpers/lib.mjs';

const { postPrice, extractPrice, parseForumRss, parseForumPost, matchForumItems, classifyMatch, FORUM_FEEDS } =
  await lib('collectors');
const { defaultSources } = await lib('market');
const price = (body, currency, title = '') => {
  const p = postPrice(title, body, currency);
  return p && `${p.price} ${p.currency}`;
};

// The asking price, in each forum's language and number format.
for (const [body, currency, expected] of [
  ['Price: $17,450 - Shipped 2 Day Air !\nShipping: International Shipping adds $150.', undefined, '17450 USD'],
  ['Payment: Paypal is an additional 3.5%.\nPrice : $1,200 or best offer', undefined, '1200 USD'],
  ['No trades. $485 to your door (USA)', undefined, '485 USD'],
  ['Asking $3,500 AUD shipped', undefined, '3500 AUD'],
  ['Price is $1000 via PayPal', undefined, '1000 USD'],
  ['Envío asegurado incluido 24h Precio Foro 5.995€', 'EUR', '5995 EUR'],
  ['Precio (o valor de cambio): 3.950 euros ¿Envío incluido? (s/n): S', 'EUR', '3950 EUR'],
  ['Ponemos a la venta este reloj en 11.995 €, envío urgente y asegurado', 'EUR', '11995 EUR'],
  ['Su PVP oficial es de 5.150 € y lo dejo en 2.250 €, casi un 60 %', 'EUR', '2250 EUR'],
  ['Precio pvp: 2.710€ Precio Foro: 1.295€', 'EUR', '1295 EUR'],
  ['Prix de vente : 1960€ remise en main propre sur Bordeaux', 'EUR', '1960 EUR'],
  ['je vous la propose à 250€ au lieu des 490€', 'EUR', '250 EUR'],
  ['Cena katalogowa zegarka: 10 100 PLN\nMoja cena: 4 900 PLN', 'PLN', '4900 PLN'],
  ['Cena 44tys Odbiór osobisty', 'PLN', '44000 PLN'],
  ['Cena 2300 z wysyłką w cenie.', 'PLN', '2300 PLN'],
  ['Ich hätte gerne € 295,- inklusive DHL versichert', 'EUR', '295 EUR'],
  ['Oikein sopiva 39mm koko. Hinta 1920,00€', 'EUR', '1920 EUR'],
  ['Kello nähtävillä Helsingissä. Hintapyynti: 2300€', 'EUR', '2300 EUR'],
  ['Huollettu juuri (935€), kuitti löytyy. Hp 2550€. Kaupat kasvotusten', 'EUR', '2550 EUR'],
  // A price drop: the crossed-out price stands next to the new one.
  ['Prix: 2850€ 2650€', 'EUR', '2650 EUR'],
  ['Prix 1850€ port inclus 1700€ livrée', 'EUR', '1700 EUR'],
  ['Cena: 500zl 480zł + koszt przesyłki', 'PLN', '480 PLN'],
])
  assert.equal(price(body, currency), expected, body);

// Amounts that are not the asking price give no price at all.
for (const [body, currency] of [
  ['contraté el certificado de autenticidad opcional por 250€ adicionales', 'EUR'],
  ['se adjunta factura de 800€, comprado en Rabat', 'EUR'],
  ['El precio en tienda es de 4.370€.', 'EUR'],
  ['Su precio fue de 777€', 'EUR'],
  ['lo más barato que se encuentra es a partir de 1500€', 'EUR'],
  ['Solo esta intervención superó los 150 €', 'EUR'],
  ['Precio: 9 . 800 €', 'EUR'],
  ['Veil nypris i 2022 var 396.000kr', 'NOK'],
  ['Byttepris: 7500,-', 'NOK'],
  ['Bracelet alone was £80', undefined],
  // Two watches in one thread: neither price is certain.
  ['Oris, cena: 7500 zł\nFortis, cena: 5200 zł', 'PLN'],
])
  assert.equal(price(body, currency), null, body);
assert.deepEqual(extractPrice('Rolex Datejust 126200, 7 500 €'), { price: 7500, currency: 'EUR' });
assert.equal(price('Prix : 300€', 'EUR', '[Vends] Cartier Tank Must XL - 4 100€'), '4100 EUR');

// Feeds of the three kinds of forum software.
const item = (link, title, body, date = 'Sat, 26 Dec 2026 10:00:00 +0000') =>
  `<item><title>${title}</title><link>${link}</link>${body}<pubDate>${date}</pubDate></item>`;
const rss = (...items) => `<rss><channel>${items.join('')}</channel></rss>`;
const [xenforo] = parseForumRss(
  rss(
    item(
      'https://relojes-especiales.com/threads/r%C3%B3lex-126622.606024/',
      'ROLEX Yacht Master 40 126622',
      '<content:encoded><![CDATA[<div class="bbWrapper">Ref. 126622<br />Precio: 11.995 €</div>]]></content:encoded>',
    ),
  ),
  'relojes-especiales.com',
);
assert.deepEqual([xenforo.id, xenforo.text], ['606024', 'Ref. 126622\nPrecio: 11.995 €']);
const [forumactif] = parseForumRss(
  rss(
    item(
      'https://forumamontres.forumactif.com/t289741-vends-tank-must',
      '[Vends] Cartier Tank Must XL',
      '<description>Très peu d&amp;#8217;usage&lt;br&gt;Prix : 4 100 €</description>',
    ),
  ),
  'forumamontres.forumactif.com',
);
assert.deepEqual([forumactif.id, forumactif.text], ['289741', 'Très peu d’usage\nPrix : 4 100 €']);
const [invision] = parseForumRss(
  rss(
    item(
      'https://zegarkiclub.pl/forum/topic/226398-iwc-pilot/',
      'IWC Pilot Chronograph IW388101',
      '<description><![CDATA[<p>Pełny komplet.</p><p>Cena 24500 zł</p>]]></description>',
    ),
  ),
  'zegarkiclub.pl',
);
assert.deepEqual([invision.id, invision.text], ['226398', 'Pełny komplet.\nCena 24500 zł']);
for (const f of FORUM_FEEDS)
  assert(
    f.sections.every((s) => new URL(s.url).hostname === f.host) && defaultSources.some((s) => s.id === f.id),
    f.id,
  );

// Which watch is sold.
const now = new Date('2026-12-26T12:00:00Z');
const thread = (title, text, extra = {}) => ({
  id: '1',
  title,
  text,
  url: 'https://x.test/1',
  date: '2026-12-20',
  ...extra,
});
const match = (model, it, feed = {}) => matchForumItems([it], model, 'relojesespeciales', feed, now)[0];
const sub = {
  id: 'sub',
  brand: 'Rolex',
  name: 'Submariner No-Date 41',
  family: 'Submariner',
  reference: '124060-0001',
};
const hulk = { id: 'hulk', brand: 'Rolex', name: 'Submariner Date', family: 'Submariner', reference: '116610LV' };
const gmt = { id: 'gmt', brand: 'Rolex', name: 'GMT-Master II', family: 'GMT-Master II', reference: '126710BLRO-0001' };
assert.equal(match(sub, thread('Rolex Submariner 124060', 'Precio: 9.000 euros'), { currency: 'EUR' }).price, 9000);
assert.equal(match(hulk, thread('Rolex Submariner HULK', 'Ref 116610LV. Precio: 18.500€')).match, 'exact');
assert.equal(match(hulk, thread('Rolex Submariner 116610 LV', 'Ref 116610LV. Precio: 18.500€')).match, 'exact');
assert.equal(
  match(sub, thread('Tudor Black Bay 58 79030N', 'Asking $3,000. Would trade for a Rolex 124060')),
  undefined,
);
assert.equal(match(sub, thread('Rolex Submariner 14060M', 'Smaller than the 124060. Asking $8,000')).match, 'similar');
assert.equal(match(gmt, thread('Rolex Sky-Dweller', 'I already own a Rolex 126710BLRO. Asking $15,000')), undefined);
for (const wanted of ['Compro Rolex 124060', '[Recherche] Rolex 124060', 'Kupię Rolex 124060'])
  assert.equal(classifyMatch(wanted, sub), null, wanted);
for (const part of ['[Vends] Boîte Rolex 124060', 'Correa Rolex 124060', 'Sprzedam bransoletę Rolex 124060'])
  assert.equal(classifyMatch(part, sub), null, part);
for (const sold of ['VENDIDO Rolex 124060 9.000€', '[Vendue] Rolex 124060 9.000€', 'Sprzedane Rolex 124060 9.000€'])
  assert.equal(match(sub, thread(sold, '')).status, 'sold-asking', sold);
assert.equal(match(sub, thread('[Vends] Rolex 124060 neuve 9.000€', '')).condition, 'new');
assert.equal(match(sub, thread('[Vends] Rolex 124060 comme neuve 9.000€', '')).condition, 'unknown');
assert.equal(match(sub, thread('Rolex 124060 $9,000', 'Ships to the USA, located in Greece')).country, 'UNKNOWN');
assert.equal(match(sub, thread('Rolex 124060 $9,000', 'Location of Watch: USA')).country, 'US');
assert.equal(match(sub, thread('Rolex 124060 $9,000', '', { dealer: true })).sellerType, 'dealer');
// Without activity for two months a thread is a past asking price, not a watch for sale.
assert.equal(match(sub, thread('Rolex 124060 $9,000', '')).archived, undefined);
assert.equal(match(sub, thread('Rolex 124060 $9,000', '', { date: '2026-10-01' })).archived, true);
const { mergeListings } = await lib('market-archive/listings');
const old = match(sub, thread('Rolex 124060 $9,000', '', { date: '2026-10-01' }));
const [first] = mergeListings([], [old], now.toISOString());
assert.deepEqual([first.archived, first.lastSeenAt], [true, '2026-10-01']);
assert.deepEqual(mergeListings([first], [{ ...old, collectedAt: 'later' }], '2026-12-27T12:00:00Z'), [first]);

// The archive: a price the feed cuts off comes from the thread, which is opened once per activity.
const { env } = await workers();
const { sqlite, binding } = testD1();
env.DB = binding;
const { forumArchive } = await lib('market-archive/forum-feeds');
const omega = { ...FORUM_FEEDS.find((f) => f.id === 'omegaforums'), opensThreads: true };
const day = (ago) => new Date(Date.now() - ago * 86_400_000).toUTCString();
const cut = (id, title, date) =>
  item(
    `https://omegaforums.net/threads/rolex.${id}/`,
    title,
    '<content:encoded><![CDATA[Payment: Listed Price is for... Read more]]></content:encoded>',
    date,
  );
let date = day(3),
  asked = [];
const page = '<article><div class="bbWrapper">Rolex<br>Price: $9,100 - Shipped<br>Location: USA</div></article>';
globalThis.fetch = async (url) => {
  asked.push(String(url));
  if (/watches-for-sale/.test(url)) return new Response(rss(cut(1, 'Rolex Submariner 124060', date)));
  if (/private-watch-sales/.test(url))
    return new Response(rss(cut(2, 'Rolex Submariner 124060 (gone)', date), cut(3, 'Tudor Black Bay 79030N', date)));
  return /\.1\/$/.test(url) ? new Response(page) : new Response('', { status: 404 });
};
const read = async () => {
  asked = [];
  const { items, error } = await forumArchive(omega, sub);
  assert.equal(error, undefined);
  return {
    opened: asked.filter((u) => u.includes('/threads/')).length,
    listings: matchForumItems(items, sub, 'omegaforums', omega),
  };
};
const nextRead = () => sqlite.exec("DELETE FROM records WHERE kind LIKE 'feed-check:%'");
let result = await read();
assert.equal(result.opened, 2);
assert.deepEqual(
  result.listings.map((l) => [l.price, l.currency, l.country, l.sellerType]),
  [[9100, 'USD', 'US', 'dealer']],
);
assert.equal(asked.length, 4, 'two sections and two threads, not the Tudor one');
// Read again within 30 minutes: nothing is asked. After it, the feed is, but not threads without new activity.
result = await read();
assert.deepEqual([asked.length, result.listings.length], [0, 1]);
nextRead();
result = await read();
assert.deepEqual([result.opened, result.listings.length], [0, 1]);
date = day(1);
nextRead();
assert.equal((await read()).opened, 2);
// The post itself, with whatever contact details it has, is not stored.
assert(!sqlite.prepare('SELECT group_concat(payload) p FROM records').get().p.includes('Shipped'));
assert.throws(() => parseForumPost('<html>login</html>', xenforo), /did not contain a post/);

console.log('Forum checks passed: asking prices only, the watch that is sold, and threads opened once.');
