'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Watch } from 'lucide-react';
import { watchPhotos, type Model } from '../lib/market';
import { photoCopy } from './photo-url';
import { watchCutout } from './watch-cutout';
import { knownFit, showPhoto, watchFit, type Fit } from './watch-fit';
import { cn } from './ui';

const photoUrl = (model: Model) => watchPhotos[model.id]?.url || model.imageUrl;

const PHOTO_WAIT_MS = 8000;

/**
 * Resolves once every card photo, and whatever else the cards need, is ready or has failed. One slow photo must not
 * hold the others back for long.
 */
export function photosLoaded(models: Model[], ...others: Promise<unknown>[]): Promise<unknown> {
  const photos = models.map((model) => {
    const src = photoUrl(model);
    return src ? watchFit(src) : null;
  });
  return Promise.race([Promise.all([...photos, ...others]), new Promise((done) => setTimeout(done, PHOTO_WAIT_MS))]);
}

type CroppedProps = {
  fit: Fit;
  alt: string;
  cutUrl: string | null;
  cutClassName?: string;
};

/** The watch as large as its frame allows. The photo's own margin and shadow spill over the frame. */
function CroppedPhoto({ fit, alt, cutUrl, cutClassName }: CroppedProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const [, , w, h] = fit.box;
  useLayoutEffect(() => (cutUrl ? undefined : showPhoto(frame.current!, fit, alt)), [fit, alt, cutUrl]);
  return (
    <span
      ref={frame}
      className={cn('relative block', fit.clear && cutClassName)}
      style={{ width: `min(100cqw, ${(100 * w) / h}cqh)`, aspectRatio: w / h }}
    >
      {cutUrl && (
        <img
          className={cn('absolute inset-0 size-full scale-[1.03] object-contain', cutClassName)}
          decoding="sync"
          src={cutUrl}
          alt={alt}
        />
      )}
    </span>
  );
}

/** Stands in for a missing photo, about as big in its frame as a watch would be. Its lines stay thin at any size. */
export function NoPhotoIcon() {
  return <Watch aria-hidden className="size-[64%] [&_*]:[vector-effect:non-scaling-stroke]" strokeWidth={1.25} />;
}

/**
 * fit: crop to the watch itself, so every watch looks equally big whatever margin its photo has.
 * cutout: show the watch without its background, so no canvas shows through it, styled by cutClassName. The cut-out
 * takes the place of the cropped photo once it is ready, so it needs `fit` too.
 * loader: shown until the photo is ready to crop.
 * className / placeholderClassName adjust the photo to its frame.
 */
export default function WatchPhoto({
  model,
  credit = true,
  cutout = false,
  fit = false,
  loader = null,
  className,
  cutClassName,
  placeholderClassName,
}: {
  model: Model;
  credit?: boolean;
  cutout?: boolean;
  fit?: boolean;
  loader?: ReactNode;
  className?: string;
  cutClassName?: string;
  placeholderClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const photo = watchPhotos[model.id];
  const src = photoUrl(model);
  const [cut, setCut] = useState<{ src: string; url: string } | null>(null);
  const fitted = fit && src ? knownFit(src) : null;
  const toCut = cutout && fitted && !fitted.clear;
  useEffect(() => {
    if (!toCut || !src) return;
    let live = true;
    watchCutout(src).then((url) => {
      if (!url) return;
      // Loaded first, or the watch would blink when this takes the place of the photo.
      const img = new Image();
      img.onload = () => live && setCut({ src, url });
      img.src = url;
    });
    return () => {
      live = false;
    };
  }, [toCut, src]);
  const cutUrl = cut && cut.src === src ? cut.url : null;
  const [, setMeasured] = useState('');
  useEffect(() => {
    if (!fit || !src || knownFit(src) !== undefined) return;
    let live = true;
    watchFit(src).then(() => live && setMeasured(src));
    return () => {
      live = false;
    };
  }, [fit, src]);
  if (!src || failed)
    return (
      <span
        className={cn('absolute inset-0 grid place-items-center text-muted', placeholderClassName)}
        role="img"
        aria-label="No watch photo available"
      >
        <NoPhotoIcon />
      </span>
    );
  const alt = `${model.brand} ${model.name} ${model.reference}`;
  return (
    <>
      {fitted ? (
        <span
          className={cn(
            'grid place-items-center [container-type:size]',
            !cutUrl && !fitted.clear && 'mix-blend-multiply',
            className,
          )}
        >
          <CroppedPhoto fit={fitted} alt={alt} cutUrl={cutUrl} cutClassName={cutClassName} />
        </span>
      ) : fitted === null ? (
        <img
          className={cn('size-full object-contain px-[26px] py-[17px] mix-blend-multiply', className)}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          src={copyFailed ? src : photoCopy(src)}
          alt={alt}
          onError={() => (copyFailed ? setFailed(true) : setCopyFailed(true))}
        />
      ) : (
        loader
      )}
      {credit && (
        <span className="absolute bottom-1 left-2 text-[7px] text-muted">
          Photo: {photo?.source || model.imageSource || 'Your source'}
        </span>
      )}
    </>
  );
}
