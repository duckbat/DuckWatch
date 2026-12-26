const material =
  /\s(?:-\s+)?(?:stainless steel|oystersteel|steel|(?:yellow|white|rose|pink|red|king|sedna|moonshine|canopus|everose)\s+gold|everose|rolesor|platinum|titanium|ceramic|bronze|carbon)\b/i;

/**
 * Catalog names list everything in one line. Splits "Submariner Date 41 Stainless Steel / Black / Green Cerachrom"
 * into the model ("Submariner Date 41") and what it is made of ("Steel · Black · Green Cerachrom").
 */
export function splitName({ brand, name }: { brand: string; name: string }): { title: string; detail: string } {
  const full = name.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? name.slice(brand.length + 1) : name;
  const [head, ...rest] = full.split(/\s+\/\s*|\s*\/\s+/);
  const at = head.search(material);
  const title = (at > 0 ? head.slice(0, at) : head).trim();
  const detail = [...(at > 0 ? head.slice(at).split(/\s+-\s+/) : []), ...rest]
    .map((part) => part.trim().replace(/\bstainless steel\b/i, 'Steel'))
    .filter(Boolean)
    .join(' · ');
  return title ? { title, detail } : { title: name, detail: '' };
}
