import type { Model } from './market';

type Nickname = {
  brand: string;
  /** Shown next to the reference; left out for short names that cover a whole line. */
  label?: string;
  /** Other spellings people search for. */
  also?: string;
  reference?: RegExp;
  name?: RegExp;
};

// Collectors' names the catalog does not have. The first match wins, so narrower ones come first.
const nicknames: Nickname[] = [
  { brand: 'Rolex', label: 'Wimbledon', name: /^Datejust.*\bslate\W+roman\b(?!\W+diamond)/i },
  { brand: 'Rolex', label: 'Hulk', reference: /^116610LV/i },
  { brand: 'Rolex', label: 'Kermit', reference: /^16610LV/i },
  { brand: 'Rolex', label: 'Starbucks', also: 'Cermit Kermit', reference: /^126610LV/i },
  { brand: 'Rolex', label: 'Smurf', reference: /^116619LB/i },
  { brand: 'Rolex', label: 'Cookie Monster', reference: /^126619LB/i },
  { brand: 'Rolex', label: 'Bluesy', reference: /^(116613LB|126613LB|16613 Blue)/i },
  { brand: 'Rolex', label: 'Pepsi', reference: /BLRO/i },
  { brand: 'Rolex', label: 'Batgirl', also: 'Batman', reference: /^126710BLNR/i, name: /jubilee/i },
  { brand: 'Rolex', label: 'Batman', reference: /BLNR/i },
  { brand: 'Rolex', label: 'Root Beer', also: 'Rootbeer', reference: /CHNR/i },
  { brand: 'Rolex', label: 'Sprite', reference: /VTNR/i },
  { brand: 'Rolex', label: 'Bruce Wayne', reference: /^126710GRNR/i },
  { brand: 'Rolex', label: 'Panda', reference: /^1[12]6500LN/i, name: /white/i },
  { brand: 'Rolex', label: 'John Mayer', reference: /^1[12]6508/, name: /green/i },
  { brand: 'Rolex', label: 'Polar', name: /^Explorer II\b.*white/i },
  { brand: 'Rolex', label: 'Tiffany', name: /^Oyster Perpetual.*turquoise/i },
  { brand: 'Rolex', label: 'James Cameron', name: /D-Blue/i },
  { brand: 'Omega', label: 'Ed White', reference: /^311\.30\.40\.30\.01\.001/ },
  { brand: 'Omega', also: 'Speedy', name: /speedmaster/i },
  { brand: 'Audemars Piguet', label: 'Jumbo', reference: /^(5402|15202|16202)/ },
  { brand: 'Patek Philippe', label: 'Jumbo', reference: /^3700/ },
  { brand: 'Seiko', label: 'Captain Willard', reference: /^SPB(151|153|183|237)/ },
];

const nicknameOf = (m: Model) =>
  nicknames.find(
    (n) => n.brand === m.brand && (!n.reference || n.reference.test(m.reference)) && (!n.name || n.name.test(m.name)),
  );

/** The nickname to show for a watch, and every word it can be searched by. */
export function nicknameWords(model: Model): { label?: string; search: string } {
  const n = nicknameOf(model);
  return { label: n?.label, search: [n?.label, n?.also].filter(Boolean).join(' ') };
}
