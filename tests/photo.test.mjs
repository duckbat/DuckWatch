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
assert.deepEqual(asked, [{ width: 900, height: 900, fit: 'scale-down', format: 'image/webp', quality: 82 }]);

// Past the free monthly conversions Cloudflare refuses, which must not cost the visitor the photo.
const { warn } = console;
console.warn = () => {};
env.IMAGES = images(() => {
  throw new Error('IMAGES_TRANSFORM_ERROR 9422');
});
assert.equal(await shrinkPhoto(photo), null);
console.warn = warn;
console.log('Photo checks passed: shrunk copy, no Cloudflare Images, conversions used up.');
