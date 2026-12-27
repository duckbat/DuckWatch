'use client';
import { photoCopy } from './photo-url';
import { isClear } from './watch-cutout';

/**
 * Where the watch sits inside its photo, in photo pixels, so cards can crop to it and show all watches equally big.
 * `photo` is the loaded picture itself, ready for the card to show. `clear`: it has no background.
 */
export type Fit = { photo: HTMLImageElement; box: [x: number, y: number, w: number, h: number]; clear: boolean };

const fits = new Map<string, Fit | null>();
const measuring = new Map<string, Promise<Fit | null>>();

const SAMPLE = 200;
// Darker than the white backdrop and most of the soft shadow around the watch.
const LIGHT = 222;

/** undefined: not measured yet. null: could not be measured, show the photo as it is. */
export const knownFit = (src: string) => fits.get(src);

export function watchFit(src: string): Promise<Fit | null> {
  let job = measuring.get(src);
  if (!job) {
    job = measure(src)
      .catch(() => null)
      .then((fit) => {
        fits.set(src, fit);
        return fit;
      });
    measuring.set(src, job);
  }
  return job;
}

/**
 * Puts the measured photo into a frame shaped like its crop box; returns how to take it out again.
 * It is the picture that already loaded: a new <img> would load it once more and flash an empty card.
 */
export function showPhoto(frame: HTMLElement, { photo, box: [x, y, w, h] }: Fit, alt: string): () => void {
  // The same watch can be on the page twice, but an element can only be in one place.
  const img = photo.isConnected ? (photo.cloneNode() as HTMLImageElement) : photo;
  img.alt = alt;
  img.className = 'absolute h-auto max-w-none';
  img.style.width = `${(100 * photo.naturalWidth) / w}%`;
  img.style.left = `${(-100 * x) / w}%`;
  img.style.top = `${(-100 * y) / h}%`;
  frame.appendChild(img);
  return () => {
    img.remove();
  };
}

async function measure(src: string): Promise<Fit | null> {
  // The image hosts send no CORS headers, so only the same-origin copy can be read back from a canvas.
  const img = new Image();
  img.decoding = 'sync';
  // Not img.decode(): browsers put that off while the tab is in the background.
  await new Promise((done, failed) => {
    img.onload = done;
    img.onerror = failed;
    img.src = photoCopy(src);
  });
  const { naturalWidth: width, naturalHeight: height } = img;
  const scale = SAMPLE / Math.max(width, height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  const px = image.data;
  const columns = new Uint16Array(w);
  const rows = new Uint16Array(h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (px[i + 3] < 40 || Math.min(px[i], px[i + 1], px[i + 2]) > LIGHT) continue;
      columns[x]++;
      rows[y]++;
    }
  // A line needs two dark pixels to count, so a stray speck does not widen the crop.
  const used = (n: number) => n > 1;
  const left = columns.findIndex(used);
  const top = rows.findIndex(used);
  if (left < 0 || top < 0) return null;
  const right = columns.findLastIndex(used);
  const bottom = rows.findLastIndex(used);
  return {
    photo: img,
    box: [left / scale, top / scale, (right - left + 1) / scale, (bottom - top + 1) / scale],
    clear: isClear(image),
  };
}
