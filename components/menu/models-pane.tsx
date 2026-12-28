import { ArrowLeft } from 'lucide-react';
import type { Route } from '../state/route';
import type { ModelLine } from '../state/types';
import { ui } from '../ui/styles';
import { photosLoaded } from '../watch-card/watch-photo';
import { PhotoTile, PhotoTiles } from './photo-tiles';
import { menuPane, modelsPane as s } from './styles';
import { useCatalogList } from './use-catalog-list';

/** The model lines of one brand, each with the photo of its best-covered watch. */
export function ModelsPane({
  brand,
  onBack,
  onOpen,
}: {
  brand: string;
  onBack: () => void;
  onOpen: (r: Route) => void;
}) {
  const lines = useCatalogList<ModelLine>(
    `/api/catalog?${new URLSearchParams({ facets: 'models', brand })}`,
    'models',
    (list) => photosLoaded(list.map((l) => l.model)),
  );
  return (
    <>
      <button type="button" className={menuPane.back} onClick={onBack}>
        <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> All brands
      </button>
      <h3 className={s.title}>
        {brand}
        <button type="button" className={ui.textBtn} onClick={() => onOpen({ view: 'home', brand })}>
          See all watches
        </button>
      </h3>
      <PhotoTiles list={lines}>
        {(l) => (
          <PhotoTile
            key={l.family}
            model={l.model}
            label={l.family}
            onClick={() => onOpen({ view: 'home', brand, family: l.family })}
          />
        )}
      </PhotoTiles>
    </>
  );
}
