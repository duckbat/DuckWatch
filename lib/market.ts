export const catalog = [
  { id: 'rolex-124060', brand: 'Rolex', name: 'Submariner', reference: '124060', color: '#263d38', size: '41 mm' },
  {
    id: 'omega-31030425001001',
    brand: 'Omega',
    name: 'Speedmaster Moonwatch',
    reference: '310.30.42.50.01.001',
    color: '#30333b',
    size: '42 mm',
  },
  {
    id: 'tudor-79030n',
    brand: 'Tudor',
    name: 'Black Bay Fifty-Eight',
    reference: '79030N',
    color: '#534237',
    size: '39 mm',
  },
  {
    id: 'cartier-wssa0029',
    brand: 'Cartier',
    name: 'Santos de Cartier',
    reference: 'WSSA0029',
    color: '#d4cfc1',
    size: '35.1 mm',
  },
  { id: 'seiko-spb143', brand: 'Seiko', name: 'Prospex', reference: 'SPB143', color: '#424c53', size: '40.5 mm' },
  {
    id: 'grandseiko-sbga211',
    brand: 'Grand Seiko',
    name: 'Snowflake',
    reference: 'SBGA211',
    color: '#d4dbe0',
    size: '41 mm',
  },
];
export const defaultSources = [
  {
    id: 'kellotux',
    name: 'Kellotux.com',
    url: 'https://kellotux.com',
    country: 'FI',
    mode: 'Automatic used-market listings',
  },
  {
    id: 'laatukellot',
    name: 'Laatukellot.fi',
    url: 'https://www.laatukellot.fi',
    country: 'FI',
    mode: 'Automatic new and used store prices',
  },
  {
    id: 'keskisenkello',
    name: 'Keskisen Kello',
    url: 'https://www.keskisenkello.fi',
    country: 'FI',
    mode: 'Automatic new-watch store prices',
  },
  {
    id: 'commitginza',
    name: 'Commit Ginza',
    url: 'https://commit-watch.co.jp/en',
    country: 'JP',
    mode: 'Automatic new and used store prices',
  },
  {
    id: 'watches28',
    name: '28 Watches',
    url: 'https://en.28watches.com',
    country: 'HK',
    mode: 'Automatic new and used store prices',
  },
  {
    id: 'huuto',
    name: 'Huuto.net sold listings',
    url: 'https://www.huuto.net',
    country: 'FI',
    mode: 'Automatic public sold evidence',
  },
  {
    id: 'phillips',
    name: 'Phillips auctions',
    url: 'https://www.phillips.com',
    country: '',
    mode: 'Automatic auction results',
  },
  {
    id: 'antiquorum',
    name: 'Antiquorum',
    url: 'https://catalog.antiquorum.swiss',
    country: '',
    mode: 'Automatic reported sales',
  },
  {
    id: 'christies',
    name: 'Christie’s',
    url: 'https://onlineonly.christies.com',
    country: '',
    mode: 'Automatic sales · selected catalogues',
  },
  {
    id: 'auctionet',
    name: 'Auctionet',
    url: 'https://auctionet.com',
    country: '',
    mode: 'Automatic sales · winning bid',
  },
  {
    id: 'ebay-new',
    name: 'eBay new (dealers)',
    url: 'https://www.ebay.com',
    country: '',
    mode: 'Automatic new-watch dealer prices',
  },
  {
    id: 'ebay',
    name: 'eBay',
    url: 'https://www.ebay.com',
    country: '',
    mode: 'Automatic asking prices (API keys needed)',
  },
  {
    id: 'ebay-sold',
    name: 'eBay sold',
    url: 'https://www.ebay.com',
    country: '',
    mode: 'Automatic sold prices (eBay approval needed)',
  },
  {
    id: 'reddit',
    name: 'Reddit · r/Watchexchange',
    url: 'https://www.reddit.com/r/Watchexchange/',
    country: '',
    mode: 'Via WatchRecon or the Reddit API',
  },
  { id: 'tori', name: 'Tori.fi', url: 'https://www.tori.fi', country: 'FI', mode: 'Automatic asking prices' },
  { id: 'finn', name: 'FINN.no', url: 'https://www.finn.no', country: 'NO', mode: 'Automatic asking prices' },
  { id: 'blocket', name: 'Blocket', url: 'https://www.blocket.se', country: 'SE', mode: 'Automatic asking prices' },
  { id: 'dba', name: 'DBA', url: 'https://www.dba.dk', country: 'DK', mode: 'Automatic asking prices' },
  {
    id: 'watchrecon',
    name: 'WatchRecon (sale forums)',
    url: 'https://www.watchrecon.com',
    country: '',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'omegaforums',
    name: 'Omega Forums',
    url: 'https://omegaforums.net/forums/private-watch-sales/',
    country: '',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'relojesespeciales',
    name: 'Relojes Especiales',
    url: 'https://relojes-especiales.com/categories/%C3%81rea-de-compra-venta.39/',
    country: 'ES',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'forumamontres',
    name: 'ForumAMontres',
    url: 'https://forumamontres.forumactif.com/f34-petites-annonces-de-fam-ventes-et-echanges',
    country: 'FR',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'uhrforum',
    name: 'Uhrforum',
    url: 'https://uhrforum.de/forums/angebote.11/',
    country: 'DE',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'zegarkiclub',
    name: 'KMZiZ',
    url: 'https://zegarkiclub.pl/forum/forum/116-sprzedam/',
    country: 'PL',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'kellofoorumi',
    name: 'Kellofoorumi',
    url: 'https://kellofoorumi.fi/forums/yksityisten-ilmoitukset.8/',
    country: 'FI',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'klocksnack',
    name: 'Klocksnack',
    url: 'https://klocksnack.se/forums/handla-s%C3%A4ljes-bytes-k%C3%B6pes.11/',
    country: 'SE',
    mode: 'Automatic forum asking prices',
  },
  {
    id: 'tidssonen',
    name: 'Tidssonen',
    url: 'https://www.tidssonen.no/forum/forums/marked-%E2%80%93-klokker.9/',
    country: 'NO',
    mode: 'Automatic forum asking prices',
  },
  { id: 'timezone', name: 'TimeZone', url: 'https://forums.timezone.com', country: '', mode: 'Via WatchRecon' },
  {
    id: 'watchuseek',
    name: 'WatchUSeek',
    url: 'https://www.watchuseek.com/forums/watches-private-sellers-and-sponsors.29/',
    country: '',
    mode: 'Automatic forum asking prices',
  },
];
/** Marketplaces whose prices cannot be collected, and why. Not shown on the website; check here before adding one. */
export const unconnectedSources = [
  {
    id: 'bukowskis',
    name: 'Bukowskis',
    url: 'https://www.bukowskis.com',
    reason: 'Bot check',
  },
  {
    id: 'kaplans',
    name: 'Kaplans',
    url: 'https://www.kaplans.se',
    reason: 'Automated access blocked',
  },
  {
    id: 'cheffins',
    name: 'Cheffins',
    url: 'https://fineart.cheffins.co.uk',
    reason: 'Bot check',
  },
  {
    id: 'bonhams',
    name: 'Bonhams',
    url: 'https://www.bonhams.com',
    reason: 'No collector verified yet',
  },
  {
    id: 'chrono24',
    name: 'Chrono24',
    url: 'https://www.chrono24.com',
    reason: 'Automated access blocked; only a search link is given',
  },
];
/**
 * Catalog fields plus what search results add: priced = market observations found, variants = dial/bracelet variants
 * of the same reference, market = 1-year market price in the requested currency, label/dial = what sets a variant apart,
 * nickname = what collectors call it, such as Hulk.
 */
