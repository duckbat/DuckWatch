import type { Model } from '../../lib/market';
import type { Route } from '../state/route';
import { artFrames, framesLoaded } from '../watch-card/art-frames';
import MuseumLabel from '../watch-card/museum-label';
import WatchCanvas from '../watch-card/watch-canvas';
import { photosLoaded } from '../watch-card/watch-photo';
import { PhotoTiles } from './photo-tiles';
import { menuPane, popularPane as s } from './styles';
import { useCatalogList } from './use-catalog-list';

/** The menu's "Popular watches", framed like the most tracked watches on the front page. */
export function PopularPane({ onOpen }: { onOpen: (r: Route) => void }) {
  const watches = useCatalogList<Model>('/api/catalog?popular=1&limit=16', 'items', (list) =>
    photosLoaded(list, framesLoaded(list.length)),
  );
  return (
    <>
      <h3 className={menuPane.title}>Watches with the most prices</h3>
      <PhotoTiles list={watches} className={s.tiles}>
        {(m, i) => (
          <button key={m.id} type="button" className={s.watch} onClick={() => onOpen({ view: 'watch', id: m.id })}>
            <WatchCanvas model={m} frame={artFrames[i % artFrames.length]} className={s.canvas} />
            <MuseumLabel model={m} className={s.label}>
              <span className="block whitespace-normal">
                Ref. {m.reference}
                {m.nickname && ` · ${m.nickname}`}
              </span>
            </MuseumLabel>
          </button>
        )}
      </PhotoTiles>
    </>
  );
}
