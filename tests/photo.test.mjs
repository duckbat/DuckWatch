import assert from 'node:assert/strict';
import { lib, workers } from './helpers/lib.mjs';

const { env } = await workers();
const { shrinkPhoto } = await lib('server/shrink-photo');
const photo = new Uint8Array([1, 2, 3, 4]);

// Without Cloudflare Images the original is sent.
assert.equal(await shrinkPhoto(photo), null);

// Stands in for the IMAGES binding: `finish` makes the converted picture or fails.
const asked = [];
const images = (finish) => ({
  input: () => ({
    transform: (size) => ({ output: async (format) => (asked.push({ ...size, ...format }), finish()) }),
  }),
});
env.IMAGES = images(() => ({ response: () => new Response(new Uint8Array([9])) }));
assert.deepEqual(await shrinkPhoto(photo), new Uint8Array([9]));
assert.deepEqual(asked, [{ width: 1200, height: 1200, fit: 'scale-down', format: 'image/webp', quality: 82 }]);

// Past the free monthly conversions Cloudflare refuses, which must not cost the visitor the photo.
const { warn } = console;
console.warn = () => {};
env.IMAGES = images(() => {
  throw new Error('IMAGES_TRANSFORM_ERROR 9422');
});
assert.equal(await shrinkPhoto(photo), null);
console.warn = warn;

// Models Rolex has a photo of show that one; other watches keep the catalog's.
const { withRolexPhoto, ROLEX_PHOTOS } = await lib('rolex-photos');
const small = { brand: 'Rolex', reference: '126610LV-0002', imageUrl: 'https://cdn.watchbase.com/watch/lg/x.png' };
const sharp = withRolexPhoto(small);
assert(sharp.imageUrl.startsWith(ROLEX_PHOTOS) && sharp.imageUrl.endsWith('/m126610lv-0002'));
assert.equal(sharp.imageSource, 'Rolex');
for (const other of [
  { ...small, reference: '116610lv-0002' },
  { ...small, brand: 'Tudor' },
])
  assert.equal(withRolexPhoto(other), other);
console.log("Photo checks passed: shrunk copy, no Cloudflare Images, conversions used up, Rolex's own photos.");
