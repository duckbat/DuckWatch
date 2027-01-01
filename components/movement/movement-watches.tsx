'use client';
import { useState } from 'react';
import type { Exhibit } from '../museum/exhibits';
import { WATCHES, watchRoute } from '../museum/exhibit-watches';
import { forBrowser, routeUrl, type Route } from '../state/route';
import { movementWatches as s } from './styles';

type Props = { exhibit: Exhibit; onNavigate: (r: Route) => void };

/** The watches an exhibit is found in, each leading to its search. */
export default function MovementWatches({ exhibit, onNavigate }: Props) {
  const { title, watches } = WATCHES[exhibit.id];
  const [open, setOpen] = useState(false);
  return (
    <div className={s.watches}>
      <h3 id="watches" className={s.title}>
        <button
          type="button"
          className={s.toggle}
          aria-expanded={open}
          aria-controls="watches-list"
          onClick={() => setOpen((v) => !v)}
        >
          {title}
        </button>
        <span className="max-[760px]:hidden">{title}</span>
      </h3>
      <ul id="watches-list" aria-labelledby="watches" className={open ? s.list : `${s.list} max-[760px]:hidden`}>
        {watches.map((watch) => {
          const route = watchRoute(watch);
          return (
            <li key={watch.name}>
              {route ? (
                <a
                  href={routeUrl(route)}
                  onClick={(e) => {
                    if (forBrowser(e)) return;
                    e.preventDefault();
                    onNavigate(route);
                  }}
                  className={s.link}
                >
                  {watch.name}
                </a>
              ) : (
                watch.name
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
