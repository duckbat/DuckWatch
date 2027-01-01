import type { ReactNode } from 'react';
import { cn } from '../ui/styles';
import { emblemPlaces, homeCover as s } from './styles';

/** The painting behind the top of the main page. It fades into the page. */
export function CoverPainting() {
  return <div aria-hidden className={s.painting} />;
}

/** Metal brand emblems, as applied to watch dials, drifting around the search field. */
export function FloatingEmblems({ children }: { children: ReactNode }) {
  return (
    <div className={s.cover}>
      {Object.entries(emblemPlaces).map(([name, place], i) => (
        <img
          key={name}
          src={`/emblems/${name}.avif`}
          alt=""
          className={cn(s.emblem, place)}
          // Every emblem drifts at its own pace, already under way when it appears.
          style={{ animationDuration: `${6.9 + ((i * 7) % 5) * 1.05}s`, animationDelay: `${-1.3 * i}s` }}
        />
      ))}
      {children}
    </div>
  );
}
