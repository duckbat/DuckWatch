import { catalogRows } from './catalog-shards';
import { expectedDial } from './collectors/matching/dial';
import { baseReference } from './collectors/matching/reference';
import { catalog as starter, type Model } from './market';
import { nicknameWords } from './nicknames';
import { withRolexPhoto } from './rolex-photos';

export type CatalogModel = Model & { family?: string; sourceUrl?: string };

// Some imported families end in scraped page text: "Datejust 36 watches709".
const rows = (catalogRows as CatalogModel[])
  .map((m) => (m.family ? { ...m, family: m.family.replace(/ watches\d+$/, '') } : m))
  .map(withRolexPhoto);
const seen = new Set(rows.map((r) => r.id));
// Preserve IDs already referenced by collection and observation records.
export const allModels: CatalogModel[] = [...rows, ...starter.filter((m) => !seen.has(m.id))].map((m) => {
  const nickname = nicknameWords(m).label;
  return nickname ? { ...m, nickname } : m;
});
const byId = new Map(allModels.map((m) => [m.id, m]));
export const findCatalogModel = (id: string) => byId.get(id);

export const brands = [...new Set(allModels.map((m) => m.brand))].sort((a, b) => a.localeCompare(b));
const counts = new Map<string, number>();
for (const m of allModels) counts.set(m.brand, (counts.get(m.brand) || 0) + 1);
export const brandCounts = brands.map((brand) => ({ brand, count: counts.get(brand) || 0 }));

const haystack = new Map(
  allModels.map((m) => [
    m.id,
    `${m.brand} ${m.name} ${m.reference} ${m.family || ''} ${nicknameWords(m).search}`.toLocaleLowerCase(),
  ]),
);
const squash = (s: string) => s.toLocaleLowerCase().replace(/[^a-z0-9]/g, '');

// ---- Variants: one watch, several dials/bracelets (126200-0001 … 126200-0030 share base reference 126200) ----

/** Keeps the answer for catalog watches, whose names never change; filter counts ask for all of them at once. */
function perWatch<T>(read: (m: Model) => T) {
  const known = new Map<string, T>();
  return (m: Model): T => {
    if (byId.get(m.id)?.name !== m.name) return read(m);
    if (!known.has(m.id)) known.set(m.id, read(m));
    return known.get(m.id)!;
  };
}

const groupKey = perWatch((m) => `${m.brand}|${squash(baseReference(m.reference))}`);
const groups = new Map<string, CatalogModel[]>();
for (const m of allModels) groups.set(groupKey(m), [...(groups.get(groupKey(m)) || []), m]);
// Starter entries (rolex-124060) duplicate full catalog rows; they stay findable by ID but are not listed as variants.
const isStarter = (m: Model) => !m.id.startsWith('ref-');

/** Every dial/bracelet variant of this watch's base reference, including itself. */
export function variantsOf(model: Model): CatalogModel[] {
  const members = groups.get(groupKey(model)) || [model];
  const real = members.filter((m) => !isStarter(m));
  return real.length ? real : members;
}

/** What tells this variant apart from its siblings: "Blue · Oyster" out of "Datejust 36 Stainless Steel / Domed / Blue / Oyster". */
export function variantLabel(model: CatalogModel, siblings: Model[]) {
  // Newer catalog names put the bezel in the case segment; normalize it before finding shared parts.
  const parts = (m: Model) =>
    m.name
      .split('/')
      .flatMap((s, i) => (i === 0 ? s.replace(/\s+-\s+(Fluted|Domed|Smooth)\s*$/i, ' / $1') : s).split('/'))
      .map((s) => s.trim())
      .filter(Boolean);
  const shared =
    siblings.length > 1 ? parts(siblings[0]).filter((p) => siblings.every((s) => parts(s).includes(p))) : [];
  let own = parts(model).filter((p) => !shared.includes(p));
  // The leading "Datejust 36 Stainless Steel" names the model, not the variant.
  const line = (model.family || model.name.split(/\s+/)[0]).toLocaleLowerCase();
  if (own.length > 1 && own[0].toLocaleLowerCase().startsWith(line)) own = own.slice(1);
  return (
    own
      .map((p) =>
        p
          .replace(/\bpalm\b(?![ -]+motif)/gi, 'Palm motif')
          .replace(/\s+-\s+fluted\b/i, ' fluted motif')
          .replace(/\bMOP\b/gi, 'Mother of pearl'),
      )
      .join(' · ') || model.reference
  );
}

