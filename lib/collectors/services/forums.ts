import type { Model } from '../../market';
import { CollectorError } from '../core/errors';
import { collectedPrice, type LiveListing, type MatchKind } from '../core/listing';
import { postPrice } from '../core/price';
import { decodeEntities } from '../core/text';
import { classifyMatch, similarMatch } from '../matching/classify';
import { soldWord } from '../matching/keywords';
import { compact } from '../matching/reference';

/** One sale thread from a forum's public RSS feed. `date` is its last activity on XenForo forums. */
export type ForumItem = {
  id: string;
  title: string;
  url: string;
  date: string;
  text: string;
  /** Posted in a section for shops. */
  dealer?: boolean;
  /** What the opened thread added to a feed text that is cut off, and the thread's `date` when it was opened. */
  post?: { date: string; price?: number; currency?: string; inUs?: boolean };
};

/** An RSS element's HTML: either CDATA or escaped. */
function rssField(item: string, name: string) {
  const raw = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '';
  return raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)?.[1] ?? decodeEntities(raw);
}

const plainText = (html: string) =>
  decodeEntities(html.replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();

/** Thread addresses: XenForo `/threads/title.123/`, Forumactif `/t123-title`, Invision `/forum/topic/123-title/`. */
const threadId = (path: string) =>
  path
    .match(/^(?:\/forum)?\/threads\/[^/]*\.(\d+)\/?$|^\/t(\d+)-[^/]*$|^\/forum\/topic\/(\d+)-[^/]*\/$/)
    ?.slice(1)
    .find(Boolean);

export function parseForumRss(xml: string, host = 'www.watchuseek.com'): ForumItem[] {
  if (!/<rss[\s>]/.test(xml)) throw new CollectorError('layout_changed', 'The forum did not return an RSS feed.');
  const out: ForumItem[] = [];
  for (const item of (xml.match(/<item>[\s\S]*?<\/item>/g) || []).slice(0, 100)) {
    const title = plainText(rssField(item, 'title')).replace(/\s+/g, ' ');
    let u: URL;
    try {
      u = new URL(rssField(item, 'link').trim());
    } catch {
      continue;
    }
    const id = threadId(u.pathname),
      when = new Date(rssField(item, 'pubDate'));
    if (!title || u.protocol !== 'https:' || u.hostname !== host || !id || !Number.isFinite(+when)) continue;
    out.push({
      id,
      title: title.slice(0, 300),
      url: u.origin + u.pathname,
      date: when.toISOString().slice(0, 10),
      text: plainText(rssField(item, 'content:encoded') || rssField(item, 'description')).slice(0, 4000),
    });
  }
  return out;
}

const inUs = (text: string) =>
  /\bconus\b|\b(?:location|located|based|ships? from)\b[^\n.]{0,30}\b(?:usa?|united states)\b/i.test(text);

/** The price and seller's country in an opened thread's first post. The post itself is not kept. */
export function parseForumPost(html: string, item: ForumItem, fallbackCurrency?: string): ForumItem['post'] {
  const body = html.match(/<div class="bbWrapper">([\s\S]*?)(?:<div class="js-selectToQuoteEnd|<\/article>)/)?.[1];
  if (!body) throw new CollectorError('layout_changed', 'The forum thread did not contain a post.');
  const text = plainText(body);
  return {
    date: item.date,
    ...postPrice(item.title, text, fallbackCurrency),
    ...(inUs(text) ? { inUs: true } : {}),
  };
}

const CODES = /[a-z0-9]+(?:[.\-/][a-z0-9]+)*/gi;
/** "126200", "PAM01392", "310.30.42.50", but not "39mm", "2022" or "10/2024". */
const isReference = (code: string) =>
  /\d[\d.\-/]{2,}\d/.test(code) && !/^(?:\d{1,2}[.\-/]){0,2}(?:19|20)\d\d$/.test(code);
const referenceKey = (code: string) => compact(code).replace(/^ref(?:erence)?/, '');

/**
 * Which watch a thread sells. The title has to name its reference, or its brand and model line with the reference in
 * the post. Other watches in the post (wanted in trade, compared with, also owned) are not for sale.
 */
function forumMatch(it: ForumItem, model: Model & { family?: string }): MatchKind | null {
  const title = it.title.replace(/[$€£]\s?\d[\d.,]*|\d[\d.,]*\s?(?:€|£|eur|usd|pln|zł|:-|,-)(?!\d)/gi, ' ');
  const named = (title.match(CODES) || []).filter(isReference).map(referenceKey);
  if (!named.length && !similarMatch(title, model)) return null;
  const text = it.text
    .split(/\n|[.!?](?=\s)/)
    .filter((s) => !/trade|swap|\bcambi|exchange|[ée]change|zamian|wymian|tausch|bytte|vaihd|vaihto/i.test(s))
    .join('\n')
    .replace(CODES, (code) => {
      const key = referenceKey(code);
      return !named.length || !isReference(code) || named.some((n) => key.startsWith(n) || n.startsWith(key))
        ? code
        : ' ';
    });
  return classifyMatch(it.title, model, text);
}

const feedPrice = (it: ForumItem, currency?: string) => postPrice(it.title, it.text, currency);
const askedPrice = (it: ForumItem, currency?: string) =>
  feedPrice(it, currency) ??
  (it.post?.price && it.post.currency ? { price: it.post.price, currency: it.post.currency } : null);

/** Forums rarely close a thread when the watch is sold, so one without activity for this long is not "for sale". */
const FOR_SALE_DAYS = 60;
const isNew =
  /(?<!(?:like|as|comme|état|como|casi|quasi|wie|jak)[ -])\b(?:new|unworn|bnib|neuf|neuve|nuevo|a estrenar|neu|ungetragen|nowy)\b(?! (?:price|strap|bracelet|crystal|bezel))/i;

/** Forum threads that sell this watch at a price the seller states. */
export function matchForumItems(
  items: ForumItem[],
  model: Model & { family?: string },
  sourceId: string,
  local: { country?: string; currency?: string } = {},
  now = new Date(),
): LiveListing[] {
  const result: LiveListing[] = [];
  const forSaleSince = new Date(+now - FOR_SALE_DAYS * 86_400_000).toISOString().slice(0, 10);
  for (const it of items) {
    const match = forumMatch(it, model);
    if (!match) continue;
    const priced = askedPrice(it, local.currency);
    if (!priced) continue;
    const c = collectedPrice.safeParse({
      modelId: model.id,
      sourceId,
      country: local.country || (it.post?.inUs || inUs(`${it.title}\n${it.text}`) ? 'US' : 'UNKNOWN'),
      currency: priced.currency,
      price: priced.price,
      status: soldWord.test(it.title) ? 'sold-asking' : 'asking',
      observedAt: it.date,
      condition: isNew.test(it.title) ? 'new' : 'unknown',
      sellerType: it.dealer || /\b(dealer|sponsor)\b/i.test(it.text) ? 'dealer' : 'private',
      contents: 'unknown',
      url: it.url,
      title: it.title,
      collectedAt: now.toISOString(),
    });
    if (c.success && !result.some((r) => r.url === c.data.url))
      result.push({ ...c.data, match, listedAt: it.date, ...(it.date < forSaleSince ? { archived: true } : {}) });
  }
  return result;
}

const sells = (it: ForumItem, model: Model) => ['exact', 'reference'].includes(forumMatch(it, model) ?? '');

/** Threads naming this exact reference without a readable price (shown as links only). */
export const forumItemsNeedingPost = (items: ForumItem[], model: Model, currency?: string): ForumItem[] =>
  items.filter((it) => !askedPrice(it, currency) && sells(it, model));

/** Threads whose price the feed cuts off, not opened since their last activity; newest first. */
export const forumItemsToOpen = (items: ForumItem[], model: Model, currency?: string): ForumItem[] =>
  items
    .filter((it) => it.post?.date !== it.date && !feedPrice(it, currency) && sells(it, model))
    .sort((a, b) => b.date.localeCompare(a.date));

export type ForumFeed = {
  id: string;
  name: string;
  host: string;
  /** Prefix of the archived threads' row ids. */
  prefix: string;
  sections: { url: string; dealer?: boolean }[];
  country?: string;
  /** Reads amounts without a currency ("Precio 7500"); left out for forums where sellers use several. */
  currency?: string;
  /** The feed cuts posts at ~500 characters, often before the price, and the forum lets anyone open its threads. */
  opensThreads?: boolean;
};

/**
 * Public sale-section RSS feeds, archived every 30 minutes at most (Tidssonen asks for 60 s between requests,
 * Klocksnack 5 s). Threads of WatchUSeek, Omega Forums, Relojes Especiales and Uhrforum are behind a bot check: feed only.
 */
export const FORUM_FEEDS: ForumFeed[] = [
  {
    id: 'watchuseek',
    name: 'WatchUSeek',
    host: 'www.watchuseek.com',
    prefix: 'wus',
    sections: [{ url: 'https://www.watchuseek.com/forums/watches-private-sellers-and-sponsors.29/index.rss' }],
  },
  {
    id: 'omegaforums',
    name: 'Omega Forums',
    host: 'omegaforums.net',
    prefix: 'of',
    sections: [
      { url: 'https://omegaforums.net/forums/private-watch-sales/index.rss' },
      { url: 'https://omegaforums.net/forums/watches-for-sale/index.rss', dealer: true },
    ],
  },
  {
    id: 'relojesespeciales',
    name: 'Relojes Especiales',
    host: 'relojes-especiales.com',
    prefix: 're',
    // By asking price: 201–1000 €, 1001–4000 € and above.
    sections: [
      {
        url: 'https://relojes-especiales.com/foros/foro-compraventa-relojes-fcvr-entre-201%E2%82%AC-y-1000%E2%82%AC.137/index.rss',
      },
      {
        url: 'https://relojes-especiales.com/foros/foro-compraventa-relojes-fcvr-entre-1001%E2%82%AC-y-4000%E2%82%AC.3/index.rss',
      },
      {
        url: 'https://relojes-especiales.com/foros/foro-compraventa-relojes-fcvr-de-4001%E2%82%AC-en-adelante.189/index.rss',
      },
    ],
    country: 'ES',
    currency: 'EUR',
  },
  {
    id: 'forumamontres',
    name: 'ForumAMontres',
    host: 'forumamontres.forumactif.com',
    prefix: 'fam',
    sections: [{ url: 'https://forumamontres.forumactif.com/feed/?f=34' }],
    country: 'FR',
    currency: 'EUR',
  },
  {
    id: 'uhrforum',
    name: 'Uhrforum',
    host: 'uhrforum.de',
    prefix: 'uf',
    sections: [{ url: 'https://uhrforum.de/forums/angebote.11/index.rss' }],
    country: 'DE',
    currency: 'EUR',
  },
  {
    id: 'zegarkiclub',
    name: 'KMZiZ',
    host: 'zegarkiclub.pl',
    prefix: 'kmz',
    sections: [{ url: 'https://zegarkiclub.pl/forum/forum/116-sprzedam.xml/' }],
    country: 'PL',
    currency: 'PLN',
  },
  {
    id: 'kellofoorumi',
    name: 'Kellofoorumi',
    host: 'kellofoorumi.fi',
    prefix: 'kf',
    sections: [{ url: 'https://kellofoorumi.fi/forums/yksityisten-ilmoitukset.8/index.rss' }],
    country: 'FI',
    currency: 'EUR',
    opensThreads: true,
  },
  {
    id: 'klocksnack',
    name: 'Klocksnack',
    host: 'klocksnack.se',
    prefix: 'ks',
    sections: [{ url: 'https://klocksnack.se/forums/handla-s%C3%A4ljes-bytes-k%C3%B6pes.11/index.rss' }],
    country: 'SE',
    currency: 'SEK',
  },
  {
    id: 'tidssonen',
    name: 'Tidssonen',
    host: 'www.tidssonen.no',
    prefix: 'tds',
    sections: [{ url: 'https://www.tidssonen.no/forum/forums/marked-%E2%80%93-klokker.9/index.rss' }],
    country: 'NO',
    currency: 'NOK',
  },
];