export type Model = (typeof catalog)[number] & {
  imageUrl?: string;
  imageSource?: string;
  priced?: number;
  variants?: number;
  market?: { price: number; currency: string; count: number };
  label?: string;
  dial?: string | null;
  nickname?: string;
};
export type Observation = {
  modelId: string;
  sourceId: string;
  country: string;
  currency: string;
  price: number;
  status: string;
  observedAt: string;
  condition: string;
  sellerType: string;
  contents: string;
  url: string;
};
export const countries: Record<string, string> = {
  FI: 'Finland',
  DE: 'Germany',
  FR: 'France',
  IT: 'Italy',
  ES: 'Spain',
  NL: 'Netherlands',
  SE: 'Sweden',
  DK: 'Denmark',
  AT: 'Austria',
  BE: 'Belgium',
  IE: 'Ireland',
  PT: 'Portugal',
  PL: 'Poland',
  CZ: 'Czechia',
  EE: 'Estonia',
  LV: 'Latvia',
  LT: 'Lithuania',
  LU: 'Luxembourg',
  MT: 'Malta',
  CY: 'Cyprus',
  GR: 'Greece',
  HR: 'Croatia',
  SI: 'Slovenia',
  SK: 'Slovakia',
  HU: 'Hungary',
  RO: 'Romania',
  BG: 'Bulgaria',
  US: 'United States',
  GB: 'United Kingdom',
  CH: 'Switzerland',
  JP: 'Japan',
  CA: 'Canada',
  AU: 'Australia',
  NO: 'Norway',
  UNKNOWN: 'Unknown',
};
export const currencies = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'NOK',
  'SEK',
  'DKK',
  'PLN',
  'CAD',
  'AUD',
  'JPY',
  'CNY',
  'HKD',
  'SGD',
  'KRW',
  'TWD',
  'INR',
  'AED',
  'THB',
  'MYR',
  'IDR',
  'VND',
  'PHP',
] as const;
export const asia = new Set([
  'AF',
  'AM',
  'AZ',
  'BH',
  'BD',
  'BT',
  'BN',
  'KH',
  'CN',
  'CY',
  'GE',
  'HK',
  'IN',
  'ID',
  'IR',
  'IQ',
  'IL',
  'JP',
  'JO',
  'KZ',
  'KW',
  'KG',
  'LA',
  'LB',
  'MO',
  'MY',
  'MV',
  'MN',
  'MM',
  'NP',
  'KP',
  'OM',
  'PK',
  'PS',
  'PH',
  'QA',
  'SA',
  'SG',
  'KR',
  'LK',
  'SY',
  'TW',
  'TJ',
  'TH',
  'TL',
  'TR',
  'TM',
  'AE',
  'UZ',
  'VN',
  'YE',
]);
Object.assign(countries, {
  AF: 'Afghanistan',
  AM: 'Armenia',
  AZ: 'Azerbaijan',
  BH: 'Bahrain',
  BD: 'Bangladesh',
  BT: 'Bhutan',
  BN: 'Brunei',
  KH: 'Cambodia',
  CN: 'China',
  GE: 'Georgia',
  HK: 'Hong Kong',
  IN: 'India',
  ID: 'Indonesia',
  IR: 'Iran',
  IQ: 'Iraq',
  IL: 'Israel',
  JO: 'Jordan',
  KZ: 'Kazakhstan',
  KW: 'Kuwait',
  KG: 'Kyrgyzstan',
  LA: 'Laos',
  LB: 'Lebanon',
  MO: 'Macao',
  MY: 'Malaysia',
  MV: 'Maldives',
  MN: 'Mongolia',
  MM: 'Myanmar',
  NP: 'Nepal',
  KP: 'North Korea',
  OM: 'Oman',
  PK: 'Pakistan',
  PS: 'Palestine',
  PH: 'Philippines',
  QA: 'Qatar',
  SA: 'Saudi Arabia',
  SG: 'Singapore',
  KR: 'South Korea',
  LK: 'Sri Lanka',
  SY: 'Syria',
  TW: 'Taiwan',
  TJ: 'Tajikistan',
  TH: 'Thailand',
  TL: 'Timor-Leste',
  TR: 'Türkiye',
  TM: 'Turkmenistan',
  AE: 'United Arab Emirates',
  UZ: 'Uzbekistan',
  VN: 'Vietnam',
  YE: 'Yemen',
});
export const eu = new Set([
  'FI',
  'DE',
  'FR',
  'IT',
  'ES',
  'NL',
  'SE',
  'DK',
  'AT',
  'BE',
  'IE',
  'PT',
  'PL',
  'CZ',
  'EE',
  'LV',
  'LT',
  'LU',
  'MT',
  'CY',
  'GR',
  'HR',
  'SI',
  'SK',
  'HU',
  'RO',
  'BG',
]);
/** Seller regions offered in the header. A country code (FI, GB, …) also works as a region. */
export const nordic = new Set(['FI', 'SE', 'NO', 'DK', 'IS']);
/** The "Europe" region: EU members plus every Nordic country (Norway and Iceland are not EU members). */
export const europe = new Set([...eu, ...nordic]);
export const latinAmerica = new Set([
  'MX',
  'GT',
  'BZ',
  'HN',
  'SV',
  'NI',
  'CR',
  'PA',
  'CU',
  'DO',
  'PR',
  'HT',
  'CO',
  'VE',
  'EC',
  'PE',
  'BO',
  'BR',
  'PY',
  'UY',
  'AR',
  'CL',
]);
Object.assign(countries, {
  IS: 'Iceland',
  MX: 'Mexico',
  GT: 'Guatemala',
  BZ: 'Belize',
  HN: 'Honduras',
  SV: 'El Salvador',
  NI: 'Nicaragua',
  CR: 'Costa Rica',
  PA: 'Panama',
  CU: 'Cuba',
  DO: 'Dominican Republic',
  PR: 'Puerto Rico',
  HT: 'Haiti',
  CO: 'Colombia',
  VE: 'Venezuela',
  EC: 'Ecuador',
  PE: 'Peru',
  BO: 'Bolivia',
  BR: 'Brazil',
  PY: 'Paraguay',
  UY: 'Uruguay',
  AR: 'Argentina',
  CL: 'Chile',
});
export function inRegion(country: string, region: string) {
  if (region === 'Global') return true;
  const group = { EU: europe, Nordic: nordic, Asia: asia, Latin: latinAmerica }[region];
  return group ? group.has(country) : country === region;
}
/** In any of these regions; none of them chosen means the whole world. */
export const inRegions = (country: string, regions: string[]) =>
  !regions.length || regions.some((region) => inRegion(country, region));
