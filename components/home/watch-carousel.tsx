'use client';
import { useEffect, useRef } from 'react';
import type { Model } from '../../lib/market';
import { splitName } from '../../lib/watch-name';
import { FavoriteButton } from '../favorites/favorites';
import { artFrames } from '../watch-card/art-frames';
import MuseumLabel from '../watch-card/museum-label';
import WatchCanvas from '../watch-card/watch-canvas';
import { runRow } from './carousel-motion';
import { watchCarousel as s } from './styles';

type Props = {
  label: string;
  models: Model[];
  onOpen: (m: Model) => void;
};

/** An endless row of canvases in different frames, on a shallow arc. They lean into the movement and rock back upright when it stops. */
export default function WatchCarousel({ label, models, onOpen }: Props) {
  const row = useRef<HTMLUListElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const ids = models.map((m) => m.id).join();
  useEffect(() => {
    const running = new AbortController();
    runRow(row.current!, slider.current!, running.signal);
    return () => running.abort();
  }, [ids]);
  return (
    <div>
      <ul ref={row} aria-label={label} className={s.stage}>
        {models.map((m, i) => (
          <li key={m.id} data-name={`${m.brand} ${splitName(m).title}`} className={s.slide}>
            <button type="button" className={s.watch} onClick={() => onOpen(m)}>
              <WatchCanvas model={m} frame={artFrames[i % artFrames.length]} className={s.canvas} />
              <MuseumLabel model={m} className={s.label}>
                Ref. {m.reference}
                {m.nickname && ` · ${m.nickname}`}
              </MuseumLabel>
            </button>
            <FavoriteButton modelId={m.id} className={s.favorite} />
          </li>
        ))}
      </ul>
      <div className={s.scrubber}>
        <div aria-hidden className={s.ticks}>
          <span className={s.line} />
          {models.map((m) => (
            <span key={m.id} className="w-px bg-[#d9d6cf]" />
          ))}
        </div>
        <input
          ref={slider}
          type="range"
          min={0}
          max={models.length - 1}
          step={0.01}
          defaultValue={0}
          aria-label={`Move through ${label.toLowerCase()}`}
          className={s.range}
        />
      </div>
    </div>
  );
}