/** The dial color named in the catalog name, when there is exactly one. */
export function dialOf(model: Model): string | null {
  const colors = [...expectedDial(model.name)];
  return colors.length === 1 ? colors[0] : null;
}

const notDial =
  /\b(gold|steel|cera\w*|bezel|bracelet|strap|leather|rubber|nato|textile|fabric|calf|calfskin|alligator|croco\w*|suede|satin)\b/i;

/**
 * The dial colour for the results filter. Looser than dialOf, which matches listings and must not guess: it also takes
 * the first colour part ("… / Black / Green Cerachrom") and a colour right after a number ("5980 Blue").
 */
export const filterDial = perWatch((model): string | null => {
  const exact = dialOf(model);
  if (exact) return exact;
  const [head, ...parts] = model.name.split('/');
  for (const part of parts) {
    const [color] = notDial.test(part) ? [] : expectedDial(`/${part}`);
    if (color) return color;
  }
  const afterNumber = head.match(/\d\S*\s+(\p{L}+(?:\s+\p{L}+)?)/u)?.[1];
  const [color] = afterNumber && !notDial.test(afterNumber) ? expectedDial(`/${afterNumber}`) : [];
  // After a number these are mostly a gold tone or an edition name ("Quartz 37 Yellow", "Formula 1 Red Bull").
  return color && !['red', 'pink', 'yellow'].includes(color) ? color : null;
});

const goldWords = /\b(gold|rolesor|two.?tone)\b/i;
// The first one named in the catalog name is the case; gold comes in many brand names (Everose, Sedna, King, Moonshine).
const materials: [string, RegExp][] = [
  ['Steel', /\bsteel\b/i],
  ['Yellow gold', /\b(yellow|moonshine) gold\b/i],
  ['White gold', /\b(white|canopus) gold\b/i],
  ['Rose gold', /\b((rose|pink|red|king|sedna) gold|everose)\b/i],
  ['Platinum', /\bplatinum\b/i],
  ['Titanium', /\btitanium\b/i],
  ['Ceramic', /\bceramic\b/i],
  ['Bronze', /\bbronze\b/i],
  ['Carbon', /\bcarbon\b/i],
];

/** The case material named in the catalog name, or null when the name does not say. */
function namedMaterial(model: Model): string | null {
  const { name } = model;
  if (/\brolesor\b/i.test(name) || (/\bsteel\b/i.test(name) && goldWords.test(name))) return 'Steel and gold';
  let first: { material: string; at: number } | null = null;
  for (const [material, pattern] of materials) {
    const at = name.search(pattern);
    if (at >= 0 && (!first || at < first.at)) first = { material, at };
  }
  return first?.material ?? null;
}

/** The case material; when the name does not say, the one its variants with the same base reference agree on. */
export const materialOf = perWatch((model): string | null => {
  const own = namedMaterial(model);
  if (own) return own;
  const others = new Set(variantsOf(model).flatMap((v) => namedMaterial(v) ?? []));
  return others.size === 1 ? [...others][0] : null;
});

/** Case sizes in whole millimetres, both ends included: a 36.5 mm watch counts as 36. */
const sizeRanges: [string, number, number][] = [
  ['under-34', 15, 33],
  ['34-36', 34, 36],
  ['37-39', 37, 39],
  ['40-42', 40, 42],
  ['43-45', 43, 45],
  ['over-45', 46, 65],
];

/** The case size range, or null without a size or with one no wristwatch has (the catalog has a few typos, such as 400 mm). */
export function sizeRangeOf(model: Model): string | null {
  const mm = Math.floor(parseFloat(model.size ?? ''));
  return sizeRanges.find(([, from, to]) => mm >= from && mm <= to)?.[0] ?? null;
}

/** The values a filter can take for these watches, the most common first. */
function options(models: CatalogModel[], valueOf: (m: CatalogModel) => string | null) {
  const counts = new Map<string, number>();
  for (const m of models) {
    const value = valueOf(m);
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([value]) => value);
}

/** Market data adds at most 19, so it orders watches within a tier but never lifts one over a closer reference match. */
const dataBoost = (priced = 0) => Math.min(19, 4 * Math.log2(1 + priced));