export const money = (n: number | null, currency = 'EUR') =>
  n === null ? '—' : new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
export const watchPhotos: Record<string, { url: string; source: string; page: string }> = {
  // Rolex 116610LN and 116610LV: discontinued, and the catalog's own photos are small.
  'ref-f1e7566953daa3d95100': {
    url: 'https://res.cloudinary.com/wc-photo/image/upload/e_trim/q_auto:good/f_webp/c_limit,h_960/v1698409911/cms/BUY/Inventory/Rolex/W01278_RLX_116610LN/01_Product_Photo/W01278_RLX_001_1fe0ac8a90.png',
    source: 'Wristcheck',
    page: 'https://wristcheck.com/us/buy/rolex/submariner-date-stainless-steel-black-dial-116610ln-0001',
  },
  'ref-dc96c23883ebcbbcdb98': {
    url: 'https://res.cloudinary.com/wc-photo/image/upload/e_trim/q_auto:good/f_webp/c_limit,h_960/v1698409912/cms/BUY/Inventory/Rolex/W01269_RLX_116610LV/01_Product_Photo/W01269_RLX_001_d0320ca7eb.png',
    source: 'Wristcheck',
    page: 'https://wristcheck.com/us/buy/rolex/submariner-date-stainless-steel-green-dial-116610lv-0002',
  },
  'rolex-124060': {
    url: 'https://www.watchclub.com/upload/watches/originali/watch-club-15408-1689010202141-15408-wb.png',
    source: 'Watch Club',
    page: 'https://www.watchclub.com/rolex/submariner/124060-brandnew-ref-124060-year-2022',
  },
  'omega-31030425001001': {
    url: 'https://backend.altherr.de/media/0b/87/06/1770625504/Product_21680_F5FE9DBB.png?ts=1770625504',
    source: 'Altherr',
    page: 'https://www.altherr.de/omega-speedmaster-moonwatch-hesalit-chronograph-310-30-42-50-01-001',
  },
  'tudor-79030n': {
    url: 'https://i.ebayimg.com/images/g/H8EAAOSwOFJoSJm~/s-l1600.jpg',
    source: 'eBay listing',
    page: 'https://www.ebay.com/itm/286640799210',
  },
  'cartier-wssa0029': {
    url: 'https://cdn.shopify.com/s/files/1/0566/7982/5558/files/4.Cartier-Santos-WSSA0029-White-Dial_2_432da802-b2ec-4501-9dae-8fc79cbca14c.jpg?v=1731896577',
    source: 'Luxehouze',
    page: 'https://luxehouze.com/sg/en/product/watch/cartier-santos-wssa0029-silver-0013269-sg',
  },
  'seiko-spb143': {
    url: 'https://topperjewelers.com/cdn/shop/products/SPB143.jpg?v=1608201108',
    source: 'Topper Jewelers',
    page: 'https://topperjewelers.com/products/seiko-prospex-spb143',
  },
  'grandseiko-sbga211': {
    url: 'https://www.hassin.co.jp/cdn/shop/files/SBGA211_e49f98bd-bd85-41f5-80ce-40bd06d410f8.jpg?v=1778222258&width=600',
    source: 'Hassin',
    page: 'https://www.hassin.co.jp/collections/grandseiko',
  },
};

/** Seller-side marketplace commission. The listed price is what the buyer pays; the seller receives price × (1 − rate). */
/** Exchange rates relative to EUR (ECB reference rates). */
export type Fx = { date: string; rates: Record<string, number> };
export function parseEcbRates(xml: string): Fx | null {
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const rates: Record<string, number> = { EUR: 1 };
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]] = Number(m[2]);
  return date && Object.keys(rates).length > 5 ? { date, rates } : null;
}
/** Converts with ECB rates; null when either currency has no rate. */
export function convertPrice(price: number, from: string, to: string, fx: Fx | null) {
  if (from === to) return price;
  const a = fx?.rates[from],
    b = fx?.rates[to];
  return a && b ? (price / a) * b : null;
}
