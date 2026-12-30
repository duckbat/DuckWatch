import type { Route } from '../state/route';
import { cn } from '../ui/styles';
import ExhibitCard from './exhibit-card';
import { EXHIBITS, exhibitRoute, type Kind } from './exhibits';
import { museumView as s } from './styles';

const ROOMS: { kind: Kind; title: string; about: string }[] = [
  {
    kind: 'movement',
    title: 'Movements',
    about: 'Everything it takes to keep time, from the winding weight to the hands.',
  },
  {
    kind: 'tourbillon',
    title: 'Tourbillons',
    about: 'The balance rides in a cage that never stops turning, so gravity pulls at it from every side in turn.',
  },
];

/** Every exhibit running, by subject. The movements are the largest. */
export default function MuseumView({ onNavigate }: { onNavigate: (r: Route) => void }) {
  return (
    <div>
      <header className={s.head}>
        <h1>Museum</h1>
        <p className={s.intro}>Press one to take it apart, down to the last screw. Drag it to look around it.</p>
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
