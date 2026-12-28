import type { ReactNode } from 'react';
import type { Model } from '../../lib/market';
import { cn } from '../ui/styles';
import type { ArtFrame } from './art-frames';
import { watchCanvas as s } from './styles';
import WatchPhoto from './watch-photo';

/** An unframed canvas. Clips what is on it, or the white margin of a watch's photo would show around it. */
export function Canvas({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={cn('relative', className)}>
      <div className={cn(s.bare, s.cloth)}>{children}</div>
      <div aria-hidden className={s.bareEdge} />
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
      className={cn(s.photo, frame ? 'size-full' : 'size-[80%]')}
    />
  );
  if (!frame) return <Canvas className={className}>{photo}</Canvas>;
  const backgroundImage = `url(${frame.url})`;
  return (
    <div className={cn('relative', className)}>
      <div
        aria-hidden
        className={cn(s.framePicture, 'brightness-[0.4]')}
        style={{ backgroundImage, transform: 'translateX(calc(var(--side, 0) * 7px))' }}
      />
      <div className={cn('absolute inset-[5.5%]', s.cloth)} style={{ borderRadius: frame.radius }} />
      <div className="absolute inset-x-[16%]" style={{ top: `${frame.top}%`, height: `${frame.height}%` }}>
        {photo}
      </div>
      <div aria-hidden className={s.framePicture} style={{ backgroundImage }} />
    </div>
  );
}
