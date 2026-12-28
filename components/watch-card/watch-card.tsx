import { money, type Model } from '../../lib/market';
import { FavoriteButton } from '../favorites/favorites';
import { cn, ui } from '../ui/styles';
import type { ArtFrame } from './art-frames';
import MuseumLabel from './museum-label';
import { watchCard as s } from './styles';
import WatchCanvas from './watch-canvas';

type CardProps = { model: Model; pricing?: boolean; onOpen: () => void };

/** A small canvas for watches the visitor already knows, with a label like a museum's under it. */
export function RecentCard({ model, pricing, onOpen }: CardProps) {
  return (
    <button className={cn(s.canvasButton, s.focusRing)} onClick={onOpen}>
      <WatchCanvas model={model} className={cn(s.lift, s.recentCanvas)} />
      <MuseumLabel model={model} small className={s.label}>
        {pricing && !model.market ? (
          <span className={ui.skeletonLine} style={{ width: 64, height: 12 }} aria-label="Loading price" />
        ) : model.market ? (
          money(model.market.price, model.market.currency)
        ) : (
          `Ref. ${model.reference}`
        )}
      </MuseumLabel>
    </button>
  );
}

/**
 * A canvas whose label says enough to tell similar watches apart, such as the material.
 * small: for a row, where a watch without a price has a shorter label.
 * frame: hangs it in a picture frame, with the heart next to the label instead of on the frame.
 */
export function WatchCard({ model, pricing, small, frame, onOpen }: CardProps & { small?: boolean; frame?: ArtFrame }) {
  const { market, variants } = model;
  return (
    <article className={cn('relative min-w-0', frame && '@container')}>
      <button className={cn(s.canvasButton, s.focusRing)} onClick={onOpen}>
        <WatchCanvas
          model={model}
          frame={frame}
          className={cn(s.lift, frame ? 'aspect-[300/364]' : small ? s.smallCanvas : s.canvas)}
        />
        <MuseumLabel model={model} className={frame ? s.framedLabel : s.label}>
          <span className={s.facts}>
            <span>Ref. {model.reference}</span>
            {model.nickname && (
              <>
                {' '}
                <span>“{model.nickname}”</span>
              </>
            )}
            {variants && variants > 1 ? (
              <>
                {'\u00a0· '}
                <span>{variants} variants</span>
              </>
            ) : null}
          </span>
          {market ? (
            <span className={s.market}>
              <strong className="text-[14px] text-ink">{money(market.price, market.currency)}</strong>
              {` · ${market.count} ${market.count === 1 ? 'price' : 'prices'}`}
            </span>
          ) : pricing ? (
            <span
              className={cn(ui.skeletonLine, 'mt-2 block')}
              style={{ width: 92, height: 14 }}
              aria-label="Loading price"
            />
          ) : (
            !small && <span className={s.noPrice}>See market price</span>
          )}
        </MuseumLabel>
      </button>
      <FavoriteButton modelId={model.id} className={frame && s.favorite} />
    </article>
  );
}