/** Higher is better: exact reference, then reference prefix, brand+model line, then plain token match. */
function rank(m: CatalogModel, q: string, tokens: string[], priced = 0) {
  const ref = squash(m.reference),
    sq = squash(q);
  let score = 0;
  if (sq && ref === sq) score += 100;
  else if (sq && ref.startsWith(sq)) score += 60;
  else if (tokens.some((t) => squash(t).length >= 3 && ref.startsWith(squash(t)))) score += 40;
  const name = `${m.brand} ${m.name}`.toLocaleLowerCase();
  if (name.startsWith(q)) score += 30;
  if (m.brand.toLocaleLowerCase() === tokens[0]) score += 10;
  if (m.imageUrl) score += 2;
  return score + dataBoost(priced);
}

/** The brand's model lines (Submariner, Datejust 36, …), the ones with the most market data first. */
export function modelLines(brand: string, popularity = new Map<string, number>()) {
  const lines = new Map<string, { family: string; count: number; priced: number; model: CatalogModel; best: number }>();
  for (const m of allModels) {
    if (m.brand !== brand || !m.family) continue;
    const priced = popularity.get(m.id) || 0;
    // A watch without a photo only represents its line when no other one has a photo.
    const best = m.imageUrl ? 1 + priced : 0;
    const line = lines.get(m.family) || { family: m.family, count: 0, priced: 0, model: m, best };
    line.count++;
    line.priced += priced;
    if (best > line.best) Object.assign(line, { model: m, best });
    lines.set(m.family, line);
  }
  return [...lines.values()]
    .sort((a, b) => b.priced - a.priced || b.count - a.count)
    .map(({ family, count, model }) => ({ family, count, model }));
}

export type SearchItem = CatalogModel & { priced?: number; variants?: number };

/** One value or several; a watch passes with any of them. */
type Choice = string | string[];
type FacetOption = { value: string; count: number };
/** What each filter can still be set to, with the results each value gives next to the other filters. */
export type Facets = {
  brands: FacetOption[];
  /** Model lines; empty while the results are of more than one brand, because lines of different brands share names. */
  families: FacetOption[];
  sizes: FacetOption[];
  dials: FacetOption[];
  materials: FacetOption[];
  /** The results that have a price, and their lowest and highest one. */
  prices: { count: number; min?: number; max?: number };
};

const valueOf = {
  brand: (m: CatalogModel) => m.brand,
  family: (m: CatalogModel) => m.family || null,
  size: sizeRangeOf,
  dial: filterDial,
  material: materialOf,
};
type FacetKey = keyof typeof valueOf;
const facetKeys = Object.keys(valueOf) as FacetKey[];

/**
 * Results are ordered by market data: the watches with the most priced observations first, then fewer, then none
 * (text relevance breaks ties). An exact reference match always stays on top. `popularity`: priced observations per
 * model ID. `group` (default): one result per base reference, shown with its best-matching dial and the dial count.
 * `priceOf` gives the price shown on a card; with `min` or `max`, watches without a price are left out.
 * `counts` adds `facets`, for a filter screen that shows how many results each choice gives.
 */
