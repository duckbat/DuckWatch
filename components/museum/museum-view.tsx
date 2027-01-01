import type { Route } from '../state/route';
import { cn } from '../ui/styles';
import ExhibitCard from './exhibit-card';
import { EXHIBITS, exhibitRoute, type Kind } from './exhibits';
import { museumView as s } from './styles';

const ROOMS: { kind: Kind; title: string; about: string }[] = [
  {
    kind: 'movement',
    title: 'Movements',
    about: 'From the winding weight to the hands.',
  },
  {
    kind: 'tourbillon',
    title: 'Tourbillons',
    about: 'A turning cage, so gravity pulls from every side.',
  },
];

/** Every exhibit running, by subject. The movements are the largest. */
export default function MuseumView({ onNavigate }: { onNavigate: (r: Route) => void }) {
  return (
    <div>
      <header className={s.head}>
        <h1>Museum</h1>
        <p className={s.intro}>Press one to take it apart. Drag to look around.</p>
      </header>
      {ROOMS.map(({ kind, title, about }) => {
        const small = kind !== 'movement';
        return (
          <section key={kind} aria-labelledby={kind} className={s.room}>
            <div>
              <h2 id={kind} className={s.roomTitle}>
                {title}
              </h2>
              <p className={s.roomAbout}>{about}</p>
            </div>
            <ul className={cn(s.shelf, small && s.shelfSmall)}>
              {EXHIBITS.filter((e) => e.kind === kind).map((e) => (
                <ExhibitCard key={e.id} exhibit={e} small={small} onOpen={() => onNavigate(exhibitRoute(e))} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
