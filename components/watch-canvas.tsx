import type { ReactNode } from 'react';
import type { Model } from '../lib/market';
import type { ArtFrame } from './art-frames';
import { cn } from './ui';
import WatchPhoto from './watch-photo';

// Woven white canvas, whiter than the page. The picture has far more detail than shows here, for zooming in.
const cloth = 'overflow-clip bg-[#fdfdfc] bg-[url(/canvas.avif)] bg-size-[360px]';
// The picture of a frame has a margin with its shadow on the wall: 24 px beside and 40 px below a card of 300 by 364.
const framePicture = 'pointer-events-none absolute -inset-x-[8%] top-0 -bottom-[11%] bg-size-[100%_100%]';

/** An unframed canvas. Clips what is on it, or the white margin of a watch's photo would show around it. */
export function Canvas({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={cn('relative', className)}>
      <div className={cn('absolute inset-0 rounded-[3px]', cloth)}>{children}</div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[3px] shadow-[inset_0_0_0_1px_rgb(90_70_30/0.08),inset_0_-10px_14px_-12px_rgb(90_70_30/0.22),0_1px_2px_rgb(60_44_20/0.12),0_22px_34px_-18px_rgb(60_44_20/0.32)]"
      />
    </div>
  );
}

type Props = { model: Model; frame?: ArtFrame; className: string };

/**
 * A watch painted on a small canvas.
 * With a frame, --side from -1 to 1 shows that much of the frame's left or right side.
 */
export default function WatchCanvas({ model, frame, className }: Props) {
  const photo = (
    <WatchPhoto
      key={model.imageUrl || model.id}
      model={model}
      fit
      cutout
      credit={false}
      className={cn('absolute inset-0 m-auto p-0', frame ? 'size-full' : 'size-[80%]')}
    />
  );
  if (!frame) return <Canvas className={className}>{photo}</Canvas>;
  const backgroundImage = `url(${frame.url})`;
  return (
    <div className={cn('relative', className)}>
      <div
        aria-hidden
        className={cn(framePicture, 'brightness-[0.4]')}
        style={{ backgroundImage, transform: 'translateX(calc(var(--side, 0) * 7px))' }}
      />
      <div className={cn('absolute inset-[5.5%]', cloth)} style={{ borderRadius: frame.radius }} />
      <div className="absolute inset-x-[16%]" style={{ top: `${frame.top}%`, height: `${frame.height}%` }}>
        {photo}
      </div>
      <div aria-hidden className={framePicture} style={{ backgroundImage }} />
    </div>
  );
}
