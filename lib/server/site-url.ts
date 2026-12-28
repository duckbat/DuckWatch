import { headers } from 'next/headers';

/** The address the visitor used, for links that must be complete. The site then works on any domain without a setting. */
export async function siteUrl() {
  const host = (await headers()).get('host') || 'localhost';
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return new URL(`${local ? 'http' : 'https'}://${host}`);
}
