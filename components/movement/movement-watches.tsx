import type { Exhibit } from '../museum/exhibits';
import { WATCHES, watchRoute } from '../museum/exhibit-watches';
import { forBrowser, routeUrl, type Route } from '../state/route';
import { movementWatches as s } from './styles';

type Props = { exhibit: Exhibit; onNavigate: (r: Route) => void };

/** The watches an exhibit is found in, each leading to its search. */
export default function MovementWatches({ exhibit, onNavigate }: Props) {
  const { title, watches } = WATCHES[exhibit.id];
  return (
    <div className={s.watches}>
      <h3 id="watches" className={s.title}>
        {title}
      </h3>
      <ul aria-labelledby="watches" className={s.list}>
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
