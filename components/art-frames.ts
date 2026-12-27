'use client';

/** A picture frame. Lengths are in percent of the framed picture. */
export type ArtFrame = {
  url: string;
  /** border-radius that keeps the canvas behind the frame's shape. */
  radius: string;
  /** Where the watch hangs in the opening. */
  top: number;
  height: number;
};

const frame = (name: string, radius = '0', top = 16, height = 68): ArtFrame => ({
  url: `/frames/${name}.avif`,
  radius,
  top,
  height,
});

/** Wood, metal and paint, straight and curved take turns, so neighbours on the wall never match. */
export const artFrames: ArtFrame[] = [
  frame('baroque'),
  frame('octagon', '35% / 29%'),
  frame('oval-gold', '50%', 17, 66),
  frame('ebony'),
  frame('arch-blue', '50% 50% 0 0 / 32.4% 32.4% 0 0', 18.5, 66),
  frame('oak', '13% / 11%'),
  frame('rococo', '15% / 12%', 17),
  frame('oval-walnut', '50%', 17, 66),
  frame('silver'),
  frame('walnut'),
  frame('deco', '15% / 12%'),
  frame('gothic', '50% 50% 0 0 / 48% 48% 0 0', 22.5, 64),
  frame('red-lacquer'),
  frame('oval-silver', '50%', 17, 66),
  frame('arch-oak', '50% 50% 0 0 / 32.4% 32.4% 0 0', 18.5, 66),
  frame('cassetta'),
  frame('oval-ebony', '50%', 17, 66),
  frame('octagon-gold', '35% / 29%'),
  frame('teal', '13% / 11%'),
  frame('bamboo'),
  frame('gothic-gold', '50% 50% 0 0 / 48% 48% 0 0', 22.5, 64),
  frame('cream', '15% / 12%'),
  frame('mahogany'),
  frame('deco-green', '15% / 12%'),
];

const loading = new Map<string, Promise<unknown>>();

/** Resolves once the first `count` frames can be shown, or failed to load. */
export function framesLoaded(count: number): Promise<unknown> {
  return Promise.all(
    artFrames.slice(0, count).map(({ url }) => {
      if (!loading.has(url)) {
        const img = new Image();
        img.src = url;
        loading.set(
          url,
          img.decode().catch(() => {}),
        );
      }
      return loading.get(url);
    }),
  );
}