export function searchCatalog({
  q = '',
  brand = '',
  family = '',
  size = '',
  dial = '',
  material = '',
  min,
  max,
  priceOf,
  page = 1,
  pageSize = 24,
  popularity = new Map<string, number>(),
  group = true,
  counts = false,
}: {
  q?: string;
  brand?: Choice;
  family?: Choice;
  size?: Choice;
  dial?: Choice;
  material?: Choice;
  min?: number;
  max?: number;
  priceOf?: (m: CatalogModel) => number | undefined;
  page?: number;
  pageSize?: number;
  popularity?: Map<string, number>;
  group?: boolean;
  counts?: boolean;
}) {
  const query = q.trim().toLocaleLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  // "Wimbledon dial": catalog names never say "dial" or "watch", so these words would hide every result.
  const named = words.filter((w) => !/^(dial|watch|watches)$/.test(w));
  const tokens = named.length ? named : words;
  const priced = (m: CatalogModel) => popularity.get(m.id) || 0;

  const values = (choice: Choice) => new Set([choice].flat().filter(Boolean));
  const chosen = {
    brand: values(brand),
    family: values(family),
    size: values(size),
    dial: values(dial),
    material: values(material),
  };
  const passes = (m: CatalogModel, keys: FacetKey[]) =>
    keys.every((k) => !chosen[k].size || chosen[k].has(valueOf[k](m) ?? ''));

  const ranked = (models: CatalogModel[]) => {
    if (tokens.length)
      return models
        .map((m) => ({ m, s: rank(m, query, tokens, priced(m)) }))
        .sort((a, b) => b.s - a.s || priced(b.m) - priced(a.m))
        .map((x) => x.m);
    if (popularity.size) return [...models].sort((a, b) => priced(b) - priced(a)); // stable: catalog order otherwise
    return models;
  };
  /** One watch per result, from ranked watches. */
  const results = (models: CatalogModel[]) => {
    if (!group) return models;
    // The best-ranked matching variant represents its watch; a starter duplicate yields to a full catalog row.
    const picked = new Map<string, CatalogModel>();
    for (const m of models) {
      const k = groupKey(m),
        current = picked.get(k);
      if (!current || (isStarter(current) && !isStarter(m))) picked.set(k, m);
    }
    return [...picked.values()];
  };
  const inPriceRange = (models: CatalogModel[]) => {
    if (!priceOf || (min === undefined && max === undefined)) return models;
    return models.filter((m) => {
      const price = priceOf(m);
      return price !== undefined && price >= (min ?? 0) && price <= (max ?? Infinity);
    });
  };

  const found = allModels.filter((m) => tokens.every((t) => haystack.get(m.id)!.includes(t)));
  const inLine = found.filter((m) => passes(m, ['brand', 'family']));
  const filters = { dials: options(inLine, filterDial), materials: options(inLine, materialOf) };
  const matching = results(ranked(inLine.filter((m) => passes(m, ['size', 'dial', 'material']))));
  let items: SearchItem[] = inPriceRange(matching).map((m) => {
    if (!group) return popularity.has(m.id) ? { ...m, priced: priced(m) } : m;
    const variants = variantsOf(m);
    const best = Math.max(0, ...variants.map(priced), priced(m));
    return { ...m, variants: variants.length, ...(best ? { priced: best } : {}) };
  });

  const facets = (): Facets => {
    const all = ranked(found);
    const facet = (key: FacetKey): FacetOption[] => {
      const others = facetKeys.filter((k) => k !== key);
      const byValue = new Map<string, CatalogModel[]>();
      for (const m of all) {
        const value = valueOf[key](m);
        if (!value || !passes(m, others)) continue;
        const same = byValue.get(value);
        if (same) same.push(m);
        else byValue.set(value, [m]);
      }
      return [...byValue]
        .map(([value, models]) => ({ value, count: inPriceRange(results(models)).length }))
        .filter((o) => o.count)
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
    };
    const brands = facet('brand');
    const brandsLeft = brands.filter((o) => !chosen.brand.size || chosen.brand.has(o.value));
    const sizeOrder = sizeRanges.map(([value]) => value);
    const prices = matching.flatMap((m) => priceOf?.(m) ?? []).sort((a, b) => a - b);
    return {
      brands,
      families: brandsLeft.length === 1 ? facet('family') : [],
      sizes: facet('size').sort((a, b) => sizeOrder.indexOf(a.value) - sizeOrder.indexOf(b.value)),
      dials: facet('dial'),
      materials: facet('material'),
      prices: { count: prices.length, min: prices[0], max: prices.at(-1) },
    };
  };

  // Stable sort: equal data keeps the relevance order from above.
  const sq = squash(query);
  const exact = (m: SearchItem) =>
    sq && variantsOf(m).some((v) => squash(v.reference) === sq || squash(baseReference(v.reference)) === sq) ? 1 : 0;
  if (popularity.size) items = [...items].sort((a, b) => exact(b) - exact(a) || (b.priced || 0) - (a.priced || 0));

  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    total: items.length,
    filters,
    ...(counts ? { facets: facets() } : {}),
    totalCatalog: allModels.length,
    page: current,
    pages,
    pageSize,
    brands,
    source: 'Timepiecepedia · CC0 catalog metadata',
    coverage: 'Catalog coverage is incomplete; prices require separate market observations.',
  };
}

/** Watches with the most priced market observations, one per base reference, shown with their best-covered dial. */
export function mostTracked(popularity: Map<string, number>, limit = 12): SearchItem[] {
  const best = new Map<string, SearchItem>();
  for (const [id, priced] of popularity) {
    const m = byId.get(id);
    if (!m) continue;
    const k = groupKey(m),
      current = best.get(k);
    const better =
      !current || priced > current.priced! || (priced === current.priced && Boolean(m.imageUrl) && !current.imageUrl);
    if (better) best.set(k, { ...m, priced, variants: variantsOf(m).length });
  }
  return [...best.values()].sort((a, b) => b.priced! - a.priced!).slice(0, limit);
}
