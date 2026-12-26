'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Watch } from 'lucide-react';
import { watchPhotos, type Model } from '../lib/market';
import { photoCopy } from './photo-url';
import { watchCutout } from './watch-cutout';
import { knownFit, showPhoto, watchFit, type Fit } from './watch-fit';
import { cn } from './ui';

const photoUrl = (model: Model) => watchPhotos[model.id]?.url || model.imageUrl;

const PHOTO_WAIT_MS = 8000;

/** Resolves once every card photo is ready or has failed. One slow photo must not hold the others back for long. */
export function photosLoaded(models: Model[]): Promise<unknown> {
  const photos = models.map((model) => {
    const src = photoUrl(model);
    return src ? watchFit(src) : null;
  });
  return Promise.race([Promise.all(photos), new Promise((done) => setTimeout(done, PHOTO_WAIT_MS))]);
}

/** The watch as large as its frame allows. The photo's own margin and shadow spill over the frame. */
function CroppedPhoto({ fit, alt }: { fit: Fit; alt: string }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [, , w, h] = fit.box;
  useLayoutEffect(() => showPhoto(frame.current!, fit, alt), [fit, alt]);
  return (
    <span
      ref={frame}
      className="relative block"
      style={{ width: `min(100cqw, ${(100 * w) / h}cqh)`, aspectRatio: w / h }}
    />
  );
}

/** Stands in for a missing photo, about as big in its frame as a watch would be. Its lines stay thin at any size. */
export function NoPhotoIcon() {
  return <Watch aria-hidden className="size-[64%] [&_*]:[vector-effect:non-scaling-stroke]" strokeWidth={1.25} />;
}

/**
 * fit: crop to the watch itself, so every watch looks equally big whatever margin its photo has.
 * cutout: show the watch as a transparent, cropped PNG (large photos on the watch page), styled by cutClassName.
 * className / placeholderClassName / creditClassName adjust the photo to its frame.
 */
export default function WatchPhoto({
  model,
  credit = true,
  cutout = false,
  fit = false,
  className,
  cutClassName,
  placeholderClassName,
  creditClassName,
}: {
  model: Model;
  credit?: boolean;
  cutout?: boolean;
  fit?: boolean;
  className?: string;
  cutClassName?: string;
  placeholderClassName?: string;
  creditClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const photo = watchPhotos[model.id];
  const src = photoUrl(model);
  const [cut, setCut] = useState<{ src: string; url: string } | null>(null);
  useEffect(() => {
    if (!cutout || !src) return;
    let live = true;
    watchCutout(src).then((url) => live && url && setCut({ src, url }));
    return () => {
      live = false;
    };
  }, [cutout, src]);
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
  const fitted = fit ? knownFit(src) : null;
  const alt = `${model.brand} ${model.name} ${model.reference}`;
  return (
    <>
      {fitted ? (
        <span className={cn('grid place-items-center mix-blend-multiply [container-type:size]', className)}>
          <CroppedPhoto fit={fitted} alt={alt} />
        </span>
      ) : fitted === null ? (
        <img
          className={cn(
            'size-full object-contain px-[26px] py-[17px] mix-blend-multiply',
            className,
            cutUrl && cutClassName,
          )}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          src={cutUrl || (copyFailed ? src : photoCopy(src))}
          alt={alt}
          onError={() => (copyFailed ? setFailed(true) : setCopyFailed(true))}
        />
      ) : null}
      {credit && (
        <span className={cn('absolute bottom-1 left-2 text-[7px] text-muted', creditClassName)}>
          Photo: {photo?.source || model.imageSource || 'Your source'}
        </span>
      )}
    </>
  );
}
