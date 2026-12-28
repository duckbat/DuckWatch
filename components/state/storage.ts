/** A list of texts saved in this browser; anything else found under the key counts as empty. */
export function readSavedList(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Saves a value in this browser. Storage can be blocked or full: then it lasts until the page closes. */
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
